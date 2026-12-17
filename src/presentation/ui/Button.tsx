import type { ButtonHTMLAttributes, ComponentType, ReactNode, SVGProps } from 'react'
import { Button as BotonBase } from '@/presentation/shadcn/ui/button'
import { cn } from '@/presentation/shadcn/utils'

type Variant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'dangerSolid'
  | 'selected'
  | 'success'
  | 'info'
  | 'warning'
type Size = 'sm' | 'md'

const variants = {
  primary: 'default', secondary: 'outline', ghost: 'ghost', danger: 'destructiveSoft', dangerSolid: 'destructive',
  selected: 'info', success: 'success', info: 'info', warning: 'warning',
} as const

const sizes: Record<Size, string> = {
  sm: 'h-auto min-h-9 gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold leading-tight',
  md: 'h-auto min-h-11 gap-2 rounded-lg px-4 py-2 text-sm font-semibold leading-tight sm:min-h-10',
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant; size?: Size; icon?: ComponentType<SVGProps<SVGSVGElement>>; children?: ReactNode
}) {
  return (
    <BotonBase
      variant={variants[variant]}
      className={cn('min-w-0 shrink whitespace-normal text-center', sizes[size], variant === 'selected' && 'bg-sky-soft', className)}
      {...props}
    >
      {Icon ? <Icon aria-hidden="true" className="size-4 shrink-0" /> : null}
      {children}
    </BotonBase>
  )
}

export function IconButton({
  label,
  tone = 'default',
  revealTone = false,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  tone?: 'default' | 'teal' | 'sky' | 'danger'
  revealTone?: boolean
  children: ReactNode
}) {
  const tones = {
    default: 'text-navy hover:bg-navy/5',
    teal: 'text-teal hover:bg-teal-soft',
    sky: 'text-link hover:bg-sky-soft',
    danger: 'text-danger hover:bg-danger-soft',
  }
  const interactiveTones = {
    default: 'enabled:hover:bg-navy/5 enabled:hover:text-navy enabled:focus-visible:bg-navy/5 enabled:focus-visible:text-navy',
    teal: 'enabled:hover:bg-teal-soft enabled:hover:text-teal enabled:focus-visible:bg-teal-soft enabled:focus-visible:text-teal',
    sky: 'enabled:hover:bg-sky-soft enabled:hover:text-link enabled:focus-visible:bg-sky-soft enabled:focus-visible:text-link',
    danger: 'enabled:hover:bg-danger-soft enabled:hover:text-danger enabled:focus-visible:bg-danger-soft enabled:focus-visible:text-danger',
  }

  return (
    <BotonBase
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      className={cn('size-11 rounded-lg sm:size-9', revealTone ? `text-slate ${interactiveTones[tone]}` : tones[tone], className)}
      {...props}
    >
      {children}
    </BotonBase>
  )
}
