import { apiFetch } from './client'
import type { ResumenFinanciero } from './cobros'
export type AjusteRetorno = { id: number; respaldoId: number; importe: string; estado: 'aplicado' | 'por_conciliar'; excedenteInicial: string; evidencia: string; actorId: string; registradoEnUtc: string }
export const listarAjustesRetorno = (id: number, signal: AbortSignal) =>
  apiFetch<AjusteRetorno[]>(`/api/dte/${id}/ajustes-retorno`, {}, signal)
export const registrarAjusteRetorno = (id: number, datos: { clave: string; revision: number; respaldoId: number; importe: string; evidencia: string }) =>
  apiFetch<{ resumen: ResumenFinanciero; cobroId: null; repetido: boolean; ajusteId: number }>(`/api/dte/${id}/ajustes-retorno`, { method: 'POST', body: JSON.stringify(datos) }, AbortSignal.timeout(20000))
