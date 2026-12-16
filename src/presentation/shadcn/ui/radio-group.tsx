// shadcn/ui new-york-v4: radio-group.
import type * as React from "react"
import { Indicator, Item, Root } from "@radix-ui/react-radio-group"
import { cn } from "@/presentation/shadcn/utils"

function RadioGroup({ className, ...props }: React.ComponentProps<typeof Root>) {
  return <Root data-slot="radio-group" className={cn("grid gap-2", className)} {...props} />
}

function RadioGroupItem({ className, ...props }: React.ComponentProps<typeof Item>) {
  return (
    <Item
      data-slot="radio-group-item"
      className={cn(
        "grid size-4.5 shrink-0 place-items-center rounded-full border border-input bg-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary",
        className
      )}
      {...props}
    >
      <Indicator data-slot="radio-group-indicator" className="size-2.5 rounded-full bg-primary" />
    </Item>
  )
}

export { RadioGroup, RadioGroupItem }
