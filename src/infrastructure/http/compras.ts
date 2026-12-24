import { apiFetch } from './client'
import type { Proveedor } from './proveedores'
import type { AsignacionAdquisicion, RemanenteGeneral } from './adquisiciones'

interface DatosCompra {
  codigoGeneracion: string | null
  ambiente: string | null
  numeroControl: string | null
  fechaEmision: string
  moneda: string
  total: number
  totalExacto?: string
  condicionDocumentada?: string | null
}

export type DestinoCompra = 'inventario' | 'gasto'
export type OrigenCompra = 'json' | 'manual'
export type EstadoRecepcion = 'sin_clasificar' | 'no_requiere_recepcion' | 'por_recibir' | 'parcial' | 'recibida' | 'requiere_revision'

export interface LineaCompra {
  id?: number
  numero: number
  descripcion: string
  cantidad: number
  unidad?: string | null
  importe?: number | string | null
  importeExacto?: string | null
  destino?: DestinoCompra | null
  recibida?: number | null
  pendiente?: number | null
  asignaciones?: AsignacionAdquisicion[]
  general?: RemanenteGeneral
}

interface AjustesExactosCompra {
  impuestosExactos?: string | null
  descuentosExactos?: string | null
  cargosExactos?: string | null
}

export interface ResumenCompra extends AjustesExactosCompra {
  empresa: string
  proveedor: string | null
  tipo: string
  version: number | null
  origen?: OrigenCompra
  proveedorId?: number
  revisionEdicion?: number
  numeroDocumento?: string
  seriePeriodo?: string | null
  evidenciaDistincion?: string | null
  observacion?: string | null
  condicionDocumentada?: string | null
  impuestos?: number | string | null
  descuentos?: number | string | null
  cargos?: number | string | null
  estadoRecepcion?: EstadoRecepcion
  recepciones?: number[]
  datos: DatosCompra
  lineas: LineaCompra[]
}

export interface RevisionCompra extends ResumenCompra {
  comprobante: string | null
  requiereConfirmarReceptor: boolean
}

const ruta = '/api/compras'
type Pagina<T> = { items: T[]; total: number; page: number; pageSize: number }
export type FiltrosCompras = { buscar: string; desde: string; hasta: string; origen: string }
export interface FilaCompra {
  id: number
  proveedorId: number
  proveedor: string
  origen: OrigenCompra
  tipo: string
  numeroDocumento: string
  fechaEmision: string
  moneda: string
  total: number | string
  totalExacto?: string
  estadoRecepcion: EstadoRecepcion
}

export interface CapturaCompraManual {
  proveedorId: number
  tipo: string
  numeroDocumento: string
  fechaEmision: string
  moneda: string
  total: string
  condicionDocumentada?: string | null
  impuestos?: string
  descuentos?: string
  cargos?: string
  codigoGeneracion?: string
  seriePeriodo?: string
  evidenciaDistincion?: string
  lineas: { descripcion: string; cantidad: string; unidad: string; importe: string; destino: DestinoCompra }[]
}

export type DocumentoEdicionCompra = Pick<CapturaCompraManual, 'tipo' | 'numeroDocumento' | 'fechaEmision' | 'moneda' |
  'total' | 'impuestos' | 'descuentos' | 'cargos' | 'seriePeriodo' | 'evidenciaDistincion'>

export interface ImpactoEdicionCompra {
  ingresoId: number
  ingresoLineaId: number
  cantidad: number | string
  cantidadExacta?: string
  costoUnitarioExacto?: string
  producto?: string | null
  bodega?: string | null
  estante?: string | null
  lote?: string | null
  serie?: string | null
}

export interface LineaEdicionCompra {
  id: number
  numero: number
  destino: DestinoCompra | null
  estado: 'editable' | 'requiere_compensacion' | 'bloqueada'
  codigo?: string | null
  motivo?: string | null
  unidad?: string | null
  cantidadRecibida: number | string
  cantidadRecibidaExacta?: string
  puedeEditarDatos: boolean
  compensaciones: ImpactoEdicionCompra[]
}

