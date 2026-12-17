import type { EstadoPresupuesto } from '../../infrastructure/http/presupuestos'

export const estadosPresupuesto = {
  borrador: 'Borrador', enRevision: 'En revisión', observado: 'Observado', aprobado: 'Aprobado', rechazado: 'Rechazado',
}

/** Clase que define `--estado` y `--estado-suave` (ver presupuestos.css). */
export const claseEstado: Record<EstadoPresupuesto, string> = {
  borrador: 'estado-borrador',
  enRevision: 'estado-revision',
  observado: 'estado-observado',
  aprobado: 'estado-aprobado',
  rechazado: 'estado-rechazado',
}
