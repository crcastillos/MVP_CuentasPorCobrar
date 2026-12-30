import { useId, type ComponentType, type ReactNode, type SVGProps } from 'react'
import { Button } from '@/presentation/shadcn/ui/button'
import { Card } from '@/presentation/shadcn/ui/card'
import { ChevronRightIcon } from './Icons'

export type ActionCardTone = 'navy' | 'sky' | 'teal' | 'neutral' | 'success' | 'warn' | 'danger'

const iconTones: Record<ActionCardTone, string> = {
  navy: 'border border-navy/10 bg-navy/8 text-navy',
  sky: 'border border-sky-line bg-sky-soft text-sky-deep',
  teal: 'border border-teal-line bg-teal-soft text-teal-deep',
  neutral: 'border border-line bg-surface-muted text-slate',
  success: 'border border-success-line bg-success-soft text-success',
  warn: 'border border-warn-line bg-warn-soft text-warn-deep',
  danger: 'border border-danger-line bg-danger-soft text-danger',
}

const ctaTones: Record<ActionCardTone, string> = {
  navy: 'text-navy',
  sky: 'text-link',
  teal: 'text-teal-deep',
  neutral: 'text-slate',
  success: 'text-success',
  warn: 'text-warn-deep',
  danger: 'text-danger',
}

export function ActionCard({
  title,
  description,
  Icon,
  onClick,
  disabled = false,
  ctaLabel,
  badge,
  variant = 'horizontal',
  tone = 'neutral',
  appearance = 'default',
  alignStart = false,
  className = '',
}: {
  title: string
  description?: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  onClick?: () => void
  disabled?: boolean
  /** Texto visible de la acción. Sin él, solo se muestra el chevron y el nombre accesible es «Abrir {título}». */
  ctaLabel?: string
  /** Insignia de estado junto al título (por ejemplo, «Próximamente»). */
  badge?: ReactNode
  variant?: 'horizontal' | 'vertical'
  tone?: ActionCardTone
  appearance?: 'default' | 'shadcn'
  /** Alinea ícono y texto arriba: en una fila de tarjetas, los títulos quedan a la misma altura. */
  alignStart?: boolean
  className?: string
}) {
  const titleId = useId()
  const descriptionId = useId()
  const accionId = useId()
  const base = 'flex h-full rounded-2xl border border-line bg-white p-5 text-left shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]'
  const layout = variant === 'vertical' ? 'flex-col items-start gap-3' : `${alignStart ? 'items-start' : 'items-center'} justify-between gap-4`
  const textBlock = <>
    <span className={`min-w-0 flex-1 ${variant === 'vertical' ? 'flex flex-col' : ''}`}>
      {onClick && !disabled && !ctaLabel ? <span id={accionId} className="sr-only">Abrir </span> : null}
      <span id={titleId} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-semibold leading-tight text-navy">{title}{badge}</span>
      {description ? (
        <span id={descriptionId} className="mt-1.5 block text-sm leading-relaxed text-slate">{description}</span>
      ) : null}
      {onClick && !disabled ? (
        <span className={`inline-flex items-center gap-1 text-sm font-medium ${variant === 'vertical' ? 'mt-auto pt-3' : 'mt-3'} ${ctaTones[tone]} group-hover:underline`}>
          {ctaLabel}
          <ChevronRightIcon aria-hidden="true" className="h-3.5 w-3.5" />
        </span>
      ) : null}
    </span>
  </>
  const icon = <span aria-hidden="true"
    className={`grid shrink-0 place-items-center rounded-xl ${variant === 'vertical' ? 'h-10 w-10' : 'h-12 w-12'} ${iconTones[tone]}`}>
    <Icon className={variant === 'vertical' ? 'h-5 w-5' : 'h-6 w-6'} />
  </span>
  const body = variant === 'vertical' ? <>{icon}{textBlock}</> : <>{textBlock}{icon}</>
  const common = {
    'aria-labelledby': titleId,
    'aria-describedby': description ? descriptionId : undefined,
  }
  // Sin texto de acción visible, el control se nombra «Abrir {título}» y no repite «Entrar» en cada tarjeta.
  const conNombreDeAccion = onClick && !disabled && !ctaLabel
  const comunBoton = conNombreDeAccion
    ? { 'aria-labelledby': `${accionId} ${titleId}`, 'aria-describedby': common['aria-describedby'] }
    : common

  if (!onClick || disabled) {
    return <article {...common} className={`${base} ${layout} ${className}`}>{body}</article>
  }

  if (appearance === 'shadcn') {
    return (
      <Card className="h-full gap-0 rounded-2xl py-0 shadow-xs hover:border-navy/25">
        <Button unstyled onClick={onClick} {...comunBoton}
          className={`group flex h-full rounded-[inherit] p-5 text-left transition-colors hover:bg-surface-soft/60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-teal motion-reduce:transition-none ${layout} ${className}`}>
          {body}
        </Button>
      </Card>
    )
  }

  return <Button unstyled type="button" {...comunBoton} onClick={onClick} aria-disabled={disabled || undefined}
    className={`group ${base} ${layout} ${className} transition-[border-color,background-color,box-shadow] hover:border-navy/40 hover:bg-surface-soft hover:shadow-[0_18px_32px_-24px_rgba(15,23,42,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy`}>
    {body}
  </Button>
}
