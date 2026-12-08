import { useId, type ReactNode, type RefObject } from 'react'
import { CloseIcon } from './Icons'
import { DialogPortal } from './DialogPortal'
import { useDialogFocus } from './useDialogFocus'

const sizes = {
  sm: 'max-w-[480px]',
  md: 'max-w-[640px]',
  lg: 'max-w-[760px]',
  xl: 'max-w-[1200px]',
}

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
  size?: keyof typeof sizes
  saving?: boolean
  suspended?: boolean
  permitirDesplegables?: boolean
  onClose: () => void
  returnFocusTo?: RefObject<HTMLElement | null> | HTMLElement | null
  footer?: ReactNode
  children: ReactNode
}) {
  const id = useId()
  const dialogRef = useDialogFocus<HTMLDivElement>({ open, onClose, saving, returnFocusTo })

  if (!open) return null

  return (
    <DialogPortal>
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-navy/45 p-3 backdrop-blur-sm sm:p-6"
      role="presentation"
      inert={suspended}
      onMouseDown={() => {
        if (!saving) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={subtitle ? `${id}-subtitle` : undefined}
        aria-busy={saving}
        tabIndex={-1}
        className={`flex max-h-[94vh] w-full flex-col rounded-2xl border border-line bg-white shadow-2xl ${sizes[size]} ${permitirDesplegables
          ? 'relative overflow-visible [&_.select2-results__option]:min-h-10 [&_.select2-results__option]:[overflow-wrap:anywhere] [&_.select2-results__options]:[max-height:min(200px,32dvh)]'
          : 'overflow-hidden'}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="font-display text-[16px] font-semibold text-navy">
              {title}
            </h2>
            {subtitle ? (
              <p id={`${id}-subtitle`} className="mt-0.5 break-words text-xs text-slate">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-navy hover:bg-navy/5 disabled:cursor-not-allowed disabled:text-slate-soft"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar"
            title="Cerrar"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>

        {footer ? (
          <footer className={`flex flex-col-reverse gap-2 border-t border-line bg-surface-alt px-4 py-3 sm:flex-row sm:justify-end sm:px-5 ${permitirDesplegables ? 'rounded-b-2xl' : ''}`}>
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
    </DialogPortal>
  )
}
