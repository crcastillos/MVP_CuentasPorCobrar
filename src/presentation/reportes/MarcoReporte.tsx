import type { ReactNode } from 'react'
import { Button } from '../ui/Button'
import { ChevronLeftIcon } from '../ui/Icons'
import { FormDialog } from '../ui/FormDialog'

type Tamano = 'sm' | 'md' | 'lg' | 'xl'

/**
 * Marco de un reporte: página propia por defecto en la vista de reportes o
 * diálogo cuando se reutiliza dentro de otro flujo.
 */
export function MarcoReporte({
  pagina = false,
  title,
  subtitle,
  size = 'xl',
  suspended = false,
  onClose,
  footer,
  children,
}: {
  pagina?: boolean
  title: string
  subtitle?: string
  size?: Tamano
  suspended?: boolean
  onClose: () => void
  footer?: ReactNode
  children: ReactNode
}) {
  if (!pagina) {
    return (
      <FormDialog open title={title} subtitle={subtitle} size={size} suspended={suspended} onClose={onClose} footer={footer}>
        {children}
      </FormDialog>
    )
  }

  return (
    <section role="region" aria-label={title} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="secondary" size="sm" onClick={onClose}>
          <ChevronLeftIcon className="h-4 w-4" />
          Volver a reportes
        </Button>
        <span className="text-xs text-slate">Informe</span>
      </div>
      <div>
        <h2 className="font-display text-[21px] font-semibold leading-tight tracking-[-0.02em] text-navy">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-xs text-slate">{subtitle}</p> : null}
      </div>
      {children}
      {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">{footer}</div> : null}
    </section>
  )
}
