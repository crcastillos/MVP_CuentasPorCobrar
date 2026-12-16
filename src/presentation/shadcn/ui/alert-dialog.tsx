// shadcn/ui new-york-v4: alert-dialog.
import type * as React from "react"
import { Action, Cancel, Content, Description, Overlay, Portal, Root, Title } from "@radix-ui/react-alert-dialog"
import { cn } from "@/presentation/shadcn/utils"

function AlertDialog(props: React.ComponentProps<typeof Root>) {
  return <Root data-slot="alert-dialog" {...props} />
}

function AlertDialogContent({ className, overlayClassName, ...props }: React.ComponentProps<typeof Content> & { overlayClassName?: string }) {
  return (
    <Portal>
      <Overlay data-slot="alert-dialog-overlay" className={cn("fixed inset-0 z-[90] bg-navy/55", overlayClassName)} />
      <Content
        data-slot="alert-dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-[90] grid max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-2xl border border-border bg-card p-5 text-foreground shadow-xl outline-hidden sm:p-6",
          className
        )}
        {...props}
      />
    </Portal>
  )
}

function AlertDialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-dialog-header" className={cn("flex items-start gap-3", className)} {...props} />
}

function AlertDialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="alert-dialog-footer" className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)} {...props} />
}

function AlertDialogTitle({ className, ...props }: React.ComponentProps<typeof Title>) {
  return <Title data-slot="alert-dialog-title" className={cn("text-lg font-semibold leading-snug", className)} {...props} />
}

function AlertDialogDescription({ className, ...props }: React.ComponentProps<typeof Description>) {
  return <Description data-slot="alert-dialog-description" className={cn("mt-1 text-sm leading-relaxed text-muted-foreground wrap-anywhere", className)} {...props} />
}

export {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogFooter, AlertDialogTitle, AlertDialogDescription,
  Action as AlertDialogAction, Cancel as AlertDialogCancel,
}
