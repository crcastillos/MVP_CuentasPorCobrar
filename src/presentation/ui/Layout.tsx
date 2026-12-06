import { useId, useState, type ReactNode } from 'react'
import { AlertIcon, CheckIcon, ChevronRightIcon, InfoIcon } from './Icons'

/** Encabezado de página: título, contexto breve y acciones. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-link">{eyebrow}</p>
        ) : null}
        <h1 className="font-display text-[21px] font-semibold leading-tight tracking-[-0.02em] text-navy sm:text-[23px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-3xl text-[11.5px] leading-relaxed text-slate">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

/** Encabezado compacto de sección con acento visual. */
export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 sm:px-5">
      <div className="flex min-w-0 items-start gap-2.5">
        <span aria-hidden="true" className="mt-1 h-4 w-1 shrink-0 rounded-full bg-sky/70" />
        <div className="min-w-0">
          <h2 className="font-display text-[14.5px] font-semibold leading-tight text-navy">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-[11px] leading-snug text-slate">{description}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-1.5">{action}</div> : null}
    </div>
  )
}

/** Sección plegable accesible, para información secundaria. */
export function CollapsibleSection({
  title,
  summary,
  description,
  action,
  defaultOpen = false,
  children,
}: {
  title: string
  summary?: string
  description?: string
  action?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const contentId = useId()

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white">
      <div className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={contentId}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-sky"
        >
          <ChevronRightIcon
            className={`h-4 w-4 shrink-0 text-slate transition-transform ${open ? 'rotate-90' : ''}`}
          />
          <span className="min-w-0">
            <span className="block text-[12.5px] font-semibold text-navy">{title}</span>
            {description && open ? (
              <span className="mt-0.5 block text-[11px] leading-snug text-slate">{description}</span>
            ) : null}
            {summary && !open ? (
              <span className="mt-0.5 block truncate text-[11px] text-slate">{summary}</span>
            ) : null}
          </span>
        </button>
        {action ? <div className="flex shrink-0 items-center gap-1.5">{action}</div> : null}
      </div>
      {open ? (
        <div id={contentId} className="border-t border-line px-3 py-3 sm:px-4">
          {children}
        </div>
      ) : null}
    </section>
  )
}

export type KpiTone = 'navy' | 'sky' | 'teal' | 'warn' | 'danger'

const kpiTones: Record<KpiTone, string> = {
  navy: 'text-navy',
  sky: 'text-link',
  teal: 'text-teal',
  warn: 'text-warn',
  danger: 'text-danger',
}

/** Franja de indicadores clave. */
export function KpiStrip({
  items,
  className = '',
}: {
  items: Array<{ label: string; value: string; hint?: string; tone?: KpiTone }>
  className?: string
}) {
  return (
    <dl className={`grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4 ${className}`}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0 bg-white px-3 py-2.5">
          <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-slate">{item.label}</dt>
          <dd className={`mt-0.5 truncate font-display text-[18px] font-semibold tabular-nums ${kpiTones[item.tone ?? 'navy']}`}>
            {item.value}
          </dd>
          {item.hint ? <p className="mt-0.5 truncate text-[10.5px] text-slate">{item.hint}</p> : null}
        </div>
      ))}
    </dl>
  )
}

/** Nota informativa/éxito/advertencia/error de una línea. */
export function InfoNote({
  tone = 'info',
  children,
  action,
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger'
  children: ReactNode
  action?: ReactNode
}) {
  const tones = {
    info: 'border-sky/20 bg-sky-soft text-link',
    success: 'border-teal/20 bg-teal-soft text-[#0a7c6c]',
    warning: 'border-warn/20 bg-warn-soft text-warn',
    danger: 'border-danger/20 bg-danger-soft text-danger',
  }
  const Icon = tone === 'info' ? InfoIcon : tone === 'success' ? CheckIcon : AlertIcon

  return (
    <div className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-[11.5px] leading-relaxed ${tones[tone]}`}>
      <Icon className="h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  )
}

/** Barra de herramientas compacta para listados y reportes. */
export function Toolbar({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={`flex flex-wrap items-center justify-between gap-2 ${className}`}>{children}</div>
}
