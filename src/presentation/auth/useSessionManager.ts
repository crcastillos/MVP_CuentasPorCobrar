import { useEffect, useRef } from 'react'
import { useAuth } from './AuthContext'
import {
  IDLE_TIMEOUT_MS,
  WARNING_BEFORE_MS,
  nextAccessRefreshDelayMs,
} from '../../application/session/session'
import { showSessionExpiryWarning } from './SessionExpiryDialog'

export function useSessionManager() {
  const { session, renewSession, logout, sessionExpired } = useAuth()
  const idleDeadline = useRef(0)

  useEffect(() => {
    if (idleDeadline.current === 0) idleDeadline.current = Date.now() + IDLE_TIMEOUT_MS
    let timer: number | undefined
    let warning: ReturnType<typeof showSessionExpiryWarning> | undefined
    let closing = false
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const

    function dismissWarning() {
      warning?.close()
      warning = undefined
    }

    function expire() {
      if (closing) return
      closing = true
      window.clearTimeout(timer)
      dismissWarning()
      void sessionExpired('inactivity')
    }

    function continueSession() {
      if (closing) return
      if (Date.now() >= idleDeadline.current) {
        expire()
        return
      }
      const wasWarningOpen = warning !== undefined
      idleDeadline.current = Date.now() + IDLE_TIMEOUT_MS
      dismissWarning()
      checkIdle()
      if (wasWarningOpen) void renewSession().catch(() => sessionExpired())
    }

    function endSession() {
      if (closing) return
      if (Date.now() >= idleDeadline.current) {
        expire()
        return
      }
      closing = true
      window.clearTimeout(timer)
      dismissWarning()
      void logout()
    }

    function checkIdle() {
      window.clearTimeout(timer)
      if (closing) return

      const remaining = idleDeadline.current - Date.now()
      if (remaining <= 0) {
        expire()
        return
      }
      if (remaining <= WARNING_BEFORE_MS && !warning) {
        warning = showSessionExpiryWarning({
          deadline: idleDeadline.current,
          onContinue: continueSession,
          onLogout: endSession,
        })
      }
      timer = window.setTimeout(checkIdle, warning ? remaining : remaining - WARNING_BEFORE_MS)
    }

    function onActivity(event: Event) {
      if (!event.isTrusted || warning?.handles(event)) return
      continueSession()
    }

    checkIdle()
    events.forEach((event) => window.addEventListener(event, onActivity, { capture: true, passive: true }))
    document.addEventListener('visibilitychange', checkIdle)
    window.addEventListener('focus', checkIdle)
    window.addEventListener('pageshow', checkIdle)
    return () => {
      closing = true
      window.clearTimeout(timer)
      dismissWarning()
      events.forEach((event) => window.removeEventListener(event, onActivity, true))
      document.removeEventListener('visibilitychange', checkIdle)
      window.removeEventListener('focus', checkIdle)
      window.removeEventListener('pageshow', checkIdle)
    }
  }, [logout, renewSession, sessionExpired])

  const accessExpiresAt = session?.accessExpiresAt
  useEffect(() => {
    if (!accessExpiresAt) return
    const timer = window.setTimeout(() => {
      if (Date.now() >= idleDeadline.current) return
      void renewSession().catch(() => sessionExpired())
    }, nextAccessRefreshDelayMs(accessExpiresAt))
    return () => window.clearTimeout(timer)
  }, [accessExpiresAt, renewSession, sessionExpired])
}
