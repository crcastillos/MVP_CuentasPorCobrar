import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from './AuthContext'
import { requestOtp, requestPasswordReset, resetPassword } from '../../infrastructure/http/auth'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { CloseIcon, InfoIcon, LockIcon, ShieldIcon } from '../ui/Icons'
import { InfoNote } from '../ui/Layout'
import { Tabs } from '../ui/Tabs'
import { controlClassName } from '../ui/controls'
import { CaptchaBox, type CaptchaValue } from './CaptchaBox'
import { OtpInput } from './OtpInput'
import './LoginScreen.css'

const inputClass = controlClassName

const EMPTY_CAPTCHA: CaptchaValue = { challengeId: '', answer: '' }

export function LoginScreen() {
  const { login, loginOtp, notice: sessionNotice, clearNotice } = useAuth()

  const [view, setView] = useState<'login' | 'recovery'>('login')
  const [method, setMethod] = useState<'password' | 'otp'>('password')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')

  const [captcha, setCaptcha] = useState<CaptchaValue>(EMPTY_CAPTCHA)
  const [sent, setSent] = useState(false)
  const [seconds, setSeconds] = useState(0)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!sent) return
    setSeconds(300)
    const id = window.setInterval(() => {
      setSeconds((current) => (current > 0 ? current - 1 : 0))
    }, 1000)
    return () => window.clearInterval(id)
  }, [sent])

  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const title = view === 'recovery'
    ? 'Recuperar contraseña'
    : sent && method === 'otp' ? 'Ingresar código' : 'Iniciar sesión'
  const intro = view === 'recovery'
    ? sent
      ? 'Escribe el código y define tu nueva contraseña.'
      : 'Ingresa tu correo y te enviaremos un código de recuperación.'
    : method === 'otp'
      ? sent
        ? 'Escribe el código de 8 dígitos que enviamos a tu correo.'
        : 'Te enviaremos un código de un solo uso a tu correo.'
      : 'Accede con tu cuenta de INNOVASAL.'

  const resetFeedback = () => {
    setError(null)
    setNotice(null)
  }

  const changeMethod = (next: 'password' | 'otp') => {
    setMethod(next)
    setSent(false)
    setOtp('')
    setCaptcha(EMPTY_CAPTCHA)
    resetFeedback()
  }

  const changeView = (next: 'login' | 'recovery') => {
    setView(next)
    setMethod('password')
    setSent(false)
    setOtp('')
    setNewPassword('')
    setCaptcha(EMPTY_CAPTCHA)
    resetFeedback()
  }

  const submitPassword = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    resetFeedback()
    try {
      await login(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.')
    } finally {
      setBusy(false)
    }
  }

  const requestLoginOtp = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    resetFeedback()
    try {
      const res = await requestOtp(email, captcha.challengeId, captcha.answer)
      setSent(true)
      setNotice(res.message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el código.')
    } finally {
      setBusy(false)
    }
  }

  const submitOtp = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    resetFeedback()
    try {
      await loginOtp(email, otp)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código inválido o expirado.')
    } finally {
      setBusy(false)
    }
  }

  const requestReset = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    resetFeedback()
    try {
      const res = await requestPasswordReset(email, captcha.challengeId, captcha.answer)
      setSent(true)
      setNotice(res.message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el código.')
    } finally {
      setBusy(false)
    }
  }

  const submitReset = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    resetFeedback()
    try {
      await resetPassword(email, otp, newPassword)
      changeView('login')
      setNotice('Contraseña actualizada. Ya puedes iniciar sesión.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-screen">
      <aside className="login-brand-panel" aria-label="INNOVASAL Finanzas">
        <div className="login-brand">
          <span className="login-mark" aria-hidden="true"><ShieldIcon className="h-6 w-6" /></span>
          <span className="login-wordmark">INNOVASAL <span>Finanzas</span></span>
        </div>
        <div className="login-brand-message">
          <span className="login-brand-rule" aria-hidden="true" />
          <p className="login-brand-statement">Claridad y control<br />en cada acceso.</p>
        </div>
        <div className="login-brand-footer">
          <span className="login-restricted"><LockIcon className="h-4 w-4" /> Acceso restringido</span>
        </div>
      </aside>
      <main className="login-form-panel">
        <section className="login-form" aria-labelledby="login-title">
          <div className="login-form-inner">
            <h1 id="login-title" className="login-title">{title}</h1>
            <p className="login-intro">{intro}</p>
            {sessionNotice ? (
              <div role="status" className="login-session-notice">
                <InfoIcon className="login-session-icon" aria-hidden="true" />
                <p>{sessionNotice}</p>
                <button type="button" onClick={clearNotice} aria-label="Cerrar aviso">
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>
            ) : null}

          {view === 'login' ? (
            <>
              <Tabs className="login-method-tabs" ariaLabel="Método de acceso" value={method}
                onChange={valor => changeMethod(valor)}
                items={[
                  { id: 'password', label: 'Contraseña' },
                  { id: 'otp', label: 'Código (OTP)' },
                ]} />

              {method === 'password' ? (
                <form onSubmit={submitPassword} className="flex flex-col gap-4">
                  <Field label="Correo electrónico" htmlFor="login-email" labelStyle="plain">
                    <input
                      id="login-email"
                      className={inputClass}
                      type="email"
                      autoComplete="username"
                      placeholder="usuario@ejemplo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </Field>
                  <Field label="Contraseña" htmlFor="login-password" labelStyle="plain">
                    <input
                      id="login-password"
                      className={inputClass}
                      type="password"
                      autoComplete="current-password"
                      placeholder="Ingresa tu contraseña"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </Field>
                  <SubmitButton busy={busy} idle="Iniciar sesión" />
                  <button
                    type="button"
                    onClick={() => changeView('recovery')}
                    className="text-center text-xs text-link hover:underline"
                  >
                    Olvidé mi contraseña
                  </button>
                </form>
              ) : !sent ? (
                <form onSubmit={requestLoginOtp} className="flex flex-col gap-4">
                  <Field label="Correo electrónico" htmlFor="otp-email" labelStyle="plain">
                    <input
                      id="otp-email"
                      className={inputClass}
                      type="email"
                      autoComplete="username"
                      placeholder="usuario@ejemplo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </Field>
                  <Field label="CAPTCHA" htmlFor="otp-captcha" labelStyle="plain">
                    <CaptchaBox inputId="otp-captcha" value={captcha} onChange={setCaptcha} disabled={busy} />
                  </Field>
                  <SubmitButton busy={busy} idle="Enviar código" />
                  <button
                    type="button"
                    onClick={() => changeView('recovery')}
                    className="text-center text-xs text-link hover:underline"
                  >
                    Olvidé mi contraseña
                  </button>
                </form>
              ) : (
                <form onSubmit={submitOtp} className="flex flex-col gap-4">
                  <Field label="Correo electrónico" htmlFor="otp-email-readonly" labelStyle="plain">
                    <input id="otp-email-readonly" className={inputClass} value={email} readOnly />
                  </Field>
                  <Field label="Código de 8 dígitos" htmlFor="otp-codigo" labelStyle="plain">
                    <OtpInput id="otp-codigo" className="login-otp" value={otp} onChange={setOtp} disabled={busy} />
                  </Field>
                  <p className="text-center text-xs text-slate">
                    Vence en <span className="font-medium text-navy">{mmss}</span>
                  </p>
                  <SubmitButton busy={busy} idle="Iniciar sesión" />
                  <button
                    type="button"
                    onClick={() => {
                      setSent(false)
                      setOtp('')
                      setCaptcha(EMPTY_CAPTCHA)
                      resetFeedback()
                    }}
                    className="text-center text-xs text-link hover:underline"
                  >
                    Reenviar código
                  </button>
                </form>
              )}
            </>
          ) : !sent ? (
            <form onSubmit={requestReset} className="flex flex-col gap-4">
              <Field label="Correo electrónico" htmlFor="recovery-email" labelStyle="plain">
                <input
                  id="recovery-email"
                  className={inputClass}
                  type="email"
                  autoComplete="email"
                  placeholder="usuario@ejemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </Field>
              <Field label="CAPTCHA" htmlFor="recovery-captcha" labelStyle="plain">
                <CaptchaBox inputId="recovery-captcha" value={captcha} onChange={setCaptcha} disabled={busy} />
              </Field>
              <SubmitButton busy={busy} idle="Enviar código" />
              <button
                type="button"
                onClick={() => changeView('login')}
                className="text-center text-xs text-link hover:underline"
              >
                Volver al inicio de sesión
              </button>
            </form>
          ) : (
            <form onSubmit={submitReset} className="flex flex-col gap-4">
              <Field label="Código de 8 dígitos" htmlFor="recovery-otp" labelStyle="plain">
                <OtpInput id="recovery-otp" className="login-otp" value={otp} onChange={setOtp} disabled={busy} />
              </Field>
              <Field label="Nueva contraseña" htmlFor="recovery-password" labelStyle="plain"
                hint="Mínimo 8 caracteres, con mayúscula, minúscula y número.">
                <input
                  id="recovery-password"
                  className={inputClass}
                  type="password"
                  autoComplete="new-password"
                  placeholder="Mínimo 8 caracteres"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </Field>
              <p className="text-center text-xs text-slate">
                Vence en <span className="font-medium text-navy">{mmss}</span>
              </p>
              <SubmitButton busy={busy} idle="Restablecer contraseña" />
              <button
                type="button"
                onClick={() => changeView('login')}
                className="text-center text-xs text-link hover:underline"
              >
                Volver al inicio de sesión
              </button>
            </form>
          )}

            {error ? <InfoNote tone="danger" role="alert" className="login-feedback">{error}</InfoNote> : null}
            {notice ? <InfoNote role="status" className="login-feedback">{notice}</InfoNote> : null}
          </div>
        </section>
        <span className="login-mobile-restricted"><LockIcon className="h-4 w-4" /> Acceso restringido</span>
      </main>
    </div>
  )
}

function SubmitButton({ busy, idle }: { busy: boolean; idle: string }) {
  return (
    <Button className="w-full" type="submit" disabled={busy}>
      {busy ? 'Procesando…' : idle}
    </Button>
  )
}
