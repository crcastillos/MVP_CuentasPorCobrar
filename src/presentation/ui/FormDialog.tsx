import type { ReactNode, RefObject } from 'react'
import { DialogShell, type DialogSize } from './DialogShell'

/**
 * Diálogo de formulario accesible: foco inicial, trampa de foco, Escape,
 * cierre por fondo (salvo mientras guarda) y restauración del foco.
 */
export function FormDialog({
  open,
  title,
  subtitle,
  size = 'md',
  saving = false,
  suspended = false,
  permitirDesplegables = false,
  onClose,
  returnFocusTo = null,
  focusTitle = false,
  footer,
  children,
}: {
  open: boolean
  title: string
  subtitle?: string
  size?: DialogSize
  saving?: boolean
  suspended?: boolean
  permitirDesplegables?: boolean
  onClose: () => void
  returnFocusTo?: RefObject<HTMLElement | null> | HTMLElement | null
  focusTitle?: boolean
  footer?: ReactNode
  children: ReactNode
}) {
  return (
    <DialogShell
      open={open}
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      saving={saving}
      suspended={suspended}
      size={size}
      zIndex={60}
      permitirDesplegables={permitirDesplegables}
      returnFocusTo={returnFocusTo}
      focusTitle={focusTitle}
      footer={footer}
    >
      {children}
    </DialogShell>
  )
}
