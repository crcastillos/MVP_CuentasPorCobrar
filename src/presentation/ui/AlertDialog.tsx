import { useId, type ReactNode } from 'react'
import { Button } from './Button'
import { DialogPortal } from './DialogPortal'
import { useDialogFocus } from './useDialogFocus'

export function AlertDialog({
  open,
  title,
  message,
  buttonLabel = 'Aceptar',
  secondaryAction,
  illustration,
  onClose,
}: {
  open: boolean
  title: string
  message: string
  buttonLabel?: string
  secondaryAction?: { label: string; onClick: () => void }
  illustration?: ReactNode
  onClose: () => void
}) {
  const id = useId()
  const dialogRef = useDialogFocus<HTMLDivElement>({ open, onClose })

  if (!open) return null

  return (
    <DialogPortal>
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-navy/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-message`}
        tabIndex={-1}
        className="w-full max-w-[440px] rounded-2xl border border-line bg-white p-6 text-center shadow-2xl sm:p-8"
        onMouseDown={(event) => event.stopPropagation()}
      >
        {illustration ? <div className="mx-auto flex justify-center">{illustration}</div> : null}

        <h2 id={`${id}-title`} className="mt-4 font-display text-[17px] font-semibold text-navy">
          {title}
        </h2>
        <p id={`${id}-message`} className="mt-2 text-[12.5px] leading-relaxed text-slate">
          {message}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {secondaryAction ? (
            <Button variant="secondary" onClick={secondaryAction.onClick}>
              {secondaryAction.label}
            </Button>
          ) : null}
          <Button onClick={onClose}>{buttonLabel}</Button>
        </div>
      </div>
    </div>
    </DialogPortal>
  )
}
