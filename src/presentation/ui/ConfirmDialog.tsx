import { useId } from 'react'
import { Button } from './Button'
import { DeleteIllustration } from './DeleteIllustration'
import { DialogShell } from './DialogShell'
import { useDialogFocus } from './useDialogFocus'

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Eliminar',
  cancelLabel = 'Cancelar',
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const id = useId()
  const dialogRef = useDialogFocus<HTMLDivElement>({ open, onClose: onCancel, saving: loading })

  return (
    <DialogShell
      open={open}
      dialogRef={dialogRef}
      role="alertdialog"
      titleId={`${id}-title`}
      describedBy={`${id}-message`}
      hideHeader
      onClose={onCancel}
      saving={loading}
      zIndex={70}
      size="md"
      bodyClassName="p-6 sm:p-8"
    >
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8">
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <h2 id={`${id}-title`} className="text-lg font-semibold leading-snug text-navy">{title}</h2>
          <p id={`${id}-message`} className="mt-2 text-sm leading-relaxed text-slate">{message}</p>
          <div className="mt-5 flex items-center justify-center gap-2 sm:justify-start">
            <Button variant="secondary" onClick={onCancel} disabled={loading}>{cancelLabel}</Button>
            <Button variant="dangerSolid" onClick={onConfirm} disabled={loading}>
              {loading ? 'Eliminando…' : confirmLabel}
            </Button>
          </div>
        </div>
        <div className="shrink-0">
          <DeleteIllustration className="h-[150px] w-[190px]" />
        </div>
      </div>
    </DialogShell>
  )
}
