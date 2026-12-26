import { apiFetch } from './client'
import type { PaymentTermsFields, PaymentTermsInfo, PaymentTermsInput } from '../../application/payments/paymentTermsTypes'
import type { PaymentCondition } from '../../domain/payments/paymentTypes'

export interface DocumentListItem extends PaymentTermsFields {
  id: number
  tipoDte: string
  version: number
  ambiente: string
  numeroControl: string | null
  codigoGeneracion: string | null
  fechaEmision: string
  emisorNombre: string
  emisorNit: string | null
  receptorNombre: string
  receptorNit: string | null
  totalPagar: number
  saldoPendiente?: number | null
  retencionAplicada?: number | null
  moneda?: string | null
  montoTotalOperacion: number
  estado: string
  createdAt: string
}

/** Saldo abierto de una moneda y un ambiente; el servidor nunca los mezcla. */
export interface TotalSaldo {
  moneda: string
  ambiente: string
  documentos: number
  saldoPendiente: number
  documentosVencidos: number
  saldoVencido: number
}

export type EstadoCobroFiltro = 'PENDIENTE' | 'PARCIAL' | 'VENCIDO' | 'PAGADO'

export interface ResumenCartera {
  fechaCorte: string
  totales: TotalSaldo[]
  conteos: { todos: number; pendiente: number; parcial: number; vencido: number; pagado: number }
}

export interface DocumentListResponse {
  items: DocumentListItem[]
  total: number
  page: number
  pageSize: number
  resumen?: ResumenCartera
}

export interface DocumentFilters {
  cliente?: string
  fechaDesde?: string
  fechaHasta?: string
  codigoGeneracion?: string
  numeroControl?: string
  condicionPago?: string
  vencimientoDesde?: string
  vencimientoHasta?: string
  estadoCobro?: string
}

export interface DocumentListQuery extends DocumentFilters {
  incluirResumen?: boolean
  page?: number
  pageSize?: number
  soloVentas?: boolean
}

export function listDocuments(query: DocumentListQuery = {}, signal?: AbortSignal): Promise<DocumentListResponse> {
  const params = new URLSearchParams()
  if (query.cliente?.trim()) params.set('cliente', query.cliente.trim())
  if (query.fechaDesde) params.set('fechaDesde', query.fechaDesde)
  if (query.fechaHasta) params.set('fechaHasta', query.fechaHasta)
  if (query.codigoGeneracion?.trim()) params.set('codigoGeneracion', query.codigoGeneracion.trim())
  if (query.numeroControl?.trim()) params.set('numeroControl', query.numeroControl.trim())
  if (query.condicionPago) params.set('condicionPago', query.condicionPago)
  if (query.estadoCobro) params.set('estadoCobro', query.estadoCobro)
  if (query.incluirResumen) params.set('incluirResumen', 'true')
  if (query.vencimientoDesde) params.set('vencimientoDesde', query.vencimientoDesde)
  if (query.vencimientoHasta) params.set('vencimientoHasta', query.vencimientoHasta)
  if (query.page) params.set('page', String(query.page))
  if (query.pageSize) params.set('pageSize', String(query.pageSize))
  if (query.soloVentas) params.set('soloVentas', 'true')
  const qs = params.toString()
  return apiFetch<DocumentListResponse>(`/api/dte${qs ? `?${qs}` : ''}`, {}, signal)
}

export function getDocumentJson(id: number, signal?: AbortSignal): Promise<unknown> {
  return apiFetch<unknown>(`/api/dte/${id}/json`, {}, signal)
}
export function getDocumentFiscalDetail(id: number, signal?: AbortSignal): Promise<{ selloRecibido: string | null }> {
  return apiFetch<{ selloRecibido: string | null }>(`/api/dte/${id}`, {}, signal)
}

export interface ExistenciasDocumentos {
  existentes: string[]
}

/**
 * Consulta cuáles códigos de generación ya están almacenados en el servidor.
 * Permite ocultar la acción de guardar antes de intentar la carga.
 */
export function checkDocumentsExist(codigosGeneracion: string[], signal?: AbortSignal): Promise<ExistenciasDocumentos> {
  return apiFetch<ExistenciasDocumentos>('/api/dte/existencias', {
    method: 'POST',
    body: JSON.stringify({ codigosGeneracion }),
  }, signal)
}

export interface DocumentoGuardado {
  id: number
  tipoDte: string
  version: number
  numeroControl: string
  codigoGeneracion: string
  condicionPago: PaymentCondition
  fechaVencimiento: string | null
  diasCredito: number | null
}

/**
 * Envía el documento y su condición de pago en un único sobre transaccional.
 * El JSON original viaja sin cambios dentro de `documento`.
 */
export function uploadDocument(document: unknown, terms: PaymentTermsInput): Promise<DocumentoGuardado> {
  return apiFetch<DocumentoGuardado>('/api/dte', {
    method: 'POST',
    body: JSON.stringify({ documento: document, ...terms }),
  })
}

/** Asigna la condición inicial a un documento histórico (solo si aún no tiene una). */
export function assignPaymentTerms(id: number, terms: PaymentTermsInput): Promise<PaymentTermsInfo> {
  return apiFetch<PaymentTermsInfo>(`/api/dte/${id}/condicion-pago`, {
    method: 'POST',
    body: JSON.stringify(terms),
  })
}

/** Modifica únicamente la fecha de vencimiento de un documento al crédito. */
export function updateDueDate(id: number, fechaVencimiento: string): Promise<PaymentTermsInfo> {
  return apiFetch<PaymentTermsInfo>(`/api/dte/${id}/condicion-pago`, {
    method: 'PUT',
    body: JSON.stringify({ fechaVencimiento }),
  })
}

export function deleteDocument(id: number): Promise<void> {
  return apiFetch<void>(`/api/dte/${id}`, { method: 'DELETE' })
}
