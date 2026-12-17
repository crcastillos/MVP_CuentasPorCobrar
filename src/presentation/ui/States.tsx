import { useEffect, useState, type ReactNode } from 'react'
import { Alert } from '@/presentation/shadcn/ui/alert'
import { Skeleton } from '@/presentation/shadcn/ui/skeleton'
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
  // El esqueleto aparece solo si la espera se nota; así las cargas cortas no parpadean.
  const [demora, setDemora] = useState(false)
  useEffect(() => {
    const espera = window.setTimeout(() => setDemora(true), 300)
    return () => window.clearTimeout(espera)
  }, [])
  return (
    <div className={className}>
      <p role="status" className={`${texto[size]} text-muted-foreground`}>{label}</p>
      {demora && size === 'md' ? (
        <div aria-hidden="true" className="mt-3 space-y-2">
          <Skeleton className="h-4 w-2/3 opacity-60" />
          <Skeleton className="h-4 w-full opacity-40" />
          <Skeleton className="h-4 w-1/2 opacity-40" />
        </div>
      ) : null}
    </div>
  )
}

/** Error con acción de reintento opcional; variante en caja para regiones propias. */
export function ErrorState({
  message,
  onRetry,
  retryLabel = 'Reintentar',
  size = 'md',
  variant = size === 'md' ? 'boxed' : 'inline',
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
      <p role="alert" className={`flex min-w-0 items-start gap-2 ${texto[size]} text-destructive`}>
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
      <Alert unstyled role="group"
        className={`flex flex-wrap items-center gap-2 rounded-lg border border-danger-line bg-destructive-soft px-3 py-2 ${className}`}
      >
        {contenido}
      </Alert>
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
    <div className={`flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card px-4 py-10 text-center ${className}`}>
      {icon}
      <p className={`${texto[size]} font-semibold text-navy`}>{title}</p>
      {description ? <p className="max-w-md text-sm leading-relaxed text-slate">{description}</p> : null}
      {action}
    </div>
  )
}
