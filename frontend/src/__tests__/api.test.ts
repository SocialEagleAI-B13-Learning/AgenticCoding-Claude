import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { AxiosError, AxiosHeaders } from 'axios'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'

type Handler = (config: InternalAxiosRequestConfig) => { status: number; data?: unknown }

function respond(config: InternalAxiosRequestConfig, status: number, data: unknown): Promise<AxiosResponse> {
  const response: AxiosResponse = { data, status, statusText: String(status), headers: {}, config }
  if (status >= 200 && status < 300) return Promise.resolve(response)
  return Promise.reject(new AxiosError('fail', 'ERR_BAD_REQUEST', config, undefined, response))
}

// NOTE: do not import ./utils here: it pulls in services/api before the adapter is installed.
function makeAxiosError(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() }
  const response: AxiosResponse = { data, status, statusText: String(status), headers: {}, config }
  return new AxiosError('fail', 'ERR_BAD_REQUEST', config, undefined, response)
}

const calls: InternalAxiosRequestConfig[] = []
let handler: Handler = () => ({ status: 200, data: {} })
const adapter: AxiosAdapter = (config) => {
  calls.push(config)
  const r = handler(config)
  return respond(config, r.status, r.data ?? {})
}

// axios.create() copies axios.defaults at creation time, so the global adapter must be installed
// BEFORE services/api is first imported (both `api` and the private refresh client then use it).
axios.defaults.adapter = adapter

type ApiModule = typeof import('../services/api')
type AuthServiceModule = typeof import('../services/authService')
let mod: ApiModule
let authSvc: AuthServiceModule
let api: ApiModule['api']
let ACCESS_TOKEN_KEY: string
let REFRESH_TOKEN_KEY: string
let saveTokens: ApiModule['saveTokens']
let clearTokens: ApiModule['clearTokens']

beforeAll(async () => {
  mod = await import('../services/api')
  authSvc = await import('../services/authService')
  api = mod.api
  ACCESS_TOKEN_KEY = mod.ACCESS_TOKEN_KEY
  REFRESH_TOKEN_KEY = mod.REFRESH_TOKEN_KEY
  saveTokens = mod.saveTokens
  clearTokens = mod.clearTokens
})

const authHeader = (c: InternalAxiosRequestConfig): string | undefined => {
  const v = c.headers.get('Authorization')
  return typeof v === 'string' ? v : undefined
}

