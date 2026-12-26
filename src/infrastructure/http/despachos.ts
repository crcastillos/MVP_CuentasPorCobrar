import { apiFetch } from './client'

export type EstadoEntrega = 'sin_verificar' | 'pendiente' | 'parcial' | 'completo'
export type ResumenDespacho = { ventaId: number; documentoId: number; referencia: string; numeroVersion: number; numeroControl: string | null; fechaVenta: string; estadoFiscal: 'pendiente' | 'registrado'; estadoEntrega: EstadoEntrega; puedeDespachar: boolean; motivo: string | null }
export type OrigenDespacho = { descargoId: number; bodega: string; estante: string; lote: string | null; serie: string | null; caducidad: string | null; cantidad: string; despachada: string | null; pendiente: string | null; puedeDespachar: boolean; motivo: string | null }
export type LineaDespacho = { lineaId: number; codigo: string | null; nombre: string; unidad: string | null; facturada: string; despachada: string | null; pendiente: string | null; origenes: OrigenDespacho[] }
export type DetalleDespacho = ResumenDespacho & { revision: number; lineas: LineaDespacho[]; historial: { id: number; fecha: string; confirmadoEn: string; confirmadoPor: string; lineas: { descargoId: number; lineaId: number; codigo: string | null; nombre: string; cantidad: string; lote: string | null; serie: string | null }[] }[] }
const raiz = '/api/inventario/despachos'
export const listarDespachos = (pagina: number, tamano: number, buscar: string, estado: string, signal: AbortSignal) => apiFetch<{ items: ResumenDespacho[]; total: number; pagina: number; tamano: number }>(`${raiz}?${new URLSearchParams({ pagina: String(pagina), tamano: String(tamano), buscar, estado })}`, {}, signal)
export const consultarDespacho = (id: number, signal: AbortSignal) => apiFetch<DetalleDespacho>(`${raiz}/${id}`, {}, signal)
export const registrarDespacho = (id: number, captura: { clave: string; revision: number; lineas: { descargoId: number; cantidad: string }[] }) => apiFetch<{ despachoId: number; detalle: DetalleDespacho }>(`${raiz}/${id}`, { method: 'POST', body: JSON.stringify(captura) }, AbortSignal.timeout(20000))
