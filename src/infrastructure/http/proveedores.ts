import { apiFetch } from './client'
import type { CatalogosFiscales } from './empresas'

export interface AltaProveedor {
  tipoPersona: string
  nombre: string
  nombreComercial: string
  nit: string
  dui: string
  nrc: string
  actividad: string
  departamento: string
  municipio: string
  distrito: string
  complemento: string
  telefono: string
  correo: string
}

export interface Proveedor {
  id: number
  tipoPersona: string
  nombre: string
  nit: string | null
  dui: string | null
  nrc: string
  nombreComercial: string | null
  activo: boolean
  revision: number
  paisCodigo?: string | null
  identificacionExtranjera?: string | null
}

type CampoEditable = Exclude<keyof AltaProveedor, 'tipoPersona' | 'nit' | 'dui' | 'nrc'>
type FichaProveedor = Pick<AltaProveedor, CampoEditable>
export interface ProveedorDetalle {
  proveedor: Proveedor
  ficha: Omit<FichaProveedor, 'nombreComercial'> & { nombreComercial: string | null }
  actividadNombre: string
  departamentoNombre: string
  municipioNombre: string
  distritoNombre: string
}

const raiz = '/api/proveedores'

export const listarProveedores = (buscar: string, activo: string, page: number, pageSize: number, signal: AbortSignal) =>
  apiFetch<{ items: Proveedor[]; total: number; page: number; pageSize: number }>(
    raiz + '?' + new URLSearchParams({ buscar, page: String(page), pageSize: String(pageSize), ...(activo && { activo }) }), {}, signal)

export const consultarProveedor = (id: number, signal: AbortSignal) =>
  apiFetch<ProveedorDetalle>(raiz + '/' + id, {}, signal)

export const editarProveedor = ({ id, revision }: Proveedor, ficha: FichaProveedor | Pick<FichaProveedor, 'nombre'>) =>
  apiFetch<Proveedor>(raiz + '/' + id, { method: 'PUT', body: JSON.stringify({ ficha, revision }) })

export const cambiarEstadoProveedor = ({ id, activo, revision }: Proveedor) =>
  apiFetch<Proveedor>(`${raiz}/${id}/estado`, { method: 'PUT', body: JSON.stringify({ activo: !activo, revision }) })

export const catalogosProveedores = (signal: AbortSignal) =>
  apiFetch<CatalogosFiscales>(raiz + '/catalogos', {}, signal)

export const crearProveedor = (datos: AltaProveedor) =>
  apiFetch<Proveedor>(raiz, { method: 'POST', body: JSON.stringify(datos) })

export const paisesProveedores = (signal: AbortSignal) =>
  apiFetch<{ codigo: string; nombre: string }[]>(raiz + '/paises', {}, signal)

export const crearProveedorExtranjero = (datos: { paisCodigo: string; nombreLegal: string; identificacionExtranjera?: string }) =>
  apiFetch<Proveedor>(raiz, { method: 'POST', body: JSON.stringify(datos) }, AbortSignal.timeout(20000))

export interface PrevisualizacionProveedorJson {
  comprobante: string
  tipo: string
  version: number
  empresa: string
  requiereConfirmarReceptor: boolean
  identificadorEmisor: string
  existente: Proveedor | null
  ficha: { [K in keyof AltaProveedor]: string | null } | null
  revisarTerritorio: boolean
}

export const previsualizarProveedorJson = (archivo: File) =>
  apiFetch<PrevisualizacionProveedorJson>(raiz + '/json/previsualizar', { method: 'POST', body: archivo })

export const confirmarProveedorJson = (comprobante: string, confirmarReceptor: boolean, ficha?: AltaProveedor) =>
  apiFetch<{ proveedor: Proveedor; creado: boolean }>(raiz + '/json/confirmar',
    { method: 'POST', body: JSON.stringify({ comprobante, confirmarReceptor, ficha }) })
