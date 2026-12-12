import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../hooks/useAuth'
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from '../services/api'
import * as authService from '../services/authService'
import { makeAxiosError, renderWithProviders, testUser } from './utils'

vi.mock('../services/authService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/authService')>()
  return {
    ...actual,
    fetchCurrentUser: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  }
})

function Probe() {
  const { user, isAuthenticated, isLoading, login, logout } = useAuth()
  return (
    <div>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="authed">{String(isAuthenticated)}</span>
      <span data-testid="email">{user?.email ?? 'none'}</span>
      <button onClick={() => void login({ email: 'a@b.co', password: 'password123' })}>do-login</button>
      <button onClick={() => void logout()}>do-logout</button>
    </div>
  )
}

describe('AuthProvider', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(authService.fetchCurrentUser).mockReset()
    vi.mocked(authService.login).mockReset()
    vi.mocked(authService.logout).mockReset()
  })

  it('is unauthenticated and not loading without a stored token', () => {
    renderWithProviders(<Probe />, { realAuth: true })
    expect(screen.getByTestId('loading')).toHaveTextContent('false')
    expect(screen.getByTestId('authed')).toHaveTextContent('false')
    expect(authService.fetchCurrentUser).not.toHaveBeenCalled()
  })

  it('restores the session via /auth/me when a token exists', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'tok')
    vi.mocked(authService.fetchCurrentUser).mockResolvedValue(testUser)
    renderWithProviders(<Probe />, { realAuth: true })
    expect(screen.getByTestId('loading')).toHaveTextContent('true')
    await waitFor(() => expect(screen.getByTestId('authed')).toHaveTextContent('true'))
    expect(screen.getByTestId('email')).toHaveTextContent(testUser.email)
    expect(screen.getByTestId('loading')).toHaveTextContent('false')
  })

  it('clears tokens when restoring fails', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'tok')
    localStorage.setItem(REFRESH_TOKEN_KEY, 'ref')
    vi.mocked(authService.fetchCurrentUser).mockRejectedValue(makeAxiosError(401))
    renderWithProviders(<Probe />, { realAuth: true })
    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'))
    expect(screen.getByTestId('authed')).toHaveTextContent('false')
    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
  })

  it('login sets the user', async () => {
    vi.mocked(authService.login).mockResolvedValue(testUser)
    const user = userEvent.setup()
    renderWithProviders(<Probe />, { realAuth: true })
    await user.click(screen.getByText('do-login'))
    await waitFor(() => expect(screen.getByTestId('email')).toHaveTextContent(testUser.email))
  })

  it('logout calls the service and clears the user', async () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'tok')
    vi.mocked(authService.fetchCurrentUser).mockResolvedValue(testUser)
    vi.mocked(authService.logout).mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderWithProviders(<Probe />, { realAuth: true })
    await waitFor(() => expect(screen.getByTestId('authed')).toHaveTextContent('true'))
    await user.click(screen.getByText('do-logout'))
    await waitFor(() => expect(screen.getByTestId('authed')).toHaveTextContent('false'))
    expect(authService.logout).toHaveBeenCalledTimes(1)
  })

  it('useAuth throws outside a provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(() => render(<Probe />)).toThrow('useAuth must be used within an AuthProvider')
    spy.mockRestore()
  })
})
