// shadcn/ui official registry, new-york-v4: https://ui.shadcn.com/r/styles/new-york-v4/input.json
import type * as React from "react"
import { cn } from "@/presentation/shadcn/utils"

function Input({ className, type, unstyled = false, ...props }: React.ComponentProps<"input"> & { unstyled?: boolean }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={unstyled ? className : cn(
        "h-9 w-full min-w-0 rounded-md border border-line-strong bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none selection:bg-navy selection:text-white file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-ink placeholder:text-slate disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-surface-input/30",
        "focus-visible:border-teal focus-visible:ring-[3px] focus-visible:ring-teal/50",
        "aria-invalid:border-danger aria-invalid:ring-danger/20 dark:aria-invalid:ring-danger/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
