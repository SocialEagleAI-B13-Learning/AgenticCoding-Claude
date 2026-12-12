import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { LoginForm } from '../components/auth/LoginForm'
import { RegisterForm } from '../components/auth/RegisterForm'
import { LocationDisplay, makeAuth, makeAxiosError, renderWithProviders } from './utils'

type RegisterFn = (p: { email: string; password: string; full_name: string; company_name: string }) => Promise<void>
type LoginFn = (p: { email: string; password: string }) => Promise<void>

function renderLogin(login: LoginFn, routeState?: unknown) {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginForm />} />
      <Route path="*" element={<LocationDisplay />} />
    </Routes>,
    { route: '/login', routeState, auth: makeAuth({ login }) },
  )
}

describe('LoginForm', () => {
  let login: Mock<LoginFn>
  beforeEach(() => {
    login = vi.fn<LoginFn>()
  })

  it('shows validation messages for bad email and short password', async () => {
    const user = userEvent.setup()
    renderLogin(login)
    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.type(screen.getByLabelText('Password'), 'short')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
  })

  it('requires both fields when empty', async () => {
    const user = userEvent.setup()
    renderLogin(login)
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument()
  })

  it('logs in with trimmed email and navigates to the questionnaires list', async () => {
    login.mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderLogin(login)
    await user.type(screen.getByLabelText('Email'), '  a@b.co ')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/questionnaires'))
    expect(login).toHaveBeenCalledWith({ email: 'a@b.co', password: 'password123' })
  })

  it('navigates back to the originally requested path after login', async () => {
    login.mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderLogin(login, { from: '/questionnaires/3/results?city=Pune' })
    await user.type(screen.getByLabelText('Email'), 'a@b.co')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/questionnaires/3/results'))
  })

  it('shows the server detail on 401', async () => {
    login.mockImplementation(() => Promise.reject(makeAxiosError(401, { detail: 'Incorrect email or password' })))
    const user = userEvent.setup()
    renderLogin(login)
    await user.type(screen.getByLabelText('Email'), 'a@b.co')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Incorrect email or password')).toBeInTheDocument()
  })

  it('shows a friendly fallback when the error has no detail', async () => {
    login.mockImplementation(() => Promise.reject(makeAxiosError(500, {})))
    const user = userEvent.setup()
    renderLogin(login)
    await user.type(screen.getByLabelText('Email'), 'a@b.co')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Unable to log in. Please try again.')).toBeInTheDocument()
  })

  it('shows a network message when the server is unreachable', async () => {
    login.mockImplementation(() => Promise.reject(makeAxiosError()))
    const user = userEvent.setup()
    renderLogin(login)
    await user.type(screen.getByLabelText('Email'), 'a@b.co')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText(/cannot reach the server/i)).toBeInTheDocument()
  })
})

describe('RegisterForm', () => {
  let register: Mock<RegisterFn>
  beforeEach(() => {
    register = vi.fn<RegisterFn>()
  })

  const setup = () =>
    renderWithProviders(
      <Routes>
        <Route path="/register" element={<RegisterForm />} />
        <Route path="*" element={<LocationDisplay />} />
      </Routes>,
      { route: '/register', auth: makeAuth({ register }) },
    )

  async function fill(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('Full name'), ' Jane Doe ')
    await user.type(screen.getByLabelText('Company name'), 'Acme')
    await user.type(screen.getByLabelText('Email'), 'jane@acme.co')
    await user.type(screen.getByLabelText('Password'), 'supersecret')
  }

  it('shows required-field messages when empty', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Full name is required')).toBeInTheDocument()
    expect(screen.getByText('Company name is required')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument()
    expect(register).not.toHaveBeenCalled()
  })

  it('rejects bad email and short password', async () => {
    const user = userEvent.setup()
    setup()
    await user.type(screen.getByLabelText('Full name'), 'Jane')
    await user.type(screen.getByLabelText('Company name'), 'Acme')
    await user.type(screen.getByLabelText('Email'), 'bad@email')
    await user.type(screen.getByLabelText('Password'), '1234567')
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument()
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument()
    expect(screen.queryByText('Full name is required')).not.toBeInTheDocument()
  })

  it('registers with trimmed values and navigates', async () => {
    register.mockResolvedValue(undefined)
    const user = userEvent.setup()
    setup()
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(screen.getByTestId('pathname')).toHaveTextContent('/questionnaires/new'))
    expect(register).toHaveBeenCalledWith({
      email: 'jane@acme.co',
      password: 'supersecret',
      full_name: 'Jane Doe',
      company_name: 'Acme',
    })
  })

  it('shows a friendly message on 409 conflict', async () => {
    register.mockImplementation(() => Promise.reject(makeAxiosError(409, { detail: 'Email already registered' })))
    const user = userEvent.setup()
    setup()
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Email already registered')).toBeInTheDocument()
  })

  it('falls back to a generic message on unknown errors', async () => {
    register.mockImplementation(() => Promise.reject(new Error('boom')))
    const user = userEvent.setup()
    setup()
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Unable to create your account. Please try again.')).toBeInTheDocument()
  })
})
