// shadcn/ui official registry, new-york-v4: https://ui.shadcn.com/r/styles/new-york-v4/card.json
import type * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cn } from "@/presentation/shadcn/utils"

function Card({ className, asChild = false, ...props }: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "div"
  return (
    <Comp
      data-slot="card"
      className={cn(
        "flex flex-col gap-6 rounded-xl border border-line bg-white py-6 text-ink shadow-sm",
        className
      )}
      {...props}
    />
  )
}

export { Card }
