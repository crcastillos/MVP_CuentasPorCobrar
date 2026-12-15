import { useId } from 'react'
import { Button } from './Button'
import { DialogShell } from './DialogShell'
import { UploadIcon } from './Icons'
import { useDialogFocus } from './useDialogFocus'

export function ConfirmActionDialog({
  open,
  title,
  message,
  confirmLabel = 'Continuar',
  cancelLabel = 'Cancelar',
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const id = useId()
  const dialogRef = useDialogFocus<HTMLDivElement>({ open, onClose: onCancel })

  return (
    <DialogShell
      open={open}
      dialogRef={dialogRef}
      role="alertdialog"
      titleId={`${id}-title`}
      describedBy={`${id}-message`}
      hideHeader
      onClose={onCancel}
      zIndex={70}
      size="xs"
      bodyClassName="p-6 text-center sm:p-8"
    >
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-teal-soft text-teal-deep">
        <UploadIcon className="h-7 w-7" />
      </span>
      <h2 id={`${id}-title`} className="mt-4 text-lg font-semibold text-navy">{title}</h2>
      <p id={`${id}-message`} className="mt-2 text-sm leading-relaxed text-slate">{message}</p>
      <div className="mt-5 flex items-center justify-center gap-2">
        <Button variant="secondary" onClick={onCancel}>{cancelLabel}</Button>
        <Button onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </DialogShell>
  )
}
