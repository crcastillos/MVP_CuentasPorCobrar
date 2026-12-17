// shadcn/ui official registry, new-york-v4: https://ui.shadcn.com/r/styles/new-york-v4/input-otp.json
import type * as React from "react"
import { cn } from "@/presentation/shadcn/utils"
import { OTPInput } from "input-otp"

function InputOTP({
  className,
  containerClassName,
  ...props
}: React.ComponentProps<typeof OTPInput> & {
  containerClassName?: string
}) {
  return (
    <OTPInput
      data-slot="input-otp"
      containerClassName={cn(
        "flex items-center gap-2 has-disabled:opacity-50",
        containerClassName
      )}
      className={cn("disabled:cursor-not-allowed", className)}
      {...props}
    />
  )
}

export { InputOTP }
