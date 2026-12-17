import { apiFetch } from './client'
import type { Pagina } from './cobros'
import type { TotalSaldo } from './dte'

export interface DatosCliente {
  nombre: string | null
  nombreComercial: string | null
  tipoDocumento: string | null
  numeroDocumento: string | null
  nrc: string | null
  actividad: string | null
  pais: string | null
  tipoPersona: string | null
  domicilioFiscal: string | null
  departamento: string | null
  municipio: string | null
  distrito: string | null
  complemento: string | null
  telefono: string | null
  correo: string | null
}
export interface Cliente { id: number; activo: boolean; datos: DatosCliente }
export interface ClienteVenta {
  tipoDte: string
  datos: DatosCliente
  existe: boolean
  coincidencias: { id: number; nombre: string; activo: boolean; identificacion: boolean; nrc: boolean }[]
}

const raiz = '/api/clientes'
function enviar<T>(ruta: string, method: 'POST' | 'PUT', datos: unknown) {
  return apiFetch<T>(raiz + ruta, { method, body: JSON.stringify(datos) })
}
export function listarClientes(buscar: string, activo: string, page: number, pageSize: number, signal: AbortSignal) {
  const parametros = new URLSearchParams({ buscar, page: String(page), pageSize: String(pageSize) })
  if (activo) parametros.set('activo', activo)
  return apiFetch<Pagina<Cliente>>(`${raiz}?${parametros}`, {}, signal)
}
export const guardarCliente = (id: number | undefined, datos: DatosCliente, documentoId?: number) =>
  enviar<Cliente>(id ? `/${id}` : '', id ? 'PUT' : 'POST', { datos, documentoId })
export const carteraCliente = (id: number, signal: AbortSignal) =>
  apiFetch<{ fechaCorte: string; totales: TotalSaldo[] }>(`${raiz}/${id}/cartera`, {}, signal)
export const cambiarEstadoCliente = (id: number, activo: boolean) =>
  enviar<Cliente>(`/${id}/estado`, 'PUT', { activo })
export const receptorDeVenta = (id: number, signal?: AbortSignal) =>
  apiFetch<ClienteVenta>(`${raiz}/ventas/${id}`, {}, signal)
export const ventasSinCliente = (ids: number[], signal: AbortSignal) =>
  apiFetch<number[]>(`${raiz}/ventas/sin-cliente`, { method: 'POST', body: JSON.stringify({ ids }) }, signal)
export const revisarClienteVenta = (id: number, datos: DatosCliente) =>
  enviar<ClienteVenta>(`/ventas/${id}/coincidencias`, 'POST', datos)
export const distritosDeMunicipio = (departamento: string, municipio: string, signal: AbortSignal) =>
  apiFetch<string[]>(`${raiz}/distritos/${encodeURIComponent(departamento)}/${encodeURIComponent(municipio)}`, {}, signal)
