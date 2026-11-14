import { useEffect } from 'react'
import { Button } from './Button'
import { DeleteIllustration } from './DeleteIllustration'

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
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) onCancel()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, loading, onCancel])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-navy/45 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={() => {
        if (!loading) onCancel()
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className="w-full max-w-[620px] rounded-2xl border border-line bg-[#f7f9fc] p-6 shadow-2xl sm:p-8"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8">
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <h2 id="confirm-title" className="font-display text-[18px] font-semibold leading-snug text-navy">
              {title}
            </h2>
            <p id="confirm-message" className="mt-2 text-[12.5px] leading-relaxed text-slate">
              {message}
            </p>

            <div className="mt-5 flex items-center justify-center gap-2 sm:justify-start">
              <Button variant="secondary" onClick={onCancel} disabled={loading}>
                {cancelLabel}
              </Button>
              <Button
                variant="dangerSolid"
                onClick={onConfirm}
                disabled={loading}
              >
                {loading ? 'Eliminando…' : confirmLabel}
              </Button>
            </div>
          </div>

          <div className="shrink-0">
            <DeleteIllustration className="h-[150px] w-[190px]" />
          </div>
        </div>
      </div>
    </div>
  )
}
