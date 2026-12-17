import type { ReactNode } from 'react'
import { DialogShell } from '../ui/DialogShell'

export function DialogoVistaPrevia({ version, subtitulo, origen, cerrar, children }: {
  version: number; subtitulo?: string; origen?: HTMLButtonElement; cerrar: () => void; children: ReactNode
}) {
  return <DialogShell open={Boolean(origen)} title="Vista previa del presupuesto"
    subtitle={subtitulo ?? `Versión ${version}`} size="xl" zIndex={60} returnFocusTo={origen}
    bodyClassName="min-h-0 flex-1 overflow-auto overscroll-contain" onClose={cerrar}>
    {children}
  </DialogShell>
}
