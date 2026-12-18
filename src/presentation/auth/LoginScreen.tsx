import { useEffect, useRef, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { requestOtp, requestPasswordReset, resetPassword } from '../../infrastructure/http/auth'
import { Alert, AlertDescription } from '@/presentation/shadcn/ui/alert'
import { Button } from '@/presentation/shadcn/ui/button'
import { Input } from '@/presentation/shadcn/ui/input'
import { Label } from '@/presentation/shadcn/ui/label'
import { Eye, EyeOff, KeyRound, LoaderCircle, LockKeyhole, Mail, MailCheck } from 'lucide-react'
import { Card } from '@/presentation/shadcn/ui/card'
import { SheetDescription, SheetTitle } from '@/presentation/shadcn/ui/sheet'
import { AlertIcon, CloseIcon, InfoIcon, LockIcon, ShieldIcon } from '../ui/Icons'
import { CaptchaBox, type CaptchaValue } from './CaptchaBox'
import { LoginOtpInput } from './LoginOtpInput'
import './LoginScreen.css'

const EMPTY_CAPTCHA: CaptchaValue = { challengeId: '', answer: '' }

/** Tarjeta de acceso con todos sus flujos. La usan la ruta `/login` y el panel de la portada. */
export function LoginForm({ enPanel = false }: { enPanel?: boolean }) {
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

  // Al cambiar de paso, el foco va al primer campo por llenar; no al abrir la tarjeta.
  const tarjeta = useRef<HTMLDivElement>(null)
  const enfocar = useRef(false)
  useEffect(() => {
    if (!enfocar.current) return
    enfocar.current = false
    tarjeta.current?.querySelector<HTMLInputElement>('form input:not([readonly])')?.focus()
  }, [view, sent])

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
      ? 'Escribe el código que recibiste y elige tu nueva contraseña.'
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
    enfocar.current = true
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
      enfocar.current = true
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
      enfocar.current = true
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

  const encabezado = <h1 {...(enPanel ? {} : { id: 'login-title' })} className="login-title">{title}</h1>
  const entradilla = <p className="login-intro">{intro}</p>

  return (
          <Card ref={tarjeta} className="login-card">
            {view === 'login' && <p className="login-eyebrow">Qué bueno verte</p>}
            {enPanel ? (
              <>
                <SheetTitle asChild>{encabezado}</SheetTitle>
                <SheetDescription asChild>{entradilla}</SheetDescription>
              </>
            ) : <>{encabezado}{entradilla}</>}
            {sessionNotice ? (
              <Alert unstyled role="status" className="login-session-notice">
                <InfoIcon className="login-session-icon" aria-hidden="true" />
                <p>{sessionNotice}</p>
                <Button unstyled onClick={clearNotice} aria-label="Cerrar aviso">
                  <CloseIcon className="h-4 w-4" />
                </Button>
              </Alert>
            ) : null}

          {view === 'login' ? (
            <>
              <nav className="login-method-tabs" aria-label="Método de acceso">
                <div className="flex gap-1 overflow-x-auto border-b border-line">
                  {([['password', 'Contraseña', KeyRound], ['otp', 'Código (OTP)', MailCheck]] as const).map(([id, label, Icono]) => (
                    <Button key={id} variant="ghost" aria-pressed={method === id} onClick={() => changeMethod(id)}>
                      <Icono aria-hidden="true" />
                      {label}
                    </Button>
                  ))}
                </div>
              </nav>

              {method === 'password' ? (
                <form key="password" onSubmit={submitPassword} className="flex flex-col gap-4">
                  <LoginField label="Correo electrónico" htmlFor="login-email">
                    <LoginInput
                      id="login-email"
                      type="email"
                      autoComplete="username"
                      placeholder="usuario@ejemplo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </LoginField>
                  <LoginField label="Contraseña" htmlFor="login-password">
                    <LoginInput
                      id="login-password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Ingresa tu contraseña"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </LoginField>
                  <SubmitButton busy={busy} idle="Iniciar sesión" />
                  <Button variant="ghost"
                    type="button"
                    onClick={() => changeView('recovery')}
                    className="login-secondary"
                  >
                    Olvidé mi contraseña
                  </Button>
                </form>
              ) : !sent ? (
                <form key="otp-request" onSubmit={requestLoginOtp} className="flex flex-col gap-4">
                  <LoginField label="Correo electrónico" htmlFor="otp-email">
                    <LoginInput
                      id="otp-email"
                      type="email"
                      autoComplete="username"
                      placeholder="usuario@ejemplo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </LoginField>
                  <LoginField label="CAPTCHA" htmlFor="otp-captcha">
                    <CaptchaBox inputId="otp-captcha" value={captcha} onChange={setCaptcha} disabled={busy} />
                  </LoginField>
                  <SubmitButton busy={busy} idle="Enviar código" />
                  <Button variant="ghost"
                    type="button"
                    onClick={() => changeView('recovery')}
                    className="login-secondary"
                  >
                    Olvidé mi contraseña
                  </Button>
                </form>
              ) : (
                <form key="otp-submit" onSubmit={submitOtp} className="flex flex-col gap-4">
                  <LoginField label="Correo electrónico" htmlFor="otp-email-readonly">
                    <LoginInput id="otp-email-readonly" value={email} readOnly />
                  </LoginField>
                  <LoginField label="Código de 8 dígitos" htmlFor="otp-codigo">
                    <LoginOtpInput id="otp-codigo" value={otp} onChange={setOtp} disabled={busy} />
                  </LoginField>
                  <p className="text-center text-xs text-slate">
                    Vence en <span className="font-medium text-navy">{mmss}</span>
                  </p>
                  <SubmitButton busy={busy} idle="Iniciar sesión" />
                  <Button variant="ghost"
                    type="button"
                    onClick={() => {
                      enfocar.current = true
                      setSent(false)
                      setOtp('')
                      setCaptcha(EMPTY_CAPTCHA)
                      resetFeedback()
                    }}
                    className="login-secondary"
                  >
                    Pedir otro código
                  </Button>
                </form>
              )}
            </>
          ) : !sent ? (
            <form key="recovery-request" onSubmit={requestReset} className="flex flex-col gap-4">
              <LoginField label="Correo electrónico" htmlFor="recovery-email">
                <LoginInput
                  id="recovery-email"
                  type="email"
                  autoComplete="email"
                  placeholder="usuario@ejemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </LoginField>
              <LoginField label="CAPTCHA" htmlFor="recovery-captcha">
                <CaptchaBox inputId="recovery-captcha" value={captcha} onChange={setCaptcha} disabled={busy} />
              </LoginField>
              <SubmitButton busy={busy} idle="Enviar código" />
              <Button variant="ghost"
                type="button"
                onClick={() => changeView('login')}
                className="login-secondary"
              >
                Volver al inicio de sesión
              </Button>
            </form>
          ) : (
            <form key="recovery-submit" onSubmit={submitReset} className="flex flex-col gap-4">
              <LoginField label="Código de 8 dígitos" htmlFor="recovery-otp">
                <LoginOtpInput id="recovery-otp" value={otp} onChange={setOtp} disabled={busy} />
              </LoginField>
              <LoginField label="Nueva contraseña" htmlFor="recovery-password"
                hint="Mínimo 8 caracteres, con mayúscula, minúscula y número.">
                <LoginInput
                  id="recovery-password"
                  type="password"
                  autoComplete="new-password"
                  aria-describedby="recovery-password-hint"
                  placeholder="Mínimo 8 caracteres"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </LoginField>
              <p className="text-center text-xs text-slate">
                Vence en <span className="font-medium text-navy">{mmss}</span>
              </p>
              <SubmitButton busy={busy} idle="Restablecer contraseña" />
              <Button variant="ghost"
                type="button"
                onClick={() => changeView('login')}
                className="login-secondary"
              >
                Volver al inicio de sesión
              </Button>
            </form>
          )}

            {error ? (
              <LoginFeedback error>
                {error}
                {view === 'login' && method === 'password' && <span className="block text-xs">Revisa tu correo y contraseña e inténtalo de nuevo.</span>}
              </LoginFeedback>
            ) : null}
            {notice ? <LoginFeedback>{notice}</LoginFeedback> : null}
          </Card>
  )
}

export function LoginScreen() {
  return (
    <div className="login-screen">
      <aside className="login-brand-panel" aria-label="INNOVASAL Finanzas">
        <div className="login-brand">
          <span className="login-mark" aria-hidden="true"><ShieldIcon className="h-6 w-6" /></span>
          <span className="login-wordmark">INNOVASAL <span>Finanzas</span></span>
        </div>
        <div className="login-art" aria-hidden="true">
          <span className="login-orbit" />
          <span className="login-circle" />
          <span className="login-dot login-dot-1" />
          <span className="login-dot login-dot-2" />
          <span className="login-dot login-dot-3" />
          <span className="login-art-card"><LockKeyhole /></span>
        </div>
        <div className="login-brand-message">
          <span className="login-brand-rule" aria-hidden="true" />
          <p className="login-brand-statement">Claridad y control<br />en cada acceso.</p>
          <p className="login-brand-support">Entra con tu contraseña o con un código que te enviamos al correo.</p>
        </div>
        <div className="login-brand-footer">
          <span className="login-restricted"><LockIcon className="h-4 w-4" /> Acceso restringido</span>
        </div>
      </aside>
      <main className="login-form-panel">
        <section className="login-form" aria-labelledby="login-title">
          <LoginForm />
        </section>
        <a href="/" className="mt-6 inline-flex min-h-11 items-center justify-center text-sm font-semibold text-link underline-offset-4 hover:underline">
          Conoce la plataforma
        </a>
        <span className="login-mobile-restricted"><LockIcon className="h-4 w-4" /> Acceso restringido</span>
      </main>
    </div>
  )
}

function LoginInput({ id, type, onChange, onKeyUp, 'aria-describedby': hintId, ...props }: ComponentProps<typeof Input>) {
  const [error, setError] = useState('')
  const [visible, setVisible] = useState(false)
  const [mayusculas, setMayusculas] = useState(false)
  const esClave = type === 'password'
  const errorId = error ? `${id}-error` : undefined
  const capsId = mayusculas ? `${id}-mayus` : undefined
  const Icono = esClave ? LockKeyhole : Mail
  return (
    <>
      <div className={'login-input-box' + (esClave ? ' login-input-clave' : '')}>
      <Icono aria-hidden="true" className="login-input-icon" />
      <Input {...props} id={id} type={esClave && visible ? 'text' : type} aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId, capsId].filter(Boolean).join(' ') || undefined}
        onKeyUp={event => {
          if (esClave) setMayusculas(event.getModifierState('CapsLock'))
          onKeyUp?.(event)
        }}
        onInvalid={event => {
          event.preventDefault()
          const input = event.currentTarget
          setError(input.validity.typeMismatch
            ? 'Ingresa un correo electrónico válido.'
            : esClave ? 'Ingresa tu contraseña.' : 'Ingresa tu correo electrónico.')
          if (input.form?.querySelector('input:invalid') === input) input.focus()
        }}
        onChange={event => {
          if (error) setError('')
          onChange?.(event)
        }}
      />
      {esClave && (
        <Button unstyled className="login-reveal" aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible} onClick={() => setVisible(actual => !actual)}>
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </Button>
      )}
      </div>
      {mayusculas && <p id={capsId} role="status" className="text-xs text-warning">Tienes activadas las mayúsculas.</p>}
      {error && <p id={errorId} role="alert" className="flex items-start gap-1.5 text-xs leading-relaxed text-danger">
        <AlertIcon className="mt-0.5 size-3.5 shrink-0" />{error}
      </p>}
    </>
  )
}

function LoginField({ label, htmlFor, hint, children }: {
  label: string
  htmlFor: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p id={`${htmlFor}-hint`} className="text-xs leading-relaxed text-slate">{hint}</p>}
    </div>
  )
}

function LoginFeedback({ error = false, children }: { error?: boolean; children: ReactNode }) {
  const Icon = error ? AlertIcon : InfoIcon
  return (
    <Alert variant={error ? 'destructive' : 'default'} role={error ? 'alert' : 'status'}
      className={`login-feedback gap-x-2 px-3 py-2.5 text-sm leading-relaxed ${
        error ? 'border-danger-line bg-danger-soft text-danger' : 'border-sky-line bg-sky-soft text-sky-deep'
      }`}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <AlertDescription className="min-w-0 wrap-anywhere text-inherit">{children}</AlertDescription>
    </Alert>
  )
}

function SubmitButton({ busy, idle }: { busy: boolean; idle: string }) {
  return (
    <Button type="submit" disabled={busy}
      className="login-submit w-full rounded-lg font-semibold hover:bg-navy-deep disabled:bg-surface-muted disabled:text-navy-soft disabled:opacity-100">
      {busy && <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
      {busy ? 'Procesando…' : idle}
    </Button>
  )
}
