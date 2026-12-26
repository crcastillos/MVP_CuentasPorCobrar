import { apiFetch } from './client'
import type { FormaCobro, BancoCobro } from './cobros'

export interface AplicacionPagoProveedor {
  compraId: number; importe: string; revision: number; revisionCompra: number; numeroDocumento?: string
}
export interface PagoProveedor {
  id: number; proveedorId: number; proveedorNombre: string; moneda: string; importe: string; aplicado: string; porAplicar: string
  estado: 'vigente' | 'anulado'; revision: number; fechaPago: string; fechaHora: string | null; zonaHoraria: string | null
  formaPagoId: number; formaPago: string; institucionBancariaId: number | null; banco: string | null; cuentaOrigen: string | null
  referencia: string | null; evidencia: string | null; identificadorMovimiento: string | null; comentarioReferenciaCompartida: string | null
  otroMedio: string | null; comentario: string | null; aplicaciones: AplicacionPagoProveedor[]; historial: EventoPagoProveedor[]
}
export interface EventoPagoProveedor { id: number; accion: string; autor: string; fechaUtc: string; motivo: string | null; antes: PagoProveedor | null; despues: PagoProveedor }
export interface OpcionCuentaPago { compraId: number; numeroDocumento: string; moneda: string; totalDocumentado: string; saldoConfirmado: string | null; disponibleAplicar: string; revision: number; revisionCompra: number; estado: string }
export interface OpcionesPagoProveedor { formas: FormaCobro[]; bancos: BancoCobro[]; cuentas: OpcionCuentaPago[] }
export interface CapturaPagoProveedor {
  clave: string; compraId: number; revision?: number; fechaPago: string; fechaHora?: string | null; zonaHoraria?: string | null
  formaPagoId: number; institucionBancariaId?: number | null; cuentaOrigen?: string | null; referencia?: string | null
  evidencia: string | null; identificadorMovimiento?: string | null; comentarioReferenciaCompartida?: string | null
  otroMedio?: string | null; comentario?: string | null; moneda: string; importe: string; aplicaciones: AplicacionPagoProveedor[]; motivo?: string; comprobanteReferenciaCompartida?: string | null
}
const raiz = '/api/cuentas-por-pagar'
export const pagosDeCompra = (compraId: number, pagina: number, tamano: number, signal: AbortSignal) =>
  apiFetch<{ items: PagoProveedor[]; total: number; pagina: number; tamano: number }>(`${raiz}/${compraId}/pagos?${new URLSearchParams({ pagina: String(pagina), tamano: String(tamano) })}`, {}, signal)
export const consultarPagoProveedor = (id: number, signal: AbortSignal) => apiFetch<PagoProveedor>(`${raiz}/pagos/${id}`, {}, signal)
export const opcionesPagoProveedor = (compraId: number, pagoId: number | undefined, signal: AbortSignal) =>
  apiFetch<OpcionesPagoProveedor>(`${raiz}/pagos/opciones?${new URLSearchParams({ compraId: String(compraId), ...(pagoId !== undefined && { pagoId: String(pagoId) }) })}`, {}, signal)
export const guardarPagoProveedor = (captura: CapturaPagoProveedor, id?: number) =>
  apiFetch<PagoProveedor>(`${raiz}/pagos${id === undefined ? '' : '/' + id}`, { method: id === undefined ? 'POST' : 'PUT', body: JSON.stringify(captura) }, AbortSignal.timeout(20000))
export const anularPagoProveedor = (id: number, captura: { clave: string; revision: number; motivo: string }) =>
  apiFetch<PagoProveedor>(`${raiz}/pagos/${id}/anulacion`, { method: 'POST', body: JSON.stringify(captura) }, AbortSignal.timeout(20000))
