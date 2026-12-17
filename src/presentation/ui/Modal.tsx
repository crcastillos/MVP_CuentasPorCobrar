import type { ReactNode } from 'react'
import { DialogShell } from './DialogShell'

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <DialogShell
      open={open}
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      size="xl"
      zIndex={50}
      bodyClassName="min-h-0 flex-1 overflow-auto"
    >
      {children}
    </DialogShell>
  )
}
