import type { ReactNode } from 'react'
import { Card } from './Card'
import { claseTono, type TonoEstado } from './estados'
import './estados.css'

/** Ficha clave de un registro: estado, entidad, cifra principal, siguiente paso y acciones. */
export function FichaResumen({ tono, insignias, titulo, etiquetaCifra, cifra, children, etiquetaAcciones, acciones }: {
  tono: TonoEstado
  insignias: ReactNode
  titulo: string
  etiquetaCifra: string
  cifra: string
  /** Siguiente paso: qué falta y a quién le toca. */
  children?: ReactNode
  etiquetaAcciones: string
  acciones?: ReactNode
}) {
  return <Card className={`ficha-estado ${claseTono[tono]} p-5 sm:p-6`}>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">{insignias}</div>
        <h2 className="text-xl font-semibold text-navy [overflow-wrap:anywhere]">{titulo}</h2>
      </div>
      <div className="sm:text-right">
        <p className="text-xs font-semibold text-slate">{etiquetaCifra}</p>
        <p className="text-3xl font-extrabold tabular-nums tracking-tight text-navy sm:text-4xl">{cifra}</p>
      </div>
    </div>
    {children && <div className="mt-4 rounded-xl bg-(--estado-suave) px-4 py-3 text-sm text-(--estado)">{children}</div>}
    {acciones && <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center" role="group" aria-label={etiquetaAcciones}>
      {acciones}
    </div>}
  </Card>
}
