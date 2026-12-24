import { apiFetch } from './client'

/** Cantidades y referencias operativas; no contiene datos del anticipo. */
export interface AsignacionAdquisicion {
  id: number; presupuestoId: number; referencia: string; numeroVersion: number; presupuestoLineaId: number
  compraLineaId: number; productoId: number; unidad: string; cantidad: string; recibida: string; pendiente: string
  compraId: number; proveedorNombre: string; numeroDocumento: string; origen: 'json' | 'manual'; revisionAsignacion: number
}
export interface RemanenteGeneral { cantidad: string; recibida: string; pendiente: string }
export interface DistribucionRecepcion { asignacionId: number | null; cantidad: string; series?: string[] }
export interface AdquisicionPresupuesto {
  presupuestoId: number; numeroVersion: number; revisionPresupuesto: string; revisionAnticipo: string | null
  puedeVincular: boolean; motivo: string | null
  lineas: { id: number; productoId: number | null; descripcion: string; inventariable: boolean; motivoNoVinculable?: string | null; aprobada: string; asignada: string; recibida: string; pendiente: string }[]
  asignaciones: AsignacionAdquisicion[]
  historial: { id: number; asignacionId: number; autor: string; fechaUtc: string; motivo: string | null; cantidadAnterior: string; cantidadNueva: string }[]
}
export interface CapturaVinculo {
  clave: string; revisionPresupuesto: string; revisionAnticipo: string; revisionCompra: number
  presupuestoLineaId: number; compraLineaId: number; cantidad: string; unidadVerificada: string; evidenciaUnidad?: string; asignacionId?: number; revisionAsignacion?: number; motivo?: string
}
export const consultarAdquisicion = (id: number, signal: AbortSignal) =>
  apiFetch<AdquisicionPresupuesto>(`/api/presupuestos/${id}/adquisicion`, {}, signal)
export const guardarVinculo = (id: number, captura: CapturaVinculo) =>
  apiFetch<{ adquisicionId: number; asignacionId: number }>(`/api/presupuestos/${id}/adquisicion/vinculos`, { method: 'POST', body: JSON.stringify(captura) }, AbortSignal.timeout(20000))
