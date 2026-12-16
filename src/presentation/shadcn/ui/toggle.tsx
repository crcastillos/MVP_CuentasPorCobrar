// shadcn/ui new-york-v4: toggle.
import type * as React from "react"
import { Root } from "@radix-ui/react-toggle"
import { cn } from "@/presentation/shadcn/utils"

function Toggle({ className, ...props }: React.ComponentProps<typeof Root>) {
  return (
    <Root
      data-slot="toggle"
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=on]:border-primary data-[state=on]:bg-info-soft data-[state=on]:text-primary sm:min-h-9",
        className
      )}
      {...props}
    />
  )
}

export { Toggle }
