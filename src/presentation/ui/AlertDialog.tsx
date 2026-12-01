import { useEffect, type ReactNode } from 'react'
import { Button } from './Button'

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
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-navy/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="alert-title"
        aria-describedby="alert-message"
        className="w-full max-w-[440px] rounded-2xl border border-line bg-white p-6 text-center shadow-2xl sm:p-8"
        onMouseDown={(event) => event.stopPropagation()}
      >
        {illustration ? <div className="mx-auto flex justify-center">{illustration}</div> : null}

        <h2 id="alert-title" className="mt-4 font-display text-[17px] font-semibold text-navy">
          {title}
        </h2>
        <p id="alert-message" className="mt-2 text-[12.5px] leading-relaxed text-slate">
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
  )
}
