import { ChakraProvider } from '@chakra-ui/react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { AuthProvider } from '../context/AuthContext'
import { system } from '../lib/theme'

describe('App routing', () => {
  it('renders the not available page for unknown routes', async () => {
    render(
      <ChakraProvider value={system}>
        <MemoryRouter initialEntries={['/nope']}>
          <App />
        </MemoryRouter>
      </ChakraProvider>,
    )
    expect(await screen.findByText('Not available', {}, { timeout: 10000 })).toBeInTheDocument()
  })

  it('sends the home page to login instead of "not available" when signed out', async () => {
    localStorage.clear()
    render(
      <ChakraProvider value={system}>
        <MemoryRouter initialEntries={['/']}>
          <AuthProvider>
            <App />
          </AuthProvider>
        </MemoryRouter>
      </ChakraProvider>,
    )
    expect(await screen.findByRole('button', { name: /log in/i }, { timeout: 10000 })).toBeInTheDocument()
    expect(screen.queryByText('Not available')).not.toBeInTheDocument()
  })
})
