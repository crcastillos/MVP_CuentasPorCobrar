import { useEffect } from 'react'
import { UploadIcon } from './Icons'
import { Button } from './Button'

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
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-navy/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-action-title"
        aria-describedby="confirm-action-message"
        className="w-full max-w-[420px] rounded-2xl border border-line bg-white p-6 text-center shadow-2xl sm:p-8"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-soft text-sky">
          <UploadIcon className="h-7 w-7" />
        </span>
        <h2 id="confirm-action-title" className="mt-4 font-display text-[17px] font-semibold text-navy">
          {title}
        </h2>
        <p id="confirm-action-message" className="mt-2 text-[12.5px] leading-relaxed text-slate">
          {message}
        </p>
        <div className="mt-5 flex items-center justify-center gap-2">
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  )
}
