import { apiFetch } from './client'
import type { LineaReintegrable, ReintegroCaptura } from '../../presentation/inventario/ReintegroDialog'

export type Reintegros = {
  ventaId: number; documentoId: number; invalidado: boolean; revision: string
  lineas: LineaReintegrable[]
}
export type ReintegroPendiente = {
  reintegroId: number; ventaId: number | null; lineaId: number; ingresoLineaId: number; descargoId: number
  cantidad: string; condicion: 'danada' | 'vencida'; unidad: string; lote: string | null; serie: string | null
  caducidad: string | null; codigo: string | null; nombre: string; bodega: string; estante: string
}
export const listarReintegrosPendientes = (pagina: number, tamano: number, signal: AbortSignal) =>
  apiFetch<{ items: ReintegroPendiente[]; total: number; pagina: number; tamano: number }>(
    '/api/inventario/reintegros/pendientes?' + new URLSearchParams({ pagina: String(pagina), tamano: String(tamano) }), {}, signal)
const ruta = (id: number) => `/api/inventario/despachos/${id}/reintegros`
export const consultarReintegros = (id: number, signal: AbortSignal) => apiFetch<Reintegros>(ruta(id), {}, signal)
export const registrarReintegro = (id: number, captura: ReintegroCaptura & { clave: string; revision: string; verificacionFisica: true }) =>
  apiFetch<{ ingresoId: number; ventaId: number }>(ruta(id), { method: 'POST', body: JSON.stringify(captura) }, AbortSignal.timeout(20000))
