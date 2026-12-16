import type { ComponentProps } from 'react'
import { Input } from '@/presentation/shadcn/ui/input'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { cn } from '@/presentation/shadcn/utils'

const controlBase =
  'w-full min-w-0 rounded-lg border border-input bg-card px-3 py-2 text-base text-foreground shadow-xs transition-[color,box-shadow] placeholder:text-muted-foreground focus:border-teal focus:outline-none focus:ring-[3px] focus:ring-teal/25 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground aria-invalid:border-destructive aria-invalid:ring-destructive/15 md:text-sm'

export const controlClassName = `${controlBase} min-h-11 sm:min-h-10`
export const controlAreaClassName = `${controlBase} min-h-24 resize-y`

export function TextInput({ className = '', ...props }: ComponentProps<'input'>) {
  return <Input {...props} className={cn(controlClassName, 'h-auto', className)} />
}

export function TextareaInput({ className = '', ...props }: ComponentProps<'textarea'>) {
  return <Textarea {...props} className={cn(controlAreaClassName, className)} />
}
