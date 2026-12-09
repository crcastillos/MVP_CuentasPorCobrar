import { apiFetch } from './client'

export interface Bodega {
  id: number
  codigo: string
  nombre: string
  activo: boolean
}

export interface Estante extends Omit<Bodega, 'nombre'> {
  nombre: string | null
  operativo: boolean
}

const base = '/api/bodegas'
export const listarBodegas = (signal: AbortSignal) => apiFetch<Bodega[]>(base, {}, signal)
export const listarEstantes = (bodegaId: number, signal: AbortSignal, operativos = false) =>
  apiFetch<Estante[]>(`${base}/${bodegaId}/estantes?operativos=${operativos}`, {}, signal)

export function guardarUbicacion(bodegaId: number | undefined, id: number | undefined, nombre: string, codigo: string) {
  const ruta = bodegaId === undefined ? base : `${base}/${bodegaId}/estantes`
  return apiFetch<Bodega | Estante>(id === undefined ? ruta : `${ruta}/${id}`, {
    method: id === undefined ? 'POST' : 'PUT',
    body: JSON.stringify(id === undefined ? { codigo, nombre } : { nombre }),
  })
}

export function estadoUbicacion(bodegaId: number | undefined, id: number, activo: boolean) {
  const ruta = bodegaId === undefined ? base : `${base}/${bodegaId}/estantes`
  return apiFetch<Bodega | Estante>(`${ruta}/${id}/estado`, { method: 'PUT', body: JSON.stringify({ activo }) })
}
