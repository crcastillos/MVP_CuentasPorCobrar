import { apiFetch } from './client'

export type EstadoCuentaPorPagar = 'pago_por_comprobar' | 'pendiente_confirmado' | 'pago_parcial' | 'pagada' | 'por_conciliar' | 'sin_importe' | 'excluida_pruebas'
export interface CuentaPorPagar {
  compraId: number; proveedor: string; numeroDocumento: string; fechaEmision: string; moneda: string
  totalDocumentado: string; saldoConfirmado: string | null; condicionDocumentada: string | null
  estado: EstadoCuentaPorPagar; vencimiento: string | null; revision: number; revisionCompra: number; puedeRevisar: boolean
  pagadoRegistrado?: string; puedeRegistrarPago?: boolean; puedeGestionarPagos?: boolean
}
export interface DetalleCuentaPorPagar extends CuentaPorPagar {
  historial: { id: number; fechaUtc: string; motivo: string; evidencia: string | null; autor: string;
    antes: CuentaPorPagar; despues: CuentaPorPagar }[]
}
export interface FiltrosCuentasPorPagar { buscar: string; estado: string; moneda: string; vencimientoDesde: string; vencimientoHasta: string }
export interface RevisionSituacion {
  clave: string; revision: number; revisionCompra: number; estado: 'pago_por_comprobar' | 'pendiente_confirmado'
  vencimiento: string | null; motivo: string; evidencia: string | null; condicionDocumentada: string | null
}
export const listarCuentasPorPagar = (filtros: FiltrosCuentasPorPagar, pagina: number, tamano: number, signal: AbortSignal) =>
  apiFetch<{ items: CuentaPorPagar[]; total: number; pagina: number; tamano: number }>(`/api/cuentas-por-pagar?${new URLSearchParams({ ...filtros, pagina: String(pagina), tamano: String(tamano) })}`, {}, signal)
export const consultarCuentaPorPagar = (id: number, signal: AbortSignal) =>
  apiFetch<DetalleCuentaPorPagar>(`/api/cuentas-por-pagar/${id}`, {}, signal)
export const revisarCuentaPorPagar = (id: number, revision: RevisionSituacion) =>
  apiFetch<DetalleCuentaPorPagar>(`/api/compras/${id}/situacion-financiera`, { method: 'PUT', body: JSON.stringify(revision) }, AbortSignal.timeout(20000))
