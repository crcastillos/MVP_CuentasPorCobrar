import type { ReactNode } from 'react'
import { Button } from './Button'
import { AlertIcon, RefreshIcon } from './Icons'

type Tamano = 'sm' | 'md'
type Variante = 'inline' | 'boxed'

const texto: Record<Tamano, string> = {
  sm: 'text-xs',
  md: 'text-sm',
}

/** Estado de carga anunciado por lectores de pantalla. */
export function LoadingState({
  label,
  size = 'md',
  className = '',
}: {
  label: string
  size?: Tamano
  className?: string
}) {
  return (
    <p role="status" className={`${texto[size]} text-slate ${className}`}>
      {label}
    </p>
  )
}

/** Error con acción de reintento opcional; variante en caja para regiones propias. */
export function ErrorState({
  message,
  onRetry,
  retryLabel = 'Reintentar',
  size = 'md',
  variant = 'inline',
  className = '',
}: {
  message: string
  onRetry?: () => void
  retryLabel?: string
  size?: Tamano
  variant?: Variante
  className?: string
}) {
  const contenido = (
    <>
      <p role="alert" className={`flex min-w-0 items-start gap-2 ${texto[size]} text-danger`}>
        <AlertIcon className="mt-0.5 size-4 shrink-0" />
        <span className="wrap-anywhere">{message}</span>
      </p>
      {onRetry ? (
        <Button size="sm" variant="secondary" icon={RefreshIcon} onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </>
  )

  if (variant === 'boxed') {
    return (
      <div
        className={`flex flex-wrap items-center gap-2 rounded-lg border border-danger-line bg-danger-soft px-3 py-2 ${className}`}
      >
        {contenido}
      </div>
    )
  }

  return <div className={`flex flex-wrap items-center gap-2 ${className}`}>{contenido}</div>
}

/**
 * Estado vacío. Con `title` solo renderiza una línea (mantiene el aspecto de
 * los mensajes existentes); con descripción, icono o acción compone un bloque.
 */
export function EmptyState({
  title,
  description,
  icon,
  action,
  size = 'md',
  className = '',
}: {
  title: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
  size?: Tamano
  className?: string
}) {
  if (!description && !icon && !action) {
    return <p className={`${texto[size]} text-slate ${className}`}>{title}</p>
  }

  return (
    <div className={`flex flex-col items-center gap-2 px-4 py-10 text-center ${className}`}>
      {icon}
      <p className={`${texto[size]} font-semibold text-navy`}>{title}</p>
      {description ? <p className="max-w-md text-sm leading-relaxed text-slate">{description}</p> : null}
      {action}
    </div>
  )
}
