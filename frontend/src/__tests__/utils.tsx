/* oxlint-disable react/only-export-components -- test helpers, not a fast-refresh module */
import { ChakraProvider } from '@chakra-ui/react'
import { render, type RenderResult } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { AuthContext, AuthProvider, type AuthContextValue } from '../context/AuthContext'
import { system } from '../lib/theme'
import type { AxiosError, AxiosResponse } from 'axios'
import { AxiosError as AxiosErrorClass, AxiosHeaders } from 'axios'
import type { User } from '../types'

export const testUser: User = {
  id: 1,
  email: 'owner@shop.test',
  full_name: 'Shop Owner',
  company_name: 'Shop Inc',
  is_active: true,
  created_at: '2025-01-01T00:00:00Z',
}

export function makeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    isAuthenticated: false,
    isLoading: false,
    login: async () => undefined,
    register: async () => undefined,
    logout: async () => undefined,
    ...overrides,
  }
}

/** Builds an AxiosError with the given status/body (or no response for network errors). */
export function makeAxiosError(status?: number, data?: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() }
  if (status === undefined) {
    return new AxiosErrorClass('Network Error', 'ERR_NETWORK', config)
  }
  const response: AxiosResponse = { data, status, statusText: String(status), headers: {}, config }
  return new AxiosErrorClass('Request failed', 'ERR_BAD_REQUEST', config, undefined, response)
}

export function LocationDisplay() {
  const loc = useLocation()
  return (
    <div>
      <span data-testid="pathname">{loc.pathname}</span>
      <span data-testid="search">{loc.search}</span>
      <span data-testid="state">{JSON.stringify(loc.state)}</span>
    </div>
  )
}

interface Options {
  route?: string
  /** Location state for the initial entry (e.g. `{ from }`). */
  routeState?: unknown
  /** Provide a static auth value instead of the real AuthProvider. */
  auth?: AuthContextValue
  /** Use the real AuthProvider (default false -> static unauthenticated value). */
  realAuth?: boolean
}

export function renderWithProviders(ui: ReactElement, options: Options = {}): RenderResult {
  const { route = '/', routeState, auth, realAuth = false } = options
  const wrap = (children: ReactNode): ReactElement => {
    if (realAuth) return <AuthProvider>{children}</AuthProvider>
    return <AuthContext.Provider value={auth ?? makeAuth()}>{children}</AuthContext.Provider>
  }
  return render(
    <ChakraProvider value={system}>
      <MemoryRouter initialEntries={[{ pathname: route.split('?')[0], search: route.includes('?') ? `?${route.split('?')[1]}` : '', state: routeState }]}>{wrap(ui)}</MemoryRouter>
    </ChakraProvider>,
  )
}
