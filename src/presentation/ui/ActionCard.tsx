import { useId, type ComponentType, type SVGProps } from 'react'
import { ChevronRightIcon } from './Icons'

type Tone = 'navy' | 'sky' | 'teal' | 'neutral'

const iconTones: Record<Tone, string> = {
  navy: 'bg-navy/5 text-navy',
  sky: 'bg-sky-soft text-sky-deep',
  teal: 'bg-teal-soft text-teal-deep',
  neutral: 'bg-surface-muted text-slate',
}

const ctaTones: Record<Tone, string> = {
  navy: 'text-navy',
  sky: 'text-link',
  teal: 'text-teal-deep',
  neutral: 'text-slate',
}

export function ActionCard({
  title,
  description,
  Icon,
  onClick,
  disabled = false,
  ctaLabel = 'Entrar',
  variant = 'horizontal',
  tone = 'neutral',
  className = '',
}: {
  title: string
  description?: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  onClick?: () => void
  disabled?: boolean
  ctaLabel?: string
  variant?: 'horizontal' | 'vertical'
  tone?: Tone
  className?: string
}) {
  const titleId = useId()
  const descriptionId = useId()
  const base = 'flex h-full rounded-2xl border border-line bg-white p-5 text-left shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]'
  const layout = variant === 'vertical' ? 'flex-col items-start gap-3' : 'items-center justify-between gap-4'
  const textBlock = <>
    <span className={`min-w-0 flex-1 ${variant === 'vertical' ? 'flex flex-col' : ''}`}>
      <span id={titleId} className="block text-base font-semibold leading-tight text-navy">{title}</span>
      {description ? (
        <span id={descriptionId} className="mt-1.5 block text-sm leading-relaxed text-slate">{description}</span>
      ) : null}
      {onClick && !disabled ? (
        <span className={`inline-flex items-center gap-1 text-sm font-medium ${variant === 'vertical' ? 'mt-auto pt-3' : 'mt-3'} ${ctaTones[tone]} group-hover:underline`}>
          {ctaLabel}
          <ChevronRightIcon className="h-3.5 w-3.5" />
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

  if (!onClick || disabled) {
    return <article {...common} className={`${base} ${layout} ${className}`}>{body}</article>
  }

  return <button type="button" {...common} onClick={onClick} aria-disabled={disabled || undefined}
    className={`group ${base} ${layout} ${className} transition-colors hover:border-navy/40 hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy`}>
    {body}
  </button>
}
