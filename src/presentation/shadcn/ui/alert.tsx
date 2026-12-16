// shadcn/ui official registry, new-york-v4: https://ui.shadcn.com/r/styles/new-york-v4/alert.json
import type * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/presentation/shadcn/utils"

const alertVariants = cva(
  "relative grid w-full grid-cols-[0_1fr] items-start gap-y-0.5 rounded-lg border px-4 py-3 text-sm has-[>svg]:grid-cols-[calc(var(--spacing)*4)_1fr] has-[>svg]:gap-x-3 [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current",
  {
    variants: {
      variant: {
        default: "bg-white text-ink",
        destructive:
          "bg-white text-danger *:data-[slot=alert-description]:text-danger/90 [&>svg]:text-current",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Alert({
  className,
  variant,
  unstyled = false,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants> & { unstyled?: boolean }) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={unstyled ? className : cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
}

function AlertDescription({
  className,
  unstyled = false,
  ...props
}: React.ComponentProps<"div"> & { unstyled?: boolean }) {
  return (
    <div
      data-slot="alert-description"
      className={unstyled ? className : cn(
        "col-start-2 grid justify-items-start gap-1 text-sm text-slate [&_p]:leading-relaxed",
        className
      )}
      {...props}
    />
  )
}

export { Alert, AlertDescription }
