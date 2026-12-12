import axios from 'axios'
import type { ApiErrorBody, AuthTokens, LoginRequest, RegisterRequest, User } from '../types'
import { REFRESH_TOKEN_KEY, api, clearTokens, saveTokens } from './api'

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    if (!error.response) {
      return 'Cannot reach the server. Check your connection and try again.'
    }
    const detail: unknown = error.response.data?.detail
    if (typeof detail === 'string') {
      return detail
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const first: unknown = detail[0]
      if (typeof first === 'object' && first !== null && 'msg' in first) {
        const msg = (first as { msg: unknown }).msg
        if (typeof msg === 'string') {
          return msg
        }
      }
    }
  }
  return fallback
}

export async function fetchCurrentUser(): Promise<User> {
  const { data } = await api.get<User>('/auth/me')
  return data
}

export async function login(payload: LoginRequest): Promise<User> {
  const { data } = await api.post<AuthTokens>('/auth/login', payload)
  saveTokens(data)
  return fetchCurrentUser()
}

export async function register(payload: RegisterRequest): Promise<User> {
  await api.post<User>('/auth/register', payload)
  return login({ email: payload.email, password: payload.password })
}

export async function logout(): Promise<void> {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)
  try {
    if (refreshToken) {
      await api.post('/auth/logout', { refresh_token: refreshToken })
    }
  } catch {
    // Best effort: always clear local session.
  } finally {
    clearTokens()
  }
}
