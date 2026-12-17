import type { ReactNode } from 'react'
import { Button } from './Button'
import { DialogShell } from './DialogShell'

export function AlertDialog({
  open,
  title,
  message,
  buttonLabel = 'Cerrar',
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

  return (
    <DialogShell
      open={open}
      role="alertdialog"
      title={title}
      description={message}
      hideHeader
      onClose={onClose}
      zIndex={70}
      size="sm"
      bodyClassName="p-6 text-center sm:p-8"
    >
      {illustration ? <div className="mx-auto flex justify-center">{illustration}</div> : null}
      <h2 aria-hidden="true" className="mt-4 text-lg font-semibold text-navy">{title}</h2>
      <p aria-hidden="true" className="mt-2 text-sm leading-relaxed text-slate">{message}</p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {secondaryAction ? (
          <Button variant="secondary" onClick={secondaryAction.onClick}>{secondaryAction.label}</Button>
        ) : null}
        <Button onClick={onClose}>{buttonLabel}</Button>
      </div>
    </DialogShell>
  )
}
