// shadcn/ui new-york-v4: dialog. El contenido va dentro del overlay (diálogos altos con scroll interno).
import type * as React from "react"
import { Close, Content, Description, Overlay, Portal, Root, Title } from "@radix-ui/react-dialog"
import { cn } from "@/presentation/shadcn/utils"

const Dialog = Root
const DialogPortal = Portal
const DialogTitle = Title
const DialogDescription = Description
const DialogClose = Close

function DialogOverlay({ className, ...props }: React.ComponentProps<typeof Overlay>) {
  return <Overlay data-slot="dialog-overlay" className={cn("fixed inset-0 flex items-center justify-center bg-navy/45 p-3 backdrop-blur-sm sm:p-6", className)} {...props} />
}

function DialogContent({ className, ...props }: React.ComponentProps<typeof Content>) {
  return <Content data-slot="dialog-content" className={cn("flex max-h-[94dvh] w-full flex-col rounded-2xl border border-border bg-card shadow-[0_24px_60px_-32px_rgba(15,23,42,0.45)] outline-none", className)} {...props} />
}

export { Dialog, DialogPortal, DialogOverlay, DialogContent, DialogTitle, DialogDescription, DialogClose }
