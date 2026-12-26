import { apiFetch } from './client'

export type TipoControl = 'NINGUNO' | 'SERIE' | 'LOTE' | 'SERVICIO' | 'KIT'

export interface Producto {
  id: number
  codigo: string
  nombre: string
  tipoItemCodigo: string
  tipoItemNombre: string
  tipoItemActivo: boolean
  tipoControlInventario: TipoControl | null
  unidadCodigo: string | null; unidadNombre: string | null; unidadActiva: boolean; unidadEditable: boolean
}

export interface Clasificacion {
  codigo: string
  nombre: string
}

const ruta = '/api/productos'
export const listarProductos = (buscar: string, signal: AbortSignal) =>
  apiFetch<Producto[]>(ruta + '?' + new URLSearchParams({ buscar }), {}, signal)
export const comprobarCodigoProducto = (codigo: string, signal: AbortSignal) =>
  apiFetch<{ existe: boolean }>(ruta + '/codigo-existe?' + new URLSearchParams({ codigo }), {}, signal)
export const clasificacionesProductos = (signal: AbortSignal) =>
  apiFetch<Clasificacion[]>(ruta + '/clasificaciones', {}, signal)
export const unidadesProductos = (signal: AbortSignal) => apiFetch<Clasificacion[]>(ruta + '/unidades', {}, signal)
export const guardarProducto = (datos: { codigo?: string; nombre: string; tipoItemCodigo: string; unidadCodigo?: string; tipoControlInventario?: TipoControl | null }, id?: number) =>
  apiFetch<Producto>(id === undefined ? ruta : ruta + '/' + id, {
    method: id === undefined ? 'POST' : 'PUT',
    body: JSON.stringify(datos),
  })
