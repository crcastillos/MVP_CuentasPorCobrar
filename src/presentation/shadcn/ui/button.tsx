// shadcn/ui official registry, new-york-v4: https://ui.shadcn.com/r/styles/new-york-v4/button.json
import type * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/presentation/shadcn/utils"
import { Slot } from "@radix-ui/react-slot"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:border-teal focus-visible:ring-[3px] focus-visible:ring-teal/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-danger/20 dark:aria-invalid:ring-danger/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover",
        destructive:
          "bg-danger text-white hover:bg-danger/90 focus-visible:ring-danger/20 dark:bg-danger/60 dark:focus-visible:ring-danger/40",
        outline:
          "border border-input bg-white text-navy shadow-xs hover:bg-surface-soft hover:text-navy dark:bg-surface-input/30 dark:hover:bg-surface-input/50",
        success: "bg-success text-success-foreground hover:bg-success/90",
        info: "border border-sky-line bg-info-soft text-sky-deep hover:bg-sky-soft",
        warning: "border border-warn-line bg-warning-soft text-warning hover:bg-warn-soft-strong",
        destructiveSoft:
          "border border-danger-line bg-destructive-soft text-destructive hover:bg-danger-soft",
        secondary:
          "bg-surface-muted text-navy hover:bg-surface-muted/80",
        ghost:
          "hover:bg-surface-soft hover:text-navy dark:hover:bg-surface-soft/50",
        link: "text-navy underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  unstyled = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    unstyled?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      type={asChild ? undefined : "button"}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={unstyled ? className : cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button }
