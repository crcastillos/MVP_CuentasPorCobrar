// shadcn/ui new-york-v4: checkbox.
import type * as React from "react"
import { Indicator, Root } from "@radix-ui/react-checkbox"
import { Check } from "lucide-react"
import { cn } from "@/presentation/shadcn/utils"

function Checkbox({ className, ...props }: React.ComponentProps<typeof Root>) {
  return (
    <Root
      data-slot="checkbox"
      className={cn(
        "peer relative grid size-5 shrink-0 cursor-pointer place-items-center rounded-[5px] border border-input bg-card shadow-xs outline-none after:absolute after:-inset-3 focus-visible:border-teal focus-visible:ring-[3px] focus-visible:ring-teal/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground",
        className
      )}
      {...props}
    >
      <Indicator data-slot="checkbox-indicator" className="grid place-items-center">
        <Check aria-hidden="true" className="size-3.5" />
      </Indicator>
    </Root>
  )
}

export { Checkbox }
