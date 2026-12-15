import type { EstadoPresupuesto } from '../../infrastructure/http/presupuestos'

export const estadosPresupuesto = {
  borrador: 'Borrador', enRevision: 'En revisión', observado: 'Observado', aprobado: 'Aprobado', rechazado: 'Rechazado',
}

export const tonoEstadoPresupuesto: Record<EstadoPresupuesto, 'neutral' | 'sky' | 'warn' | 'teal' | 'danger'> = {
  borrador: 'neutral',
  enRevision: 'sky',
  observado: 'warn',
  aprobado: 'teal',
  rechazado: 'danger',
}
