import type { ReactNode } from 'react'
import './estados.css'

/** Barra de acciones; con `fija` queda al pie mientras se llena un formulario largo. */
export function BarraAcciones({ fija = false, className = '', children }: {
  fija?: boolean; className?: string; children: ReactNode
}) {
  return <div className={`barra-acciones ${fija ? 'barra-guardar' : ''} ${className}`}>{children}</div>
}
