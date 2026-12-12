import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ProtectedRoute } from '../components/auth/ProtectedRoute'
import { LocationDisplay, makeAuth, renderWithProviders, testUser } from './utils'

const tree = (
  <Routes>
    <Route
      path="/questionnaires/:id/results"
      element={
        <ProtectedRoute>
          <p>secret content</p>
        </ProtectedRoute>
      }
    />
    <Route path="/login" element={<LocationDisplay />} />
  </Routes>
)

describe('ProtectedRoute', () => {
  it('redirects to /login preserving the requested path and query', () => {
    renderWithProviders(tree, { route: '/questionnaires/5/results?city=Pune' })
    expect(screen.queryByText('secret content')).not.toBeInTheDocument()
    expect(screen.getByTestId('pathname')).toHaveTextContent('/login')
    expect(screen.getByTestId('state')).toHaveTextContent(
      JSON.stringify({ from: '/questionnaires/5/results?city=Pune' }),
    )
  })

  it('shows a spinner (no content, no redirect) while loading', () => {
    const { container } = renderWithProviders(tree, {
      route: '/questionnaires/5/results',
      auth: makeAuth({ isLoading: true }),
    })
    expect(screen.queryByText('secret content')).not.toBeInTheDocument()
    expect(screen.queryByTestId('pathname')).not.toBeInTheDocument()
    expect(container.querySelector('.chakra-spinner')).toBeInTheDocument()
  })

  it('renders children when authenticated', () => {
    renderWithProviders(tree, {
      route: '/questionnaires/5/results',
      auth: makeAuth({ isAuthenticated: true, user: testUser }),
    })
    expect(screen.getByText('secret content')).toBeInTheDocument()
  })
})
