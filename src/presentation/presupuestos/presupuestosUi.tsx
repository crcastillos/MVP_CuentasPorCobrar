import { useId, type ReactNode, type Ref } from 'react'
import type { EstadoPresupuesto } from '../../infrastructure/http/presupuestos'
import { CheckIcon } from '../ui/Icons'
import { estadosPresupuesto } from './estadosPresupuesto'

const campoBase =
  'w-full min-w-0 rounded-lg border border-stitch-line-strong bg-white px-3 py-2 text-sm text-stitch-ink transition-colors placeholder:text-stitch-outline focus:border-stitch-teal focus:outline-none focus:ring-2 focus:ring-stitch-teal/15 disabled:cursor-not-allowed disabled:bg-stitch-surface-soft disabled:text-stitch-muted aria-invalid:border-danger aria-invalid:ring-danger/15'

export const campoStitch = `${campoBase} min-h-10`
export const campoStitchArea = `${campoBase} min-h-24 resize-y`

/** Contenedor base de las pantallas del módulo, alineado con las tarjetas de Stitch. */
export function PanelPresupuesto({ className = '', ariaLabelledby, children }: {
  className?: string; ariaLabelledby?: string; children: ReactNode
}) {
  return (
    <section
      aria-labelledby={ariaLabelledby}
      className={`rounded-2xl border border-stitch-line bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] ${className}`}
    >
      {children}
    </section>
  )
}

/** Encabezado de página: estado opcional, título, contexto y acciones. */
export function EncabezadoPresupuesto({
  badge,
  etiqueta,
  title,
  titleRef,
  descripcion,
  acciones,
}: {
  badge?: ReactNode
  etiqueta?: string
  title: string
  titleRef?: Ref<HTMLHeadingElement>
  descripcion?: string
  acciones?: ReactNode
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        {badge ? <div className="flex flex-wrap items-center gap-2">{badge}</div> : null}
        {etiqueta ? (
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-stitch-teal-ink">{etiqueta}</p>
        ) : null}
        <h1
          ref={titleRef}
          tabIndex={titleRef ? -1 : undefined}
          className="text-[28px] font-bold leading-9 tracking-[-0.02em] text-stitch-navy max-sm:text-[22px] max-sm:leading-7 [overflow-wrap:anywhere]"
        >
          {title}
        </h1>
        {descripcion ? (
          <p className="max-w-3xl text-sm leading-5 text-stitch-muted">{descripcion}</p>
        ) : null}
      </div>
      {acciones ? <div className="flex shrink-0 flex-wrap items-center gap-2">{acciones}</div> : null}
    </header>
  )
}

/** Etiqueta, ayuda y error con la escala tipográfica de Stitch. */
export function CampoStitch({
  label,
  htmlFor,
  hint,
  hintId,
  error,
  errorId,
  required = false,
  className = '',
  children,
}: {
  label: string
  htmlFor?: string
  hint?: string
  hintId?: string
  error?: string | null
  errorId?: string
  required?: boolean
  className?: string
  children: ReactNode
}) {
  const idGrupo = useId()
  const marcaRequerido = required ? (
    <span aria-hidden="true" className="ml-0.5 text-danger">
      *
    </span>
  ) : null
  const etiqueta = htmlFor ? (
    <label htmlFor={htmlFor} className="text-xs font-semibold text-stitch-muted">
      {label}
      {marcaRequerido}
    </label>
  ) : (
    <span id={idGrupo} className="text-xs font-semibold text-stitch-muted">
      {label}
      {marcaRequerido}
    </span>
  )
  const contenido = (
    <>
      {etiqueta}
      {children}
      {hint ? (
        <p id={hintId} className="text-xs leading-relaxed text-stitch-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-xs leading-relaxed text-danger">
          {error}
        </p>
      ) : null}
    </>
  )
  return htmlFor ? (
    <div className={`flex flex-col gap-1.5 ${className}`}>{contenido}</div>
  ) : (
    <div role="group" aria-labelledby={idGrupo} className={`flex flex-col gap-1.5 ${className}`}>
      {contenido}
    </div>
  )
}

const estilosEstado: Record<EstadoPresupuesto, string> = {
  borrador: 'border-stitch-line bg-stitch-surface-soft text-stitch-muted',
  enRevision: 'border-stitch-primary-soft bg-stitch-primary-soft/60 text-stitch-primary-soft-ink',
  observado: 'border-warn-line bg-warn-soft text-warn',
  aprobado: 'border-stitch-teal/20 bg-stitch-teal-soft text-stitch-teal-ink',
  rechazado: 'border-danger-line bg-danger-soft text-danger',
}

export function EstadoPresupuestoBadge({ estado }: { estado: EstadoPresupuesto }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold leading-4 ${estilosEstado[estado]}`}
    >
      {estado === 'aprobado' ? <CheckIcon className="h-3.5 w-3.5" /> : null}
      {estadosPresupuesto[estado]}
    </span>
  )
}

export function BadgeVencido() {
  return (
    <span className="inline-flex items-center rounded-lg border border-warn-line bg-warn-soft px-2.5 py-1 text-xs font-semibold leading-4 text-warn">
      Vencido
    </span>
  )
}

/** Identifica la clasificación fiscal del ítem sin inventar categorías nuevas. */
export function ChipTipoItem({ codigo }: { codigo?: string | null }) {
  if (!codigo) return null
  const esServicio = codigo === '2'
  const esMixto = codigo === '3'
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md px-2.5 py-1 text-xs font-semibold ${
        esServicio || esMixto
          ? 'bg-stitch-teal-soft text-stitch-teal-ink'
          : 'bg-stitch-primary-soft/60 text-stitch-primary-soft-ink'
      }`}
    >
      {esServicio ? 'Servicio' : esMixto ? 'Producto y servicio' : 'Producto'}
    </span>
  )
}
