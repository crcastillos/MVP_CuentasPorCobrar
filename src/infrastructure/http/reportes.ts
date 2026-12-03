import { apiBlob, apiFetch } from './client'
import type { ResumenFinanciero } from './cobros'

export interface ReporteCobro {
  id: number
  fechaUtc: string
  desfaseMinutos: number
  forma: string
  banco: string | null
  referencia: string | null
  otroMedio: string | null
  comentario: string | null
  importe: number
  anulado: boolean
}

export interface ReporteVenta {
  numeroControl: string
  tipoDte: '01' | '03'
  emisor: string
  cliente: string
  fechaEmision: string
  fechaCorte: string
  condicion: string
  estado: string
  resumen: ResumenFinanciero
  cobros: ReporteCobro[]
  version: string
}

export const obtenerReporteVenta = (id: number, signal?: AbortSignal) =>
  apiFetch<ReporteVenta>(`/api/reportes/ventas/${id}`, {}, signal)

export const descargarReporteExcel = (reporte: ReporteVenta) =>
  apiBlob(`/api/reportes/ventas/${reporte.resumen.documentoId}/excel?version=${encodeURIComponent(reporte.version)}`)

export interface FiltrosReporteGeneral {
  desde: string
  hasta: string
  ambiente: '01' | '00'
  emisor?: string | null
  cliente?: string | null
  numeroControl?: string | null
}

export interface FiltrosResumenVentas extends FiltrosReporteGeneral {
  clienteId?: number | null
  nitCliente?: string | null
}

export interface ClientesResumenVentas {
  clientes: { id: number; nombre: string; nit: string | null }[]
  hayMas: boolean
}

export interface GrupoReporteGeneral {
  emisorId: number
  emisor: string
  nit: string | null
  moneda: string
  ventas: number
  notas: number
  ingresosAntesDeNotas: number | null
  devoluciones: number | null
  ingresosNetos: number | null
  ivaVentas: number | null
  ivaNotas: number | null
  ivaPorPagar: number | null
  rentaRetenidaDte: number
  rentaRetenidaItems: number
  totalPagarDte: number
  cobradoAlCorte: number
  notasAplicadasAlSaldo: number
  saldoAntesDeRetenciones: number
  saldoAlCorte: number
  desgloseSaldo: {
    baseSinIva: number | null
    iva: number | null
    otrosImportes: number
    sinDesglose: number
    prorrateado: boolean
    nota: string | null
  }
  clientes: { nombre: string; ventas: number; comprasNetas: number }[]
  dteSinBase: number
  dteSinIva: number
}

export interface ReporteGeneralVentas {
  filtros: FiltrosResumenVentas
  fechaCorte: string
  ambiente: string
  alcance: string
  alcanceCobros: string
  alcanceFiscal: string
  grupos: GrupoReporteGeneral[]
  clienteSeleccionado: string | null
  version: string
}

function parametrosReporte(filtros: FiltrosReporteGeneral) {
  const params = new URLSearchParams()
  for (const [campo, valor] of Object.entries(filtros)) {
    if (valor != null && valor !== '') params.set(campo, String(valor))
  }
  return params
}

export const obtenerReporteGeneral = (filtros: FiltrosResumenVentas, signal?: AbortSignal) =>
  apiFetch<ReporteGeneralVentas>(`/api/reportes/ventas/general?${parametrosReporte(filtros)}`, {}, signal)

export function buscarClientesResumen(ambiente: FiltrosResumenVentas['ambiente'], nombre: string, pagina: number, signal: AbortSignal) {
  const params = new URLSearchParams({ ambiente, nombre, pagina: String(pagina) })
  return apiFetch<ClientesResumenVentas>(`/api/reportes/ventas/general/clientes?${params}`, {}, signal)
}

export function descargarReporteGeneralExcel(reporte: ReporteGeneralVentas) {
  const params = parametrosReporte(reporte.filtros)
  params.set('version', reporte.version)
  return apiBlob(`/api/reportes/ventas/general/excel?${params}`)
}

export interface ImportesRetencionReporte {
  moneda: string
  totalRetenido: number
}

export interface DteRetenidoReporte {
  retencion: number
  documentoId: number
  numeroControl: string
  tipoDte: string
  fechaEmision: string
  codigoGeneracion: string
  selloRecibido: string | null
  cliente: string
  nit: string | null
  nrc: string | null
  moneda: string
}

export interface ReporteRetenciones {
  filtros: FiltrosReporteGeneral
  fechaCorte: string
  ambiente: string
  alcance: string
  documentos: DteRetenidoReporte[]
  totales: ImportesRetencionReporte[]
  version: string
}

export const obtenerReporteRetenciones = (filtros: FiltrosReporteGeneral, signal?: AbortSignal) =>
  apiFetch<ReporteRetenciones>(`/api/reportes/retenciones?${parametrosReporte(filtros)}`, {}, signal)

export function descargarReporteRetencionesExcel(reporte: ReporteRetenciones) {
  const params = parametrosReporte(reporte.filtros)
  params.set('version', reporte.version)
  return apiBlob(`/api/reportes/retenciones/excel?${params}`)
}

export interface FiltrosReporteCartera extends FiltrosReporteGeneral {
  estado: 'TODOS' | 'CON_SALDO' | 'PENDIENTE' | 'PARCIAL' | 'VENCIDO' | 'LIQUIDADO'
  conRetencion?: boolean
  conAbonos?: boolean
}

export interface ImportesCartera {
  totalDte: number
  abonos: number
  retencionAplicada: number
  notasAplicadas: number
  retencionDte: number
  saldo: number
}

export interface DocumentoCartera {
  id: number
  numeroControl: string
  codigoGeneracion: string
  selloRecibido: string | null
  emisor: string
  cliente: string
  identificacionCliente: string | null
  fechaEmision: string
  fechaVencimiento: string | null
  condicionTexto: string
  estadoTexto: string
  diasVencido: number
  moneda: string
  cantidadAbonos: number
  importes: ImportesCartera
}

export interface ReporteCartera {
  filtros: FiltrosReporteCartera
  fechaCorte: string
  resumenFiltros: string
  alcance: string
  documentos: DocumentoCartera[]
  totales: { moneda: string; cantidadDocumentos: number; saldoVencido: number; importes: ImportesCartera }[]
  version: string
}

export const obtenerReporteCartera = (filtros: FiltrosReporteCartera, signal?: AbortSignal) =>
  apiFetch<ReporteCartera>(`/api/reportes/cuentas-por-cobrar?${parametrosReporte(filtros)}`, {}, signal)

export function descargarReporteCarteraExcel(reporte: ReporteCartera) {
  const params = parametrosReporte(reporte.filtros)
  params.set('version', reporte.version)
  return apiBlob(`/api/reportes/cuentas-por-cobrar/excel?${params}`)
}
