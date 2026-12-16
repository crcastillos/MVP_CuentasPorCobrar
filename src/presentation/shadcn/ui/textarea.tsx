// shadcn/ui new-york-v4: textarea.
import type * as React from "react"
import { cn } from "@/presentation/shadcn/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn("flex field-sizing-content min-h-16 w-full", className)} {...props} />
}

export { Textarea }
