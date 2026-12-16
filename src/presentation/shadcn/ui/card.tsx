// shadcn/ui official registry, new-york-v4: https://ui.shadcn.com/r/styles/new-york-v4/card.json
import type * as React from "react"
import { cn } from "@/presentation/shadcn/utils"

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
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
