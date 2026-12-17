import type { ReactNode, RefObject } from 'react'
import { DialogShell } from './DialogShell'

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  returnFocusTo,
  children,
}: {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  returnFocusTo?: RefObject<HTMLElement | null>
  children: ReactNode
}) {
  return (
    <DialogShell
      open={open}
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      returnFocusTo={returnFocusTo}
      size="xl"
      zIndex={50}
      bodyClassName="min-h-0 flex-1 overflow-auto"
    >
      {children}
    </DialogShell>
  )
}
