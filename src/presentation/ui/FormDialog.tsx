import type { ReactNode, RefObject } from 'react'
import { DialogShell, type DialogSize } from './DialogShell'
import { useDialogFocus } from './useDialogFocus'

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
  footer?: ReactNode
  children: ReactNode
}) {
  const dialogRef = useDialogFocus<HTMLDivElement>({ open, onClose, saving, returnFocusTo })
  return (
    <DialogShell
      open={open}
      dialogRef={dialogRef}
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      saving={saving}
      suspended={suspended}
      size={size}
      zIndex={60}
      permitirDesplegables={permitirDesplegables}
      footer={footer}
    >
      {children}
    </DialogShell>
  )
}
