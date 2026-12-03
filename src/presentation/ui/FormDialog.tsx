import { useEffect, useId, useRef, type ReactNode } from 'react'
import { CloseIcon } from './Icons'

const sizes = {
  sm: 'max-w-[480px]',
  md: 'max-w-[640px]',
  lg: 'max-w-[760px]',
  xl: 'max-w-[1200px]',
}

const focusableSelector = [
  'button:not(:disabled)',
  '[href]',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

let modalCount = 0
let originalBodyOverflow = ''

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
  onClose,
  footer,
  children,
}: {
  open: boolean
  title: string
  subtitle?: string
  size?: keyof typeof sizes
  saving?: boolean
  suspended?: boolean
  onClose: () => void
  footer?: ReactNode
  children: ReactNode
}) {
  const id = useId()
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  const savingRef = useRef(saving)

  useEffect(() => {
    onCloseRef.current = onClose
    savingRef.current = saving
  }, [onClose, saving])

  useEffect(() => {
    if (!open) return

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const getFocusable = () =>
      Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? []).filter(
        (element) => element.offsetParent !== null && element.tabIndex >= 0 && element.getAttribute('aria-hidden') !== 'true',
      )

    const frame = window.requestAnimationFrame(() => {
      const first = getFocusable()[0]
      if (first) first.focus()
      else dialogRef.current?.focus()
    })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || dialogRef.current?.closest('[inert]')) return
      if (event.key === 'Escape') {
        if (!savingRef.current) {
          event.stopPropagation()
          onCloseRef.current()
        }
        return
      }

      if (event.key !== 'Tab') return

      const items = getFocusable()
      if (!items.length) return

      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    if (modalCount === 0) {
      originalBodyOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    modalCount += 1

    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKeyDown)
      modalCount -= 1
      if (modalCount === 0) document.body.style.overflow = originalBodyOverflow
      previousFocusRef.current?.focus()
    }
  }, [open])

  if (!open) return null

  return (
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
        className={`flex max-h-[94vh] w-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl ${sizes[size]}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="font-display text-[16px] font-semibold text-navy">
              {title}
            </h2>
            {subtitle ? (
              <p id={`${id}-subtitle`} className="mt-0.5 break-words text-[11.5px] text-slate">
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
          <footer className="flex flex-col-reverse gap-2 border-t border-line bg-[#fbfdff] px-4 py-3 sm:flex-row sm:justify-end sm:px-5">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  )
}
