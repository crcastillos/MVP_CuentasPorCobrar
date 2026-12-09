import { apiFetch } from './client'

export interface Producto {
  id: number
  nombre: string
  tipoItemCodigo: string
  tipoItemNombre: string
  tipoItemActivo: boolean
}

export interface Clasificacion {
  codigo: string
  nombre: string
}

const ruta = '/api/productos'
export const listarProductos = (signal: AbortSignal) => apiFetch<Producto[]>(ruta, {}, signal)
export const clasificacionesProductos = (signal: AbortSignal) =>
  apiFetch<Clasificacion[]>(ruta + '/clasificaciones', {}, signal)
export const guardarProducto = (datos: { nombre: string; tipoItemCodigo: string }, id?: number) =>
  apiFetch<Producto>(id === undefined ? ruta : ruta + '/' + id, {
    method: id === undefined ? 'POST' : 'PUT',
    body: JSON.stringify(datos),
  })
