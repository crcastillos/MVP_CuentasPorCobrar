import { apiFetch } from './client'
import type { CapturaInvalidacion } from '../../presentation/documents/InvalidacionDialog'

export type PreviaInvalidacion = { revision: string; puedeConfirmar: boolean; motivos: string[]; codigoGeneracion: string; documentoId: number }
export const previsualizarInvalidacion = (id: number, datos: CapturaInvalidacion) =>
  apiFetch<PreviaInvalidacion>(`/api/dte/${id}/invalidacion/previsualizar`, { method: 'POST', body: JSON.stringify(datos) })
export const confirmarInvalidacion = (id: number, datos: CapturaInvalidacion & { clave: string; revision: string }) =>
  apiFetch<{ respaldoId: number; documentoId: number; estado: string }>(`/api/dte/${id}/invalidacion`, { method: 'POST', body: JSON.stringify(datos) }, AbortSignal.timeout(20000))
