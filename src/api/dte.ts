import { apiFetch } from './client'

export interface DocumentListItem {
  id: number
  tipoDte: string
  version: number
  ambiente: string
  numeroControl: string
  codigoGeneracion: string
  fechaEmision: string
  emisorNombre: string
  emisorNit: string | null
  receptorNombre: string
  receptorNit: string | null
  totalPagar: number
  montoTotalOperacion: number
  estado: string
  createdAt: string
}

export interface DocumentListResponse {
  items: DocumentListItem[]
  total: number
  page: number
  pageSize: number
}

export interface DocumentFilters {
  cliente?: string
  fechaDesde?: string
  fechaHasta?: string
  codigoGeneracion?: string
  numeroControl?: string
}

export interface DocumentListQuery extends DocumentFilters {
  page?: number
  pageSize?: number
}

export function listDocuments(query: DocumentListQuery = {}, signal?: AbortSignal): Promise<DocumentListResponse> {
  const params = new URLSearchParams()
  if (query.cliente?.trim()) params.set('cliente', query.cliente.trim())
  if (query.fechaDesde) params.set('fechaDesde', query.fechaDesde)
  if (query.fechaHasta) params.set('fechaHasta', query.fechaHasta)
  if (query.codigoGeneracion?.trim()) params.set('codigoGeneracion', query.codigoGeneracion.trim())
  if (query.numeroControl?.trim()) params.set('numeroControl', query.numeroControl.trim())
  if (query.page) params.set('page', String(query.page))
  if (query.pageSize) params.set('pageSize', String(query.pageSize))
  const qs = params.toString()
  return apiFetch<DocumentListResponse>(`/api/dte${qs ? `?${qs}` : ''}`, {}, signal)
}

export function getDocumentJson(id: number): Promise<unknown> {
  return apiFetch<unknown>(`/api/dte/${id}/json`)
}

export interface DocumentoGuardado {
  id: number
  tipoDte: string
  version: number
  numeroControl: string
  codigoGeneracion: string
}

/** Envía el JSON de un DTE al backend para persistirlo (requiere sesión). */
export function uploadDocument(document: unknown): Promise<DocumentoGuardado> {
  return apiFetch<DocumentoGuardado>('/api/dte', {
    method: 'POST',
    body: JSON.stringify(document),
  })
}

export function deleteDocument(id: number): Promise<void> {
  return apiFetch<void>(`/api/dte/${id}`, { method: 'DELETE' })
}