export interface EstadoEdicionCompra {
  revision: string
  editable: boolean
  puedeEditarDocumento: boolean
  puedeEditarReferencia: boolean
  puedeEditarObservacion: boolean
  motivoBloqueoDocumento?: string | null
  observacion?: string | null
  lineas: LineaEdicionCompra[]
  historial: { id: number; fecha: string; actor: string; motivo: string; compensaciones: { ingresoLineaId: number; compraLineaId: number }[] }[]
}

export interface SolicitudEdicionCompra {
  revision: string
  clave: string
  motivo: string
  confirmarCompensacion: boolean
  observacion?: string
  documento?: DocumentoEdicionCompra
  lineas: ({ id: number; destino: DestinoCompra } & Partial<Pick<CapturaCompraManual['lineas'][number],
    'descripcion' | 'cantidad' | 'unidad' | 'importe'>>)[]
}

export interface RevisionCompraManual {
  comprobante: string
  empresa: string
  proveedor: string
  captura: Omit<CapturaCompraManual, 'total' | 'impuestos' | 'descuentos' | 'cargos' | 'lineas'> & AjustesExactosCompra & {
    total: number | string
    totalExacto?: string
    impuestos?: number | string | null
    descuentos?: number | string | null
    cargos?: number | string | null
    lineas: (Omit<CapturaCompraManual['lineas'][number], 'cantidad' | 'importe'> & {
      cantidad: number | string
      importe: number | string
      importeExacto?: string
    })[]
  }
}

export const listarCompras = (filtros: FiltrosCompras, page: number, pageSize: number, signal: AbortSignal) =>
  apiFetch<Pagina<FilaCompra>>(`${ruta}?` + new URLSearchParams({ ...filtros, page: String(page), pageSize: String(pageSize) }), {}, signal)

export const proveedoresCompra = (buscar: string, page: number, signal: AbortSignal) =>
  apiFetch<Pagina<Proveedor>>(`${ruta}/proveedores?` + new URLSearchParams({ buscar, page: String(page), pageSize: '25' }), {}, signal)

export const previsualizarCompra = (archivo: File) =>
  apiFetch<RevisionCompra>(ruta + '/previsualizar', { method: 'POST', body: archivo }, AbortSignal.timeout(20000))

export const confirmarCompra = (comprobante: string, confirmarReceptor: boolean, lineas: { numero: number; destino: DestinoCompra }[],
  evidenciaDistincion?: string) =>
  apiFetch<{ compraId: number }>(ruta + '/confirmar', {
    method: 'POST', body: JSON.stringify({ comprobante, confirmarReceptor, lineas, evidenciaDistincion }),
  }, AbortSignal.timeout(20000))

export const consultarCompra = (id: number, signal: AbortSignal) =>
  apiFetch<ResumenCompra>(ruta + '/' + id, {}, signal)

export const consultarEdicionCompra = (id: number, signal: AbortSignal) =>
  apiFetch<EstadoEdicionCompra>(`${ruta}/${id}/edicion`, {}, signal)

export const editarCompra = (id: number, captura: SolicitudEdicionCompra) =>
  apiFetch<{ compraId: number; revision: string; edicionId: number }>(`${ruta}/${id}/edicion`, {
    method: 'PUT', body: JSON.stringify(captura),
  }, AbortSignal.timeout(20000))

export const previsualizarCompraManual = (captura: CapturaCompraManual) =>
  apiFetch<RevisionCompraManual>(ruta + '/manual/previsualizar', {
    method: 'POST', body: JSON.stringify(captura),
  }, AbortSignal.timeout(20000))

export const confirmarCompraManual = (comprobante: string) =>
  apiFetch<{ compraId: number }>(ruta + '/manual/confirmar', {
    method: 'POST', body: JSON.stringify({ comprobante }),
  }, AbortSignal.timeout(20000))
