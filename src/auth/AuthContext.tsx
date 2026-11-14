import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as authApi from '../api/auth'

interface AuthState {
  email: string | null
  booting: boolean
  login: (email: string, password: string) => Promise<void>
  loginOtp: (email: string, otp: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState<string | null>(null)
  const [booting, setBooting] = useState(true)

  // Restaura la sesión al cargar: el refresh token está en la cookie HttpOnly.
  useEffect(() => {
    let cancelled = false

    authApi
      .refresh()
      .then(() => authApi.getMe())
      .then((me) => {
        if (!cancelled) setEmail(me.email)
      })
      .catch(() => {
        // sin sesión válida: se mostrará el login
      })
      .finally(() => {
        if (!cancelled) setBooting(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      email,
      booting,
      async login(e, p) {
        await authApi.login(e, p)
        setEmail(e)
      },
      async loginOtp(e, otp) {
        await authApi.loginOtp(e, otp)
        setEmail(e)
      },
      async logout() {
        try {
          await authApi.logout()
        } catch {
          // sin red: se limpia la sesión local igualmente
        }
        setEmail(null)
      },
    }),
    [email, booting],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
