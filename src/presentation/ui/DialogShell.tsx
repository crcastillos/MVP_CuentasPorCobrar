import { useState, type ReactNode, type RefObject } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/presentation/shadcn/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogTitle,
} from '@/presentation/shadcn/ui/dialog'
import { claseTono, type TonoEstado } from './estados'
import './estados.css'

const sizes = {
  xs: 'max-w-[420px]',
  sm: 'max-w-[480px]',
  md: 'max-w-[640px]',
  lg: 'max-w-[760px]',
  xl: 'max-w-[1200px]',
}
export type DialogSize = keyof typeof sizes

const zIndexes = {
  50: 'z-50',
  60: 'z-[60]',
  70: 'z-[70]',
}

export function DialogShell(props: DialogShellProps) {
  return props.open ? <Panel {...props} /> : null
}

type DialogShellProps = {
  open: boolean
  role?: 'dialog' | 'alertdialog'
  title: string
  subtitle?: string
  /** Descripción para lectores cuando no hay encabezado visible. */
  description?: string
  hideHeader?: boolean
  showClose?: boolean
  onClose: () => void
  closeOnBackdrop?: boolean
  saving?: boolean
  suspended?: boolean
  size?: keyof typeof sizes
  zIndex?: keyof typeof zIndexes
  permitirDesplegables?: boolean
  /** Elemento que recibe el foco al cerrar; por omisión, el que lo tenía al abrir. */
  returnFocusTo?: RefObject<HTMLElement | null> | HTMLElement | null
  focusTitle?: boolean
  footer?: ReactNode
  bodyClassName?: string
  panelClassName?: string
  /** Ventana de una acción: franja con el color de su tono. */
  tono?: TonoEstado
  children: ReactNode
}

const enfocado = () => document.activeElement instanceof HTMLElement ? document.activeElement : null

function Panel({
  role = 'dialog',
  title,
  subtitle,
  description,
  hideHeader = false,
  showClose = true,
  onClose,
  closeOnBackdrop = true,
  saving = false,
  suspended = false,
  size = 'md',
  zIndex = 60,
  permitirDesplegables = false,
  returnFocusTo = null,
  focusTitle = false,
  footer,
  bodyClassName = 'min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5',
  panelClassName = '',
  tono,
  children,
}: DialogShellProps) {
  const [anterior] = useState(enfocado)
  const texto = description ?? subtitle

  function devolverFoco(evento: Event) {
    evento.preventDefault()
    const pedido = returnFocusTo && 'current' in returnFocusTo ? returnFocusTo.current : returnFocusTo
    const destino = pedido ?? anterior
    if (destino?.isConnected) destino.focus()
  }

  return (
    <Dialog open onOpenChange={abierto => { if (!abierto && !saving) onClose() }}>
      <DialogPortal>
        <DialogOverlay className={zIndexes[zIndex]} inert={suspended}>
          <DialogContent
            role={role}
            aria-modal="true"
            aria-busy={saving || undefined}
            {...(texto ? {} : { 'aria-describedby': undefined })}
            className={`${sizes[size]} ${panelClassName} ${tono ? `franja-estado ${claseTono[tono]}` : ''} ${permitirDesplegables ? 'relative overflow-visible' : 'overflow-hidden'}`}
            onOpenAutoFocus={evento => {
              if (!focusTitle) return
              evento.preventDefault()
              ;(evento.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-slot="dialog-titulo"]')?.focus()
            }}
            onCloseAutoFocus={devolverFoco}
            onEscapeKeyDown={evento => { if (saving) evento.preventDefault() }}
            onInteractOutside={evento => {
              // Cerrar una notificación no cierra el diálogo.
              const destino = evento.target as Element | null
              if (!closeOnBackdrop || saving || destino?.closest?.('[data-sonner-toaster]')) evento.preventDefault()
            }}
          >
            {hideHeader ? (
              <>
                <DialogTitle className="sr-only">{title}</DialogTitle>
                {texto ? <DialogDescription className="sr-only">{texto}</DialogDescription> : null}
              </>
            ) : (
              <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
                <div className="min-w-0">
                  <DialogTitle data-slot="dialog-titulo" tabIndex={-1} className="text-lg font-semibold leading-snug text-foreground">{title}</DialogTitle>
                  {subtitle ? <DialogDescription className="mt-0.5 break-words text-sm text-muted-foreground">{subtitle}</DialogDescription> : null}
                </div>
                {showClose && (
                  <Button variant="outline" size="icon" className="size-11 shrink-0 sm:size-9" onClick={onClose}
                    disabled={saving} aria-label="Cerrar" title="Cerrar">
                    <X aria-hidden="true" />
                  </Button>
                )}
              </header>
            )}
            <div className={bodyClassName}>{children}</div>
            {footer ? (
              <footer className={`flex flex-col-reverse gap-2 border-t border-border bg-surface-page px-4 py-3 sm:flex-row sm:justify-end sm:px-5 ${permitirDesplegables ? 'rounded-b-2xl' : ''}`}>
                {footer}
              </footer>
            ) : null}
          </DialogContent>
        </DialogOverlay>
      </DialogPortal>
    </Dialog>
  )
}
