import { useState, type ComponentType, type ReactNode, type Ref } from 'react'
import { AlertIcon, CheckIcon, ChevronRightIcon, InfoIcon } from './Icons'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/presentation/shadcn/ui/collapsible'

/** Encabezado de página: título, contexto breve y acciones. */
export function PageHeader({
  badge,
  eyebrow,
  title,
  titleRef,
  description,
  actions,
  size = 'default',
  icon: Icono,
}: {
  badge?: ReactNode
  eyebrow?: string
  title: string
  titleRef?: Ref<HTMLHeadingElement>
  description?: string
  actions?: ReactNode
  size?: 'default' | 'display'
  icon?: ComponentType<{ className?: string }>
}) {
  const titleSize = size === 'display'
    ? 'text-[44px] font-semibold leading-[1.04] tracking-[-0.045em] max-sm:text-[31px] max-sm:leading-[1.08]'
    : 'text-[28px] font-bold leading-9 tracking-[-0.02em] max-sm:text-[22px] max-sm:leading-7'

  return (
    <header className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
      {Icono ? <span aria-hidden="true" data-slot="page-icon"
        className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
        <Icono className="size-5" />
      </span> : null}
      <div className="min-w-0 space-y-1.5">
        {badge ? <div className="flex flex-wrap items-center gap-2">{badge}</div> : null}
        {eyebrow ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-teal-deep">{eyebrow}</p>
        ) : null}
        <h1 ref={titleRef} tabIndex={titleRef ? -1 : undefined}
          className={`${titleSize} text-navy [overflow-wrap:anywhere]`}>
          {title}
        </h1>
        {description ? (
          <p className="max-w-3xl text-sm leading-5 text-slate">{description}</p>
        ) : null}
      </div>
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
    <div className="flex flex-wrap items-start justify-between gap-2 px-5 py-4">
      <div className="flex min-w-0 items-start gap-2.5">
        <span aria-hidden="true" className="mt-1 h-4 w-1 shrink-0 rounded-full bg-teal/70" />
        <div className="min-w-0">
          <h2 className="text-base font-semibold leading-tight text-navy">{title}</h2>
          {description ? (
            <p className="mt-1 text-sm leading-snug text-slate">{description}</p>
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

  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild><section className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex items-center gap-2 px-4 py-3 sm:px-5">
        <CollapsibleTrigger
          className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-sky"
        >
          <ChevronRightIcon
            className={`h-4 w-4 shrink-0 text-slate transition-transform ${open ? 'rotate-90' : ''}`}
          />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-navy">{title}</span>
            {description && open ? (
              <span className="mt-0.5 block text-xs leading-snug text-slate">{description}</span>
            ) : null}
            {summary && !open ? (
              <span className="mt-0.5 block truncate text-xs text-slate">{summary}</span>
            ) : null}
          </span>
        </CollapsibleTrigger>
        {action ? <div className="flex shrink-0 items-center gap-1.5">{action}</div> : null}
      </div>
      <CollapsibleContent className="border-t border-line px-4 py-4 sm:px-5">
        {children}
      </CollapsibleContent>
    </section></Collapsible>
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
    <dl className={`grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4 ${className}`}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0 bg-white px-4 py-3.5">
          <dt className="text-xs font-medium uppercase tracking-[0.06em] text-slate">{item.label}</dt>
          <dd className={`mt-1 truncate text-xl font-semibold tabular-nums ${kpiTones[item.tone ?? 'navy']}`}>
            {item.value}
          </dd>
          {item.hint ? <p className="mt-0.5 truncate text-xs text-slate">{item.hint}</p> : null}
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
  role,
  className = '',
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger'
  children: ReactNode
  action?: ReactNode
  role?: 'status' | 'alert'
  className?: string
}) {
  const tones = {
    info: 'border-sky-line bg-sky-soft text-sky-deep',
    success: 'border-success-line bg-success-soft text-success',
    warning: 'border-warn-line bg-warn-soft text-warn-deep',
    danger: 'border-danger-line bg-danger-soft text-danger',
  }
  const Icon = tone === 'info' ? InfoIcon : tone === 'success' ? CheckIcon : AlertIcon

  return (
    <div className={`flex flex-wrap items-start gap-2 rounded-lg border px-3 py-2 text-sm leading-relaxed ${tones[tone]} ${className}`}>
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div role={role} className="min-w-0 flex-1 wrap-anywhere">{children}</div>
      {action}
    </div>
  )
}

/** Nota informativa/éxito/advertencia/error de una línea. */
