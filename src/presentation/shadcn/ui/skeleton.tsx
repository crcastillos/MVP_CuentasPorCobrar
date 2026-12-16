// Basado en shadcn/ui new-york-v4: https://ui.shadcn.com/docs/components/skeleton
import * as React from "react"
import { cn } from "@/presentation/shadcn/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-[#9fb6e3] motion-reduce:animate-none", className)}
      {...props}
    />
  )
}

export { Skeleton }
