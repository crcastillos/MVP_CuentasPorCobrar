import { apiFetch } from './client'
import type { Respaldo } from './respaldoFiscal'
type Estado = 'apta' | 'pendiente_disposicion' | 'mixta'
type Condicion = 'apta' | 'danada' | 'vencida'
export type VentaDevolucion = { ventaId: number; documentoId: number; referencia: string; numeroControl: string | null; cliente: string; fechaVenta: string; entregado: string; devuelto: string; disponible: string }
export type OrigenDevolucion = { despachoId: number; descargoId: number; lineaId: number; codigo: string | null; nombre: string; unidad: string; entregada: string; devuelta: string; disponible: string; serie: string | null; lote: string | null; caducidad: string | null; paisCodigo: string | null; costoUnitario: string; fechaIngresoOriginal: string }
export type VentaDetalle = Pick<VentaDevolucion, 'ventaId' | 'documentoId' | 'referencia' | 'numeroControl' | 'cliente'> & { revision: string; lineas: OrigenDevolucion[]; estantes: { id: number; codigo: string; nombre: string; bodega: string }[] }
export type DevolucionResumen = { id: number; ventaId: number; referencia: string; numeroControl: string | null; cliente: string; fecha: string; confirmadoEn: string; confirmadoPor: string; estado: Estado; lineas: number }
export type DevolucionDetalle = Omit<DevolucionResumen, 'lineas'> & { puedeVincularRespaldo: boolean; respaldos: Respaldo[]; referenciaPropiedad: string; lineas: (Omit<OrigenDevolucion, 'entregada' | 'devuelta' | 'disponible' | 'lineaId'> & { id: number; ingresoLineaId: number; cantidad: string; condicion: Condicion; estado: Estado; estante: string; bodega: string; fechaDisponible: string | null; motivo: string })[] }
export type Pendiente = { devolucionId: number; lineaId: number; ingresoLineaId: number; fecha: string; codigo: string | null; nombre: string; cantidad: string; unidad: string; condicion: Condicion; bodega: string; estante: string; serie: string | null; lote: string | null; caducidad: string | null; costoUnitario: string }
export type CapturaDevolucion = { clave: string; ventaId: number; revision: string; propiedadAcreditada: true; tipoPropiedad: 'propia'; referenciaPropiedad: string; lineas: { despachoId: number; descargoId: number; cantidad: string; condicion: Condicion; estanteId: number; motivo: string }[] }
type Pagina<T> = { items: T[]; total: number; pagina: number; tamano: number }
const raiz = '/api/inventario/devoluciones'
const query = (p: number, t: number, buscar: string, extra: Record<string, string> = {}) => new URLSearchParams({ pagina: String(p), tamano: String(t), buscar, ...extra })
export const listarDevoluciones = (p: number, t: number, b: string, e: string, desde: string, hasta: string, s: AbortSignal) => apiFetch<Pagina<DevolucionResumen>>(raiz + '?' + query(p, t, b, { estado: e, fechaDesde: desde, fechaHasta: hasta }), {}, s)
export const listarVentasDevolucion = (p: number, t: number, b: string, s: AbortSignal) => apiFetch<Pagina<VentaDevolucion>>(raiz + '/ventas?' + query(p, t, b), {}, s)
export const ventaDevolucion = (id: number, s: AbortSignal) => apiFetch<VentaDetalle>(raiz + '/ventas/' + id, {}, s)
export const detalleDevolucion = (id: number, s: AbortSignal) => apiFetch<DevolucionDetalle>(raiz + '/' + id, {}, s)
export const pendientesDevolucion = (p: number, t: number, b: string, filtros: Record<string, string>, s: AbortSignal) => apiFetch<Pagina<Pendiente>>(raiz + '/pendientes?' + query(p, t, b, Object.fromEntries(Object.entries(filtros).filter(([, v]) => v))), {}, s)
export const registrarDevolucion = (datos: CapturaDevolucion) => apiFetch<{ id: number }>(raiz, { method: 'POST', body: JSON.stringify(datos) }, AbortSignal.timeout(20000))
