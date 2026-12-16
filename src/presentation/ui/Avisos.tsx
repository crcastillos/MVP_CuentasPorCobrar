/** Dibuja los mensajes pedidos con `notificar`. Se monta una sola vez, en la raíz. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { CircleHelp, Clock, TriangleAlert } from 'lucide-react'
import { Toaster } from 'sonner'
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/presentation/shadcn/ui/alert-dialog'
import { Button } from '@/presentation/shadcn/ui/button'
import { formatCountdown, remainingMs } from '../../application/session/session'
import { controlClassName } from './controls'
import { leerAvisos, responderAviso, suscribirAvisos, type Aviso, type AvisoSesion } from './notificar'
import { Textarea } from '@/presentation/shadcn/ui/textarea'

const enfocado = () => document.activeElement instanceof HTMLElement ? document.activeElement : null

export function Avisos() {
  const { aviso, sesion } = useSyncExternalStore(suscribirAvisos, leerAvisos)
  return (
    <>
      {aviso && <Pregunta key={aviso.id} aviso={aviso} />}
      {sesion && <Sesion key={sesion.id} sesion={sesion} />}
      {/* Fuera de #root: los diálogos propios lo dejan inerte mientras están abiertos. */}
      {createPortal(<Toaster position="top-center" richColors closeButton duration={6000}
        containerAriaLabel="Notificaciones" toastOptions={{ closeButtonAriaLabel: 'Cerrar notificación' }} />, document.body)}
    </>
  )
}

/** Radix devuelve el foco a su disparador; aquí no hay uno, así que se recuerda quién lo tenía. */
function useFocoDeRetorno() {
  const [anterior] = useState(enfocado)
  useEffect(() => () => { window.setTimeout(() => { if (anterior?.isConnected) anterior.focus() }) }, [anterior])
}

function Pregunta({ aviso }: { aviso: Aviso }) {
  const [motivo, setMotivo] = useState('')
  const [falta, setFalta] = useState(false)
  const campo = useRef<HTMLTextAreaElement>(null)
  const principal = useRef<HTMLButtonElement>(null)
  const cancelar = useRef<HTMLButtonElement>(null)
  useFocoDeRetorno()
  const Icono = aviso.destructiva ? TriangleAlert : CircleHelp

  function aceptar() {
    if (aviso.pideMotivo && !motivo.trim()) {
      setFalta(true)
      campo.current?.focus()
      return
    }
    responderAviso(aviso.id, true, motivo)
  }

  return (
    <AlertDialog open onOpenChange={abierto => { if (!abierto) responderAviso(aviso.id, false) }}>
      <AlertDialogContent onCloseAutoFocus={evento => evento.preventDefault()}
        onOpenAutoFocus={evento => {
          evento.preventDefault()
          ;(campo.current ?? (aviso.destructiva && aviso.cancelar ? cancelar.current : principal.current))?.focus()
        }}>
        <AlertDialogHeader>
          <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-full ${aviso.destructiva ? 'bg-destructive-soft text-destructive' : 'bg-info-soft text-primary'}`}>
            <Icono className="size-5" />
          </span>
          <div className="min-w-0">
            <AlertDialogTitle>{aviso.titulo}</AlertDialogTitle>
            <AlertDialogDescription>{aviso.texto}</AlertDialogDescription>
          </div>
        </AlertDialogHeader>
        {aviso.pideMotivo && (
          <div className="space-y-1.5">
            <label htmlFor="aviso-motivo" className="text-sm font-semibold">Motivo</label>
            <Textarea id="aviso-motivo" ref={campo} rows={3} maxLength={500} value={motivo} className={controlClassName}
              aria-invalid={falta || undefined} aria-describedby={falta ? 'aviso-motivo-error' : undefined}
              onChange={evento => { setMotivo(evento.target.value); setFalta(false) }} />
            {falta && <p id="aviso-motivo-error" role="alert" className="text-xs text-destructive">Escribe el motivo de la operación.</p>}
          </div>
        )}
        <AlertDialogFooter>
          {aviso.cancelar && (
            <Button ref={cancelar} variant="outline" className="h-11 sm:h-10" onClick={() => responderAviso(aviso.id, false)}>{aviso.cancelar}</Button>
          )}
          <Button ref={principal} variant={aviso.destructiva && aviso.cancelar ? 'destructive' : 'default'} className="h-11 sm:h-10" onClick={aceptar}>{aviso.accion}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function Sesion({ sesion }: { sesion: AvisoSesion }) {
  const [restante, setRestante] = useState(() => formatCountdown(remainingMs(sesion.deadline)))
  const continuar = useRef<HTMLButtonElement>(null)
  useFocoDeRetorno()
  useEffect(() => {
    const id = window.setInterval(() => setRestante(formatCountdown(remainingMs(sesion.deadline))), 1000)
    return () => window.clearInterval(id)
  }, [sesion.deadline])

  return (
    <AlertDialog open>
      <AlertDialogContent data-aviso-sesion className="z-[100]" overlayClassName="z-[100]"
        onEscapeKeyDown={evento => evento.preventDefault()}
        onCloseAutoFocus={evento => evento.preventDefault()}
        onOpenAutoFocus={evento => { evento.preventDefault(); continuar.current?.focus() }}>
        <AlertDialogHeader>
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-warning-soft text-warning">
            <Clock className="size-5" />
          </span>
          <div className="min-w-0">
            <AlertDialogTitle>Tu sesión está por expirar</AlertDialogTitle>
            <AlertDialogDescription>
              Por tu seguridad, la cerraremos en <strong className="font-semibold tabular-nums text-foreground">{restante}</strong>. Continúa para seguir trabajando.
            </AlertDialogDescription>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="destructiveSoft" className="h-11 sm:h-10" onClick={sesion.salir}>Cerrar sesión</Button>
          <Button ref={continuar} className="h-11 sm:h-10" onClick={sesion.continuar}>Continuar sesión</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
