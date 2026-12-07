import type { ReactNode } from 'react'

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <section
      className={`rounded-2xl border border-line bg-white shadow-[0_18px_45px_-32px_rgba(15,47,99,0.45)] ${className}`}
    >
      {children}
    </section>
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
    <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-2.5 sm:px-5">
      <div className="min-w-0">
        <h2 className="font-display text-[14px] font-semibold leading-tight tracking-[-0.01em] text-navy">{title}</h2>
        {description ? <p className="mt-0.5 text-xs leading-snug text-slate">{description}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-1.5">{action}</div> : null}
    </header>
  )
}

type Tone = 'navy' | 'sky' | 'teal' | 'neutral' | 'danger' | 'warn'

const tones: Record<Tone, string> = {
  navy: 'bg-navy/8 text-navy border-navy/10',
  sky: 'bg-sky-soft text-sky-deep border-sky-line',
  teal: 'bg-teal-soft text-teal-deep border-teal-line',
  neutral: 'bg-surface-muted text-slate border-line',
  danger: 'bg-danger-soft text-danger border-danger-line',
  warn: 'bg-warn-soft text-warn border-warn-line',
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
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-5 ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}
