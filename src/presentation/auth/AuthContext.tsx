import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import * as authApi from '../../infrastructure/http/auth'
import {
  clearAccessSession,
  getAccessTokenExpiresAt,
  SESSION_EXPIRED_EVENT,
  subscribeAccessTokenExpiry,
} from '../../infrastructure/http/client'
import { broadcastSession, subscribeSessionMessages } from '../../infrastructure/browser/sessionChannel'

type ExpirationReason = 'inactivity' | 'authentication'

interface AuthState {
  email: string | null
  booting: boolean
  session: { accessExpiresAt: number } | null
  notice: string | null
  login: (email: string, password: string) => Promise<void>
  loginOtp: (email: string, otp: string) => Promise<void>
  logout: () => Promise<void>
  renewSession: () => Promise<void>
  sessionExpired: (reason?: ExpirationReason) => Promise<void>
  clearNotice: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [email, setEmail] = useState<string | null>(null)
  const [booting, setBooting] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)
  const accessExpiresAt = useSyncExternalStore(subscribeAccessTokenExpiry, getAccessTokenExpiresAt)
  const closed = useRef(false)

  const clearLocal = useCallback(() => {
    closed.current = true
    clearAccessSession()
    setEmail(null)
  }, [])

  const endSession = useCallback(async (message: string | null) => {
    if (closed.current) return
    clearLocal()
    setNotice(message)
    const revoke = authApi.logout()
    if (message) broadcastSession({ type: 'session-expired', notice: message })
    else broadcastSession({ type: 'logout' })
    try {
      await revoke
    } catch {
      // El navegador ya limpió el estado de sesión.
    }
  }, [clearLocal])

  const logout = useCallback(() => endSession(null), [endSession])
  const sessionExpired = useCallback((reason: ExpirationReason = 'authentication') => endSession(
    reason === 'inactivity'
      ? 'Sesión cerrada por inactividad'
      : 'Tu sesión expiró. Vuelve a iniciar sesión.',
  ), [endSession])

  useEffect(() => {
    let cancelled = false

    async function restore() {
      try {
        await authApi.refresh()
        if (cancelled || closed.current) return
        const me = await authApi.getMe()
        if (cancelled || closed.current) return
        await authApi.getSession()
        if (!cancelled && !closed.current) setEmail(me.email)
      } catch {
        if (!cancelled && !closed.current) clearLocal()
      } finally {
        if (!cancelled) setBooting(false)
      }
    }

    void restore()
    return () => {
      cancelled = true
    }
  }, [clearLocal])

  useEffect(() => {
    const onExpired = () => {
      void sessionExpired()
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)

    const unsubscribe = subscribeSessionMessages((message) => {
      if (message.type === 'logout' || message.type === 'session-expired') {
        clearLocal()
        setNotice(message.notice ?? null)
      }
    })

    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
      unsubscribe()
    }
  }, [sessionExpired, clearLocal])

  const value = useMemo<AuthState>(
    () => ({
      email,
      booting,
      session: accessExpiresAt ? { accessExpiresAt } : null,
      notice,
      async login(e, p) {
        await authApi.login(e, p)
        closed.current = false
        setNotice(null)
        setEmail(e)
      },
      async loginOtp(e, otp) {
        await authApi.loginOtp(e, otp)
        closed.current = false
        setNotice(null)
        setEmail(e)
      },
      logout,
      renewSession: authApi.refresh,
      sessionExpired,
      clearNotice: () => setNotice(null),
    }),
    [email, booting, accessExpiresAt, notice, logout, sessionExpired],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
