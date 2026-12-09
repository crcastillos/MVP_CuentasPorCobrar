import { apiFetch } from './client'

export type TipoControl = 'NINGUNO' | 'SERIE' | 'LOTE' | 'SERVICIO' | 'KIT'

export interface Producto {
  id: number
  nombre: string
  tipoItemCodigo: string
  tipoItemNombre: string
  tipoItemActivo: boolean
  tipoControlInventario: TipoControl | null
}

export interface Clasificacion {
  codigo: string
  nombre: string
}

const ruta = '/api/productos'
export const listarProductos = (signal: AbortSignal) => apiFetch<Producto[]>(ruta, {}, signal)
export const clasificacionesProductos = (signal: AbortSignal) =>
  apiFetch<Clasificacion[]>(ruta + '/clasificaciones', {}, signal)
export const guardarProducto = (datos: { nombre: string; tipoItemCodigo: string; tipoControlInventario?: TipoControl | null }, id?: number) =>
  apiFetch<Producto>(id === undefined ? ruta : ruta + '/' + id, {
    method: id === undefined ? 'POST' : 'PUT',
    body: JSON.stringify(datos),
  })
