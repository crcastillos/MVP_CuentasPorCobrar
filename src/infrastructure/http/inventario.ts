import { apiFetch } from './client'

export interface ProductoIngreso { id: number; codigo: string; nombre: string; control: 'NINGUNO' | 'LOTE' | 'SERIE' }
export interface EstanteIngreso { id: number; codigo: string; nombre: string | null; bodega: string }
export interface OpcionesIngreso {
  productos: ProductoIngreso[]
  estantes: EstanteIngreso[]
  paises: { codigo: string; nombre: string }[]
  compras: { id: number; tipo: string; numeroControl: string; proveedor: string; fechaEmision: string }[]
  proveedores: { id: number; nombre: string }[]
}
export interface LineaIngreso {
  productoId: number; estanteId: number; cantidad: string; costoUnitario: string
  control: ProductoIngreso['control']; lote?: string; caducidad?: string; series?: string[]; paisCodigo?: string
}
export interface CapturaIngreso {
  clave: string; fechaRecepcion: string; compraId?: number; proveedorId?: number; lineas: LineaIngreso[]; aprobacion?: string
  tipoDocumentoRespaldo?: string; numeroDocumentoRespaldo?: string; observacion?: string
}
export interface RevisionIngreso {
  revision: string
  diferencias: { linea: number; lote: string; capturada: string; registradas: string[] }[]
}
export interface SaldoIngreso {
  productoId: number; estanteId: number; codigo: string; producto: string; bodega: string; estante: string; cantidad: number
}
export interface DetalleIngreso {
  id: number; ingresoId: number; fechaRecepcion: string; compraId: number | null; codigo: string; producto: string; bodega: string
  estante: string; cantidad: number; costoUnitario: string; lote: string | null; caducidad: string | null; serie: string | null; pais: string | null
}

interface IngresoRegistrado {
  id: number; fechaRecepcion: string; lineas: DetalleIngreso[]
  tipoDte: string | null; tipoDocumentoRespaldo: string | null; numeroDocumentoRespaldo: string | null
  proveedor: string | null; observacion: string | null
}

const raiz = '/api/inventario'
export const opcionesIngreso = (signal: AbortSignal) => apiFetch<OpcionesIngreso>(raiz + '/opciones', {}, signal)
export const recibirInventario = (captura: CapturaIngreso) =>
  apiFetch<{ id: number } | RevisionIngreso>(raiz + '/ingresos', { method: 'POST', body: JSON.stringify(captura) }, AbortSignal.timeout(20000))
export const existencias = (filtro: { productoId: string; estanteId: string }, signal: AbortSignal) =>
  apiFetch<SaldoIngreso[]>(raiz + '/existencias?' + new URLSearchParams(Object.entries(filtro).filter(([, valor]) => valor)), {}, signal)
export const detalleExistencias = (productoId: number, estanteId: number, signal: AbortSignal) =>
  apiFetch<DetalleIngreso[]>(`${raiz}/existencias/detalle?productoId=${productoId}&estanteId=${estanteId}`, {}, signal)
export const consultarIngreso = (id: number, signal: AbortSignal) =>
  apiFetch<IngresoRegistrado>(raiz + '/ingresos/' + id, {}, signal)

type OpcionKardex = { id: number; codigo: string; nombre: string | null }
export type FiltroKardex = { productoId: string; bodegaId: string; estanteId: string; desde: string; hasta: string }
type MovimientoKardex = Omit<DetalleIngreso, 'cantidad' | 'pais'> & { cantidad: string; saldo: string }
export const filtrosKardex = (signal: AbortSignal) =>
  apiFetch<{ productos: OpcionKardex[]; bodegas: OpcionKardex[]; estantes: (OpcionKardex & { bodegaId: number })[] }>(
    raiz + '/kardex/filtros', {}, signal)

export function consultarKardex(filtro: FiltroKardex, despuesDe: number | undefined, signal: AbortSignal, porPagina?: number) {
  const parametros = new URLSearchParams(Object.entries(filtro).filter(([, valor]) => valor))
  if (despuesDe !== undefined) parametros.set('despuesDe', String(despuesDe))
  if (porPagina !== undefined) parametros.set('porPagina', String(porPagina))
  return apiFetch<{ saldoInicial: string; saldoCierre: string; movimientos: MovimientoKardex[]; siguiente: number | null; total: number }>(
    raiz + '/kardex?' + parametros, {}, signal)
}
