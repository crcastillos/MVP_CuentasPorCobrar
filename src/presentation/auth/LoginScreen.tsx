import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from './AuthContext'
import { requestOtp, requestPasswordReset, resetPassword } from '../../infrastructure/http/auth'
import { Field } from '../ui/Field'
import { ShieldIcon } from '../ui/Icons'
import { CaptchaBox, type CaptchaValue } from './CaptchaBox'
import { OtpInput } from './OtpInput'

const inputClass =
  'rounded-lg border border-line px-3 py-2 text-[13px] text-ink focus:border-navy/40 focus:outline-none'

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
      setError(err instanceof Error ? err.message : 'No fue posible iniciar sesión.')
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
      setError(err instanceof Error ? err.message : 'No fue posible enviar el código.')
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
      setError(err instanceof Error ? err.message : 'No fue posible enviar el código.')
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
      setError(err instanceof Error ? err.message : 'No fue posible cambiar la contraseña.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app-backdrop flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-[440px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy text-white shadow-[0_18px_40px_-24px_rgba(15,47,99,0.9)]">
            <ShieldIcon className="h-7 w-7" />
          </span>
          <h1 className="mt-4 font-display text-[22px] font-semibold tracking-[-0.02em] text-navy">INNOVASAL Finanzas</h1>
          <p className="mt-1 max-w-[320px] text-[12px] leading-relaxed text-slate">
            Accede para registrar DTE, gestionar cobros y consultar reportes.
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-white p-6 shadow-[0_18px_45px_-32px_rgba(15,47,99,0.45)]">
          {sessionNotice ? (
            <div className="mb-4 flex items-start justify-between gap-2 rounded-lg border border-sky/20 bg-sky-soft px-3 py-2 text-[11.5px] leading-relaxed text-link">
              <p>{sessionNotice}</p>
              <button
                type="button"
                onClick={clearNotice}
                className="shrink-0 text-link hover:text-link/80"
                aria-label="Cerrar aviso"
              >
                ✕
              </button>
            </div>
          ) : null}

          {view === 'login' ? (
            <>
              <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-mist p-1">
                <button
                  type="button"
                  onClick={() => changeMethod('password')}
                  className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                    method === 'password' ? 'bg-white text-navy shadow-sm' : 'text-slate hover:text-navy'
                  }`}
                >
                  Contraseña
                </button>
                <button
                  type="button"
                  onClick={() => changeMethod('otp')}
                  className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                    method === 'otp' ? 'bg-white text-navy shadow-sm' : 'text-slate hover:text-navy'
                  }`}
                >
                  Código (OTP)
                </button>
              </div>

              {method === 'password' ? (
                <form onSubmit={submitPassword} className="flex flex-col gap-4">
                  <Field label="Correo electrónico" htmlFor="login-email" labelStyle="plain">
                    <input
                      id="login-email"
                      className={inputClass}
                      type="email"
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
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </Field>
                  <SubmitButton busy={busy} idle="Iniciar sesión" />
                  <button
                    type="button"
                    onClick={() => changeView('recovery')}
                    className="text-center text-[11.5px] text-link hover:underline"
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
                    className="text-center text-[11.5px] text-link hover:underline"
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
                    <OtpInput id="otp-codigo" value={otp} onChange={setOtp} disabled={busy} />
                  </Field>
                  <p className="text-center text-[11px] text-slate">
                    Vence en <span className="font-medium text-navy">{mmss}</span>
                  </p>
                  <SubmitButton busy={busy} idle="Ingresar" />
                  <button
                    type="button"
                    onClick={() => {
                      setSent(false)
                      setOtp('')
                      setCaptcha(EMPTY_CAPTCHA)
                      resetFeedback()
                    }}
                    className="text-center text-[11.5px] text-link hover:underline"
                  >
                    Reenviar código
                  </button>
                </form>
              )}
            </>
          ) : !sent ? (
            <form onSubmit={requestReset} className="flex flex-col gap-4">
              <p className="text-[12px] text-slate">
                Recupera tu contraseña con un código enviado a tu correo.
              </p>
              <Field label="Correo electrónico" htmlFor="recovery-email" labelStyle="plain">
                <input
                  id="recovery-email"
                  className={inputClass}
                  type="email"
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
                className="text-center text-[11.5px] text-link hover:underline"
              >
                Volver al inicio de sesión
              </button>
            </form>
          ) : (
            <form onSubmit={submitReset} className="flex flex-col gap-4">
              <Field label="Código de 8 dígitos" htmlFor="recovery-otp" labelStyle="plain">
                <OtpInput id="recovery-otp" value={otp} onChange={setOtp} disabled={busy} />
              </Field>
              <Field label="Nueva contraseña" htmlFor="recovery-password" labelStyle="plain"
                hint="Mínimo 8 caracteres, con mayúscula, minúscula y número.">
                <input
                  id="recovery-password"
                  className={inputClass}
                  type="password"
                  placeholder="Mínimo 8 caracteres"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </Field>
              <p className="text-center text-[11px] text-slate">
                Vence en <span className="font-medium text-navy">{mmss}</span>
              </p>
              <SubmitButton busy={busy} idle="Restablecer contraseña" />
              <button
                type="button"
                onClick={() => changeView('login')}
                className="text-center text-[11.5px] text-link hover:underline"
              >
                Volver al inicio de sesión
              </button>
            </form>
          )}

          {error ? <p className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-[11.5px] text-danger">{error}</p> : null}
          {notice ? <p className="mt-3 rounded-lg bg-sky-soft px-3 py-2 text-[11.5px] text-link">{notice}</p> : null}
        </div>

        <p className="mt-5 text-center text-xs text-slate">
          El Salvador · Facturación electrónica · Acceso restringido
        </p>
      </div>
    </div>
  )
}

function SubmitButton({ busy, idle }: { busy: boolean; idle: string }) {
  return (
    <button
      className="w-full rounded-lg bg-navy px-4 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-navy-deep disabled:opacity-60"
      type="submit"
      disabled={busy}
    >
      {busy ? 'Procesando…' : idle}
    </button>
  )
}
