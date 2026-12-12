import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { AuthTokens } from '../types'

export const ACCESS_TOKEN_KEY = 'access_token'
export const REFRESH_TOKEN_KEY = 'refresh_token'

const baseURL = `${import.meta.env.VITE_API_URL ?? ''}/api/v1`

export const api = axios.create({ baseURL })

// Separate client for refresh so interceptors do not recurse.
const refreshClient = axios.create({ baseURL })

export function saveTokens(tokens: AuthTokens): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token)
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token)
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
}

const isPublicUrl = (url: string | undefined): boolean =>
  (url ?? '').startsWith('/public/')

const isAuthUrl = (url: string | undefined): boolean =>
  (url ?? '').startsWith('/auth/login') ||
  (url ?? '').startsWith('/auth/register') ||
  (url ?? '').startsWith('/auth/refresh')

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (!isPublicUrl(config.url)) {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY)
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`)
    }
  }
  return config
})

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

let refreshPromise: Promise<string> | null = null

async function refreshAccessToken(): Promise<string> {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)
  if (!refreshToken) {
    throw new Error('No refresh token')
  }
  const { data } = await refreshClient.post<AuthTokens>('/auth/refresh', {
    refresh_token: refreshToken,
  })
  saveTokens(data)
  return data.access_token
}

function redirectToLogin(): void {
  clearTokens()
  if (window.location.pathname !== '/login') {
    window.location.assign('/login')
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined
    if (
      error.response?.status !== 401 ||
      !original ||
      original._retry ||
      isPublicUrl(original.url) ||
      isAuthUrl(original.url)
    ) {
      return Promise.reject(error)
    }
    original._retry = true
    try {
      refreshPromise ??= refreshAccessToken().finally(() => {
        refreshPromise = null
      })
      const token = await refreshPromise
      original.headers.set('Authorization', `Bearer ${token}`)
      return await api(original)
    } catch {
      redirectToLogin()
      return Promise.reject(error)
    }
  },
)

export default api
