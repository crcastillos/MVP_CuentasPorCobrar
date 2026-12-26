import { apiFetch } from './client'

export type PresupuestoFacturable = { id: number; referencia: number; numeroVersion: number; cliente: string; tipo: '01' | '03'; validoHasta: string | null; actualizadoEn: string; total: string; puedeFacturar: boolean; motivo: string | null }
export const listarFacturables = (pagina: number, tamano: number, buscar: string, tipo: string, signal: AbortSignal) => {
  const parametros = new URLSearchParams({ pagina: String(pagina), tamano: String(tamano), buscar })
  if (tipo) parametros.set('tipo', tipo)
  return apiFetch<{ pagina: number; tamano: number; total: number; items: PresupuestoFacturable[] }>(`/api/presupuestos/facturacion?${parametros}`, {}, signal)
}

export interface OrigenFacturacion {
  ingresoLineaId: number; bodega: string; estante: string; lote: string | null; serie: string | null
  caducidad: string | null; unidad: string | null; disponible: string; disponibleBajoPedido: string
}
export interface EstadoFacturacion {
  presupuestoId: number; numeroVersion: number; revision: string; tipoDte: '01' | '03'; cliente: string; total: string
  puedeFacturar: boolean; motivo: string | null; venta: unknown | null
  lineas: { lineaId: number; nombre: string; cantidad: string | null; unidadCodigo: string | null; unidadNombre: string | null; cantidadBajoPedido: string; requiereDescargo: boolean; origenes: OrigenFacturacion[] }[]
}
export interface DatosFiscales { codigoGeneracion: string; numeroControl: string; selloRecibido: string }
export interface CapturaFacturacion {
  clave: string; revision: string; modo: 'pendiente' | 'completo'; fechaEmision: string; horaEmision: string
  condicionOperacion: 1 | 2; vencimiento: string | null
  descargos: { lineaId: number; ingresoLineaId: number; cantidad: string }[]; datosFiscales: DatosFiscales | null
}
export interface ResultadoFacturacion { documentoId: number; estadoFiscal: 'pendiente' | 'registrado'; revisionFiscal: number; puedeExportar: boolean }
export const consultarFacturacion = (id: number, signal: AbortSignal) => apiFetch<EstadoFacturacion>(`/api/presupuestos/${id}/facturacion`, {}, signal)
export const registrarFacturacion = (id: number, captura: CapturaFacturacion) => apiFetch<ResultadoFacturacion>(`/api/presupuestos/${id}/facturacion`, { method: 'POST', body: JSON.stringify(captura) }, AbortSignal.timeout(20000))
export const completarDatosFiscales = (id: number, captura: { clave: string; revisionFiscal: number; datosFiscales: DatosFiscales }) =>
  apiFetch<ResultadoFacturacion>(`/api/dte/${id}/datos-fiscales`, { method: 'PUT', body: JSON.stringify(captura) }, AbortSignal.timeout(20000))
