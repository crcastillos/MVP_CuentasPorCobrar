import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'

/**
 * Monta los diálogos fuera de `#root` para poder dejar el contenido de la
 * aplicación inerte mientras el diálogo está abierto.
 */
export function DialogPortal({ children }: { children: ReactNode }) {
  if (typeof document === 'undefined') return null
  return createPortal(children, document.body)
}
