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
    <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
      <div className="min-w-0">
        <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-navy">{title}</h2>
        {description ? <p className="mt-0.5 text-[12px] leading-relaxed text-slate">{description}</p> : null}
      </div>
      {action}
    </header>
  )
}

type Tone = 'navy' | 'sky' | 'teal' | 'neutral' | 'danger' | 'warn'

const tones: Record<Tone, string> = {
  navy: 'bg-navy/8 text-navy border-navy/10',
  sky: 'bg-sky-soft text-[#085d8e] border-[#cfe6f6]',
  teal: 'bg-teal-soft text-[#0a7c6c] border-[#c8ece2]',
  neutral: 'bg-[#f4f7fb] text-slate border-line',
  danger: 'bg-danger-soft text-danger border-[#fbd9d5]',
  warn: 'bg-warn-soft text-warn border-[#fbe4b8]',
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
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-5 ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}
