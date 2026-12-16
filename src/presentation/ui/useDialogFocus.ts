import { useEffect, useRef, type RefObject } from 'react'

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
 * Foco de un diálogo modal: foco inicial, trampa de Tab, Escape, bloqueo del
 * scroll de fondo y restauración del foco al cerrar.
 */
export function useDialogFocus<T extends HTMLElement>({
  open,
  onClose,
  saving = false,
  returnFocusTo = null,
  focusTitle = false,
}: {
  open: boolean
  onClose: () => void
  saving?: boolean
  /** Elemento o referencia que abrió el diálogo; recibe el foco al cerrar. */
  returnFocusTo?: RefObject<HTMLElement | null> | HTMLElement | null
  focusTitle?: boolean
}) {
  const dialogRef = useRef<T | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  const savingRef = useRef(saving)

  useEffect(() => {
    onCloseRef.current = onClose
    savingRef.current = saving
  }, [onClose, saving])

  useEffect(() => {
    if (!open) return

    const destino = returnFocusTo && 'current' in returnFocusTo
      ? returnFocusTo.current
      : returnFocusTo
    previousFocusRef.current = destino
      ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)

    const getFocusable = () =>
      Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(focusableSelector) ?? []).filter(
        (element) => element.offsetParent !== null && element.tabIndex >= 0 && element.getAttribute('aria-hidden') !== 'true',
      )

    const frame = window.requestAnimationFrame(() => {
      const titleId = dialogRef.current?.getAttribute('aria-labelledby')
      const title = focusTitle && titleId ? document.getElementById(titleId) : null
      if (title) {
        title.tabIndex = -1
        title.focus()
        return
      }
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
      if (event.shiftKey && (document.activeElement === first || (focusTitle && document.activeElement?.id === dialogRef.current?.getAttribute('aria-labelledby')))) {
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
      document.getElementById('root')?.setAttribute('inert', '')
    }
    modalCount += 1

    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKeyDown)
      modalCount -= 1
      if (modalCount === 0) {
        document.body.style.overflow = originalBodyOverflow
        document.getElementById('root')?.removeAttribute('inert')
      }
      previousFocusRef.current?.focus()
    }
  }, [open, returnFocusTo, focusTitle])

  return dialogRef
}
