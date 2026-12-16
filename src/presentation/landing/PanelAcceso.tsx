import type { RefObject } from 'react'
import { Sheet, SheetContent } from '@/presentation/shadcn/ui/sheet'
import { LoginForm } from '../auth/LoginScreen'

/** Acceso sin salir de la portada: panel lateral en escritorio e inferior en el teléfono. */
export function PanelAcceso({ abierto, onCambio, origen }: {
  abierto: boolean
  onCambio: (abierto: boolean) => void
  /** Botón que abrió el panel; recupera el foco al cerrarlo. */
  origen: RefObject<HTMLElement | null>
}) {
  return (
    <Sheet open={abierto} onOpenChange={onCambio}>
      <SheetContent side="right"
        className="landing-acceso w-full gap-0 overflow-y-auto bg-card px-6 pt-16 pb-8 sm:w-[30rem] sm:px-10 max-sm:top-auto max-sm:bottom-0 max-sm:h-auto max-sm:max-h-[92dvh] max-sm:rounded-t-3xl max-sm:border-l-0 max-sm:px-5 max-sm:pt-14"
        onOpenAutoFocus={evento => {
          evento.preventDefault()
          document.getElementById('login-email')?.focus()
        }}
        onCloseAutoFocus={evento => {
          evento.preventDefault()
          origen.current?.focus()
        }}>
        <div className="login-panel login-form">
          <LoginForm enPanel />
        </div>
      </SheetContent>
    </Sheet>
  )
}
