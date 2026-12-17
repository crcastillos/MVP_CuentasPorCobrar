import type { ReactNode } from 'react'
import { Card as TarjetaBase } from '@/presentation/shadcn/ui/card'
import { Badge as InsigniaBase } from '@/presentation/shadcn/ui/badge'
import { cn } from '@/presentation/shadcn/utils'

export function Card({ className = '', ariaLabelledby, children, ...resto }: {
  className?: string; ariaLabelledby?: string; children: ReactNode
}) {
  return (
    <TarjetaBase asChild className={cn('block gap-0 rounded-2xl border-border py-0 text-foreground shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]', className)}>
      <section {...resto} aria-labelledby={ariaLabelledby}>{children}</section>
    </TarjetaBase>
  )
}

export function CardHeader({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-base font-semibold leading-tight text-navy">{title}</h2>
        {description ? <p className="mt-1 text-sm leading-snug text-slate">{description}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-1.5">{action}</div> : null}
    </header>
  )
}

type Tone = 'navy' | 'sky' | 'teal' | 'neutral' | 'success' | 'danger' | 'warn'

const tones: Record<Tone, string> = {
  navy: 'bg-navy/8 text-navy border-navy/10',
  sky: 'bg-sky-soft text-sky-deep border-sky-line',
  teal: 'bg-teal-soft text-teal-deep border-teal-line',
  neutral: 'bg-surface-muted text-navy-soft border-line',
  success: 'bg-success-soft text-success border-success-line',
  danger: 'bg-danger-soft text-danger border-danger-line',
  warn: 'bg-warn-soft text-warn-deep border-warn-line',
}

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: Tone
  className?: string
  children: ReactNode
}) {
  return (
    <InsigniaBase variant="outline" className={cn('gap-1.5 overflow-visible whitespace-normal rounded-lg px-2.5 py-1 leading-4', tones[tone], className)}>
      {children}
    </InsigniaBase>
  )
}
