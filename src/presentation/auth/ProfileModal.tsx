import { useEffect, useState, type RefObject } from 'react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { Tabs } from '../ui/Tabs'
import { controlClassName } from '../ui/controls'
import { OtpInput } from './OtpInput'
import { InfoNote } from '../ui/Layout'
import { useAuth } from './AuthContext'
import { formatCountdown, IDLE_TIMEOUT_MS, nextAccessRefreshDelayMs } from '../../application/session/session'
import { getMe, type MeResponse } from '../../infrastructure/http/auth'
import {
  changePassword,
  getSmtp,
  requestChangePassword,
  testSmtp,
  updateProfile,
  updateSmtp,
  type SmtpSettingsDto,
} from '../../infrastructure/http/profile'
import { Input } from '@/presentation/shadcn/ui/input'
import { CheckboxInput } from '../ui/CheckboxInput'

const inputClass = controlClassName

const EMPTY_SMTP: SmtpSettingsDto = {
  host: '',
  port: 587,
  useSsl: true,
  username: '',
  password: '',
  fromName: 'INNOVASAL Finanzas',
  fromEmail: '',
}

type Tab = 'datos' | 'password' | 'smtp'

export function ProfileModal({ open, onClose, accesoLegado, returnFocusTo }: {
  open: boolean; onClose: () => void; accesoLegado: boolean
  /** La opción del menú que lo abre desaparece: el foco vuelve a este control. */
  returnFocusTo?: RefObject<HTMLElement | null>
}) {
  const { session } = useAuth()
  const [me, setMe] = useState<MeResponse | null>(null)
  const [tab, setTab] = useState<Tab>('datos')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const [nombre, setNombre] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [sentOtp, setSentOtp] = useState(false)
  const [busyPassword, setBusyPassword] = useState(false)
  const [seconds, setSeconds] = useState(0)

  const [smtp, setSmtp] = useState<SmtpSettingsDto>(EMPTY_SMTP)
  const [busySmtp, setBusySmtp] = useState(false)

  const isAdmin = accesoLegado && (me?.roles.includes('Admin') ?? false)
  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  useEffect(() => {
    if (!open) return
    setError(null)
    setNotice(null)
    setTab('datos')
    setSentOtp(false)
    setSeconds(0)
    setOtp('')
    setNewPassword('')
    getMe()
      .then((user) => {
        setMe(user)
        setNombre(user.nombreCompleto ?? '')
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar el perfil.'))
  }, [open])

  useEffect(() => {
    if (!open) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [open])

  useEffect(() => {
    if (!open || tab !== 'smtp' || !isAdmin) return
    getSmtp()
      .then((settings) => setSmtp({ ...settings, password: '' }))
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar el SMTP.'))
  }, [open, tab, isAdmin])

  useEffect(() => {
    if (!sentOtp) return
    const id = window.setInterval(() => {
      setSeconds((current) => (current > 0 ? current - 1 : 0))
    }, 1000)
    return () => window.clearInterval(id)
  }, [sentOtp])

  const saveProfile = async () => {
    setSavingProfile(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await updateProfile(nombre.trim() || null)
      setMe(updated)
      setNotice('Perfil actualizado.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el perfil.')
    } finally {
      setSavingProfile(false)
    }
  }

  const requestPasswordChange = async () => {
    setBusyPassword(true)
    setError(null)
    setNotice(null)
    try {
      const res = await requestChangePassword()
      setSentOtp(true)
      setSeconds(300)
      setNotice(res.message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el código.')
    } finally {
      setBusyPassword(false)
    }
  }

  const confirmPasswordChange = async () => {
    setBusyPassword(true)
    setError(null)
    setNotice(null)
    try {
      await changePassword(otp, newPassword)
      setSentOtp(false)
      setSeconds(0)
      setOtp('')
      setNewPassword('')
      setNotice('Contraseña actualizada.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña.')
    } finally {
      setBusyPassword(false)
    }
  }

  const saveSmtp = async () => {
    setBusySmtp(true)
    setError(null)
    setNotice(null)
    try {
      await updateSmtp({ ...smtp, password: smtp.password || null })
      setNotice('Configuración SMTP guardada.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el SMTP.')
    } finally {
      setBusySmtp(false)
    }
  }

  const sendTest = async () => {
    setBusySmtp(true)
    setError(null)
    setNotice(null)
    try {
      const res = await testSmtp({ ...smtp, password: smtp.password || null })
      setNotice(res.message)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el correo de prueba.')
    } finally {
      setBusySmtp(false)
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'datos', label: 'Datos' },
    { id: 'password', label: 'Contraseña' },
    ...(isAdmin ? [{ id: 'smtp' as Tab, label: 'SMTP' }] : []),
  ]

  return (
    <Modal open={open} title="Mi perfil" subtitle="Gestiona tus datos, contraseña y correo saliente." onClose={onClose} returnFocusTo={returnFocusTo}>
      <div className="p-4 sm:p-5">
        <Tabs className="mb-4" ariaLabel="Configuración del perfil" panelId="panel-perfil" value={tab}
          onChange={valor => { setTab(valor); setError(null); setNotice(null) }} items={tabs} />

        <div id="panel-perfil" role="tabpanel" aria-labelledby={`panel-perfil-${tab}`}>
        {tab === 'datos' ? (
          <div className="flex flex-col gap-3">
            <Field label="Correo electrónico" htmlFor="perfil-email">
              <Input id="perfil-email" className={inputClass + ' bg-surface-soft'} value={me?.email ?? ''} readOnly />
            </Field>
            <Field label="Nombre completo" htmlFor="perfil-nombre">
              <Input id="perfil-nombre" className={inputClass} value={nombre} onChange={(e) => setNombre(e.target.value)} />
            </Field>
            {session ? (
              <div className="rounded-lg border border-line bg-surface-soft px-3 py-2.5 text-xs leading-relaxed text-slate">
                <p>
                  Tu sesión se cerrará tras {formatCountdown(IDLE_TIMEOUT_MS)} de inactividad (minutos y segundos).
                </p>
                <p className="mt-1">
                  Próxima renovación del acceso en{' '}
                  <span className="font-medium tabular-nums text-navy">
                    {formatCountdown(nextAccessRefreshDelayMs(session.accessExpiresAt, now))}
                  </span>
                  .
                </p>
              </div>
            ) : null}
            <div className="flex justify-end">
              <Button onClick={() => void saveProfile()} disabled={savingProfile}>
                {savingProfile ? 'Guardando…' : 'Guardar datos'}
              </Button>
            </div>
          </div>
        ) : null}

        {tab === 'password' ? (
          <div className="flex flex-col gap-3">
            {!sentOtp ? (
              <>
                <p className="text-sm leading-relaxed text-slate">
                  Para cambiar tu contraseña, te enviaremos un código de 8 dígitos a tu correo.
                </p>
                <div className="flex justify-end">
                  <Button onClick={() => void requestPasswordChange()} disabled={busyPassword}>
                    {busyPassword ? 'Enviando…' : 'Enviar código'}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Field label="Código de 8 dígitos" htmlFor="perfil-otp">
                  <OtpInput id="perfil-otp" value={otp} onChange={setOtp} disabled={busyPassword} />
                </Field>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate">
                    {seconds > 0 ? (
                      <>
                        Vence en <span className="font-medium text-navy">{mmss}</span>
                      </>
                    ) : (
                      <span className="text-warn">El código venció.</span>
                    )}
                  </span>
                  {seconds <= 0 ? (
                    <Button
                      variant="secondary"
                      onClick={() => void requestPasswordChange()}
                      disabled={busyPassword}
                    >
                      {busyPassword ? 'Enviando…' : 'Generar nuevo código'}
                    </Button>
                  ) : null}
                </div>
                <Field label="Nueva contraseña" htmlFor="perfil-nueva-password">
                  <Input
                    id="perfil-nueva-password"
                    className={inputClass}
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </Field>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSentOtp(false)
                      setSeconds(0)
                      setOtp('')
                      setNewPassword('')
                    }}
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={() => void confirmPasswordChange()}
                    disabled={busyPassword || otp.length !== 8 || seconds <= 0}
                  >
                    {busyPassword ? 'Cambiando…' : 'Cambiar contraseña'}
                  </Button>
                </div>
              </>
            )}
          </div>
        ) : null}

        {tab === 'smtp' && isAdmin ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-relaxed text-slate">
              Servidor SMTP externo usado para enviar los códigos OTP. La contraseña se guarda cifrada.
            </p>
            <fieldset className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-semibold text-navy">Servidor</legend>
              <Field label="Host" htmlFor="perfil-smtp-host">
                <Input id="perfil-smtp-host" className={inputClass} value={smtp.host} onChange={(e) => setSmtp({ ...smtp, host: e.target.value })} />
              </Field>
              <Field label="Puerto" htmlFor="perfil-smtp-puerto">
                <Input
                  id="perfil-smtp-puerto"
                  className={inputClass}
                  type="number"
                  value={smtp.port}
                  onChange={(e) => setSmtp({ ...smtp, port: Number(e.target.value) })}
                />
              </Field>
              <Field label="Usuario" htmlFor="perfil-smtp-usuario">
                <Input id="perfil-smtp-usuario" className={inputClass} value={smtp.username} onChange={(e) => setSmtp({ ...smtp, username: e.target.value })} />
              </Field>
              <Field label="Contraseña (dejar vacío para conservar)" htmlFor="perfil-smtp-password">
                <Input
                  id="perfil-smtp-password"
                  className={inputClass}
                  type="password"
                  value={smtp.password ?? ''}
                  onChange={(e) => setSmtp({ ...smtp, password: e.target.value })}
                />
              </Field>
            </fieldset>
            <label className="flex items-center gap-2 text-sm text-slate">
              <CheckboxInput checked={smtp.useSsl} onChange={(e) => setSmtp({ ...smtp, useSsl: e.target.checked })} />
              Usar TLS/SSL
            </label>
            <fieldset className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-semibold text-navy">Remitente</legend>
              <Field label="Remitente (nombre)" htmlFor="perfil-smtp-remitente-nombre">
                <Input id="perfil-smtp-remitente-nombre" className={inputClass} value={smtp.fromName} onChange={(e) => setSmtp({ ...smtp, fromName: e.target.value })} />
              </Field>
              <Field label="Remitente (correo)" htmlFor="perfil-smtp-remitente-correo">
                <Input
                  id="perfil-smtp-remitente-correo"
                  className={inputClass}
                  value={smtp.fromEmail}
                  onChange={(e) => setSmtp({ ...smtp, fromEmail: e.target.value })}
                />
              </Field>
            </fieldset>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={() => void sendTest()} disabled={busySmtp}>
                Probar envío
              </Button>
              <Button onClick={() => void saveSmtp()} disabled={busySmtp}>
                {busySmtp ? 'Guardando…' : 'Guardar SMTP'}
              </Button>
            </div>
          </div>
        ) : null}

        {error ? <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p> : null}
        {notice ? <div className="mt-3"><InfoNote role="status" tone="success">{notice}</InfoNote></div> : null}
        </div>
      </div>
    </Modal>
  )
}
