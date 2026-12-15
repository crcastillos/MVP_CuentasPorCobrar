import { useId, type ReactNode, type RefObject } from 'react'
import { CloseIcon } from './Icons'
import { DialogPortal } from './DialogPortal'

const sizes = {
  xs: 'max-w-[420px]',
  sm: 'max-w-[480px]',
  md: 'max-w-[640px]',
  lg: 'max-w-[760px]',
  xl: 'max-w-[1200px]',
}
export type DialogSize = keyof typeof sizes

const zIndexes = {
  50: 'z-50',
  60: 'z-[60]',
  70: 'z-[70]',
}

export function DialogShell({
  open,
  dialogRef,
  role = 'dialog',
  title,
  subtitle,
  titleId,
  describedBy,
  hideHeader = false,
  showClose = true,
  onClose,
  closeOnBackdrop = true,
  saving = false,
  suspended = false,
  size = 'md',
  zIndex = 60,
  permitirDesplegables = false,
  footer,
  bodyClassName = 'min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5',
  panelClassName = '',
  children,
}: {
  open: boolean
  dialogRef: RefObject<HTMLDivElement | null>
  role?: 'dialog' | 'alertdialog'
  title?: string
  subtitle?: string
  titleId?: string
  describedBy?: string
  hideHeader?: boolean
  showClose?: boolean
  onClose: () => void
  closeOnBackdrop?: boolean
  saving?: boolean
  suspended?: boolean
  size?: keyof typeof sizes
  zIndex?: keyof typeof zIndexes
  permitirDesplegables?: boolean
  footer?: ReactNode
  bodyClassName?: string
  panelClassName?: string
  children: ReactNode
}) {
  const id = useId()
  const headingId = titleId ?? `${id}-title`
  const subtitleId = subtitle ? `${id}-subtitle` : undefined
  if (!open) return null

  return (
    <DialogPortal>
      <div
        className={`fixed inset-0 ${zIndexes[zIndex]} flex items-center justify-center bg-navy/45 p-3 backdrop-blur-sm sm:p-6`}
        role="presentation"
        inert={suspended}
        onMouseDown={() => {
          if (closeOnBackdrop && !saving) onClose()
        }}
      >
        <div
          ref={dialogRef}
          role={role}
          aria-modal="true"
          aria-labelledby={headingId}
          aria-describedby={describedBy ?? subtitleId}
          aria-busy={saving || undefined}
          tabIndex={-1}
          className={`flex max-h-[94vh] w-full flex-col rounded-2xl border border-line bg-white shadow-[0_24px_60px_-32px_rgba(15,23,42,0.45)] ${sizes[size]} ${panelClassName} ${
            permitirDesplegables
              ? 'relative overflow-visible [&_.select2-results__option]:min-h-10 [&_.select2-results__option]:[overflow-wrap:anywhere] [&_.select2-results__options]:[max-height:min(200px,32dvh)]'
              : 'overflow-hidden'
          }`}
          onMouseDown={event => event.stopPropagation()}
        >
          {!hideHeader && (
            <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
              <div className="min-w-0">
                <h2 id={headingId} className="text-base font-semibold text-navy">{title}</h2>
                {subtitle ? (
                  <p id={subtitleId} className="mt-0.5 break-words text-sm text-slate">{subtitle}</p>
                ) : null}
              </div>
              {showClose && (
                <button
                  type="button"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line-strong text-slate transition-colors hover:bg-surface-soft hover:text-navy disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={onClose}
                  disabled={saving}
                  aria-label="Cerrar"
                  title="Cerrar"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              )}
            </header>
          )}
          <div className={bodyClassName}>{children}</div>
          {footer ? (
            <footer className={`flex flex-col-reverse gap-2 border-t border-line bg-surface-page px-4 py-3 sm:flex-row sm:justify-end sm:px-5 ${permitirDesplegables ? 'rounded-b-2xl' : ''}`}>
              {footer}
            </footer>
          ) : null}
        </div>
      </div>
    </DialogPortal>
  )
}