describe('api interceptors', () => {
  const assign = vi.fn<(url: string) => void>()
  const realLocation = window.location

  beforeEach(() => {
    calls.length = 0
    localStorage.clear()
    assign.mockReset()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...realLocation, pathname: '/questionnaires', assign },
    })
  })

  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: realLocation })
  })

  it('adds the Bearer header for private endpoints', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'abc')
    await api.get('/questionnaires')
    expect(authHeader(calls[0])).toBe('Bearer abc')
  })

  it('sends no Authorization header without a token', async () => {
    await api.get('/questionnaires')
    expect(authHeader(calls[0])).toBeUndefined()
  })

  it('skips the Authorization header for /public/* even when logged in', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'abc')
    await api.get('/public/questionnaires/x')
    expect(authHeader(calls[0])).toBeUndefined()
  })

  it('refreshes once on 401 and retries with the new token', async () => {
    saveTokens({ access_token: 'old', refresh_token: 'r1', token_type: 'bearer' })
    handler = (c) => {
      if (c.url === '/auth/refresh') {
        return { status: 200, data: { access_token: 'new', refresh_token: 'r2', token_type: 'bearer' } }
      }
      return authHeader(c) === 'Bearer new' ? { status: 200, data: { ok: true } } : { status: 401 }
    }
    const res = await api.get<{ ok: boolean }>('/questionnaires')
    expect(res.data.ok).toBe(true)
    expect(calls.filter((c) => c.url === '/auth/refresh')).toHaveLength(1)
    expect(calls.filter((c) => c.url === '/questionnaires')).toHaveLength(2)
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBe('new')
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('r2')
  })

  it('shares one refresh among concurrent 401s', async () => {
    saveTokens({ access_token: 'old', refresh_token: 'r1', token_type: 'bearer' })
    handler = (c) => {
      if (c.url === '/auth/refresh') {
        return { status: 200, data: { access_token: 'new', refresh_token: 'r2', token_type: 'bearer' } }
      }
      return authHeader(c) === 'Bearer new' ? { status: 200 } : { status: 401 }
    }
    await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')])
    expect(calls.filter((c) => c.url === '/auth/refresh')).toHaveLength(1)
  })

  it('does not loop when the retry also returns 401', async () => {
    saveTokens({ access_token: 'old', refresh_token: 'r1', token_type: 'bearer' })
    handler = (c) =>
      c.url === '/auth/refresh'
        ? { status: 200, data: { access_token: 'new', refresh_token: 'r2', token_type: 'bearer' } }
        : { status: 401 }
    await expect(api.get('/questionnaires')).rejects.toBeInstanceOf(AxiosError)
    expect(calls.filter((c) => c.url === '/questionnaires')).toHaveLength(2)
    expect(calls.filter((c) => c.url === '/auth/refresh')).toHaveLength(1)
  })

  it('clears tokens and redirects to /login when refresh fails', async () => {
    saveTokens({ access_token: 'old', refresh_token: 'r1', token_type: 'bearer' })
    handler = (c) => (c.url === '/auth/refresh' ? { status: 401 } : { status: 401 })
    await expect(api.get('/questionnaires')).rejects.toBeInstanceOf(AxiosError)
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
    expect(assign).toHaveBeenCalledWith('/login')
  })

  it('clears tokens and redirects when there is no refresh token', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'old')
    handler = () => ({ status: 401 })
    await expect(api.get('/questionnaires')).rejects.toBeInstanceOf(AxiosError)
    expect(calls.some((c) => c.url === '/auth/refresh')).toBe(false)
    expect(assign).toHaveBeenCalledWith('/login')
  })

  it('does not attempt refresh for /public/* 401s or login failures', async () => {
    saveTokens({ access_token: 'old', refresh_token: 'r1', token_type: 'bearer' })
    handler = () => ({ status: 401 })
    await expect(api.get('/public/questionnaires/x')).rejects.toBeInstanceOf(AxiosError)
    await expect(api.post('/auth/login', {})).rejects.toBeInstanceOf(AxiosError)
    expect(calls.some((c) => c.url === '/auth/refresh')).toBe(false)
    expect(assign).not.toHaveBeenCalled()
  })

  it('passes non-401 errors through untouched', async () => {
    handler = () => ({ status: 500 })
    await expect(api.get('/x')).rejects.toMatchObject({ response: { status: 500 } })
    expect(assign).not.toHaveBeenCalled()
  })

  it('clearTokens removes both keys', () => {
    saveTokens({ access_token: 'a', refresh_token: 'b', token_type: 'bearer' })
    clearTokens()
    expect(localStorage.length).toBe(0)
  })
})

describe('authService helpers', () => {
  beforeEach(() => {
    localStorage.clear()
    calls.length = 0
  })
  it('logout posts the refresh token and always clears tokens', async () => {
    saveTokens({ access_token: 'a', refresh_token: 'r', token_type: 'bearer' })
    handler = () => ({ status: 200 })
    await authSvc.logout()
    expect(calls[0].url).toBe('/auth/logout')
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
  })

  it('logout clears tokens even if the server call fails', async () => {
    saveTokens({ access_token: 'a', refresh_token: 'r', token_type: 'bearer' })
    handler = () => ({ status: 500 })
    await authSvc.logout()
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
  })

  it('getErrorMessage handles string, validation-array and unknown details', () => {
    expect(authSvc.getErrorMessage(makeAxiosError(400, { detail: 'Nope' }))).toBe('Nope')
    expect(authSvc.getErrorMessage(makeAxiosError(422, { detail: [{ msg: 'bad field' }] }))).toBe('bad field')
    expect(authSvc.getErrorMessage(makeAxiosError(500, {}), 'fallback')).toBe('fallback')
    expect(authSvc.getErrorMessage(new Error('x'), 'fallback')).toBe('fallback')
  })
})
