import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { LoginRequest, RegisterRequest, User } from '../types'
import { ACCESS_TOKEN_KEY, clearTokens } from '../services/api'
import * as authService from '../services/authService'

export interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (payload: LoginRequest) => Promise<void>
  register: (payload: RegisterRequest) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(() => localStorage.getItem(ACCESS_TOKEN_KEY) !== null)

  useEffect(() => {
    if (localStorage.getItem(ACCESS_TOKEN_KEY) === null) {
      return
    }
    let cancelled = false
    authService
      .fetchCurrentUser()
      .then((me) => {
        if (!cancelled) setUser(me)
      })
      .catch(() => {
        clearTokens()
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (payload: LoginRequest): Promise<void> => {
    setUser(await authService.login(payload))
  }, [])

  const register = useCallback(async (payload: RegisterRequest): Promise<void> => {
    setUser(await authService.register(payload))
  }, [])

  const logout = useCallback(async (): Promise<void> => {
    await authService.logout()
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, isAuthenticated: user !== null, isLoading, login, register, logout }),
    [user, isLoading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
