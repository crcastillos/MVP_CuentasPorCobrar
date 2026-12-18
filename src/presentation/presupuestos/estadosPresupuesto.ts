import type { EstadoPresupuesto } from '../../infrastructure/http/presupuestos'
import type { TonoEstado } from '../ui/estados'

export const estadosPresupuesto = {
  borrador: 'Borrador', enRevision: 'En revisión', observado: 'Observado', aprobado: 'Aprobado', rechazado: 'Rechazado',
}

export const tonoEstado: Record<EstadoPresupuesto, TonoEstado> = {
  borrador: 'neutro',
  enRevision: 'proceso',
  observado: 'atencion',
  aprobado: 'correcto',
  rechazado: 'error',
}
