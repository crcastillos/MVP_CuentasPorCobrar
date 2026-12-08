import { useId } from 'react'
import { SpinnerIcon } from './Icons'
import { DialogPortal } from './DialogPortal'
import { useDialogFocus } from './useDialogFocus'

export function LoadingDialog({
  open,
  title = 'Procesando archivos…',
  message,
}: {
  open: boolean
  title?: string
  message: string
}) {
  const id = useId()
  const dialogRef = useDialogFocus<HTMLDivElement>({ open, onClose: () => {}, saving: true })

  if (!open) return null

  return (
    <DialogPortal>
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center bg-navy/45 p-4 backdrop-blur-sm"
        role="presentation"
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-message`}
          tabIndex={-1}
          className="w-full max-w-[380px] rounded-2xl border border-line bg-white p-6 text-center shadow-2xl sm:p-8"
        >
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-soft text-link">
            <SpinnerIcon className="h-7 w-7" />
          </span>
          <h2 id={`${id}-title`} className="mt-4 font-display text-[17px] font-semibold text-navy">
            {title}
          </h2>
          <p id={`${id}-message`} className="mt-2 text-[12.5px] leading-relaxed text-slate">
            {message}
          </p>
        </div>
      </div>
    </DialogPortal>
  )
}
