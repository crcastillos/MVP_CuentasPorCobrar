import { apiFetch } from './client'
import type { EstadoRecepcion, OrigenCompra } from './compras'
import type { AsignacionAdquisicion, DistribucionRecepcion, RemanenteGeneral } from './adquisiciones'

export interface ProductoIngreso { id: number; codigo: string; nombre: string; control: 'NINGUNO' | 'LOTE' | 'SERIE'; unidadCodigo: string | null; unidadNombre: string | null }
export interface EstanteIngreso { id: number; codigo: string; nombre: string | null; bodega: string }
export interface OpcionesIngreso {
  productos: ProductoIngreso[]
  estantes: EstanteIngreso[]
  paises: { codigo: string; nombre: string }[]
  compras: { id: number; tipo: string; numeroControl: string | null; numeroDocumento?: string; proveedor: string; fechaEmision: string;
    origen?: OrigenCompra; estadoRecepcion?: EstadoRecepcion;
    lineas: { id: number; numero: number; descripcion: string; cantidad?: number; unidad?: string | null;
      recibida?: number | null; pendiente?: number | null; asignaciones?: AsignacionAdquisicion[]; general?: RemanenteGeneral }[] }[]
  proveedores: { id: number; nombre: string }[]
}
export interface LineaIngreso {
  productoId: number; estanteId: number; cantidad: string; costoUnitario: string; compraLineaId?: number
  control: ProductoIngreso['control']; lote?: string; caducidad?: string; series?: string[]; paisCodigo?: string
  unidad?: string
  distribucion?: DistribucionRecepcion[]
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
  productoId: number; estanteId: number; codigo: string; producto: string; bodega: string; estante: string; cantidad: number; fisico?: string; pendienteDisposicion?: string; vencido?:string
}
export interface DetalleIngreso {
  id: number; ingresoId: number; fechaRecepcion: string; compraId: number | null; codigo: string; producto: string; bodega: string
  estante: string; cantidad: number; costoUnitario: string; compraLineaNumero?: number | null; lote: string | null; caducidad: string | null; serie: string | null; pais: string | null
  unidad?: string | null
  compensada?: boolean
}

interface IngresoRegistrado {
  id: number; fechaRecepcion: string; lineas: DetalleIngreso[]
  distribucion?: DistribucionRegistrada[]
  tipoDte: string | null; tipoDocumentoRespaldo: string | null; numeroDocumentoRespaldo: string | null
  proveedor: string | null; observacion: string | null
}

const raiz = '/api/inventario'

export interface ResumenIngreso {
  id: number; fechaRecepcion: string; compraId: number | null; proveedorNombre: string | null
  numeroDocumento: string | null; tipoDocumento: string | null; cantidadLineas: number
}
export interface FiltrosIngresos { fechaDesde: string; fechaHasta: string; buscar: string }
export function listarIngresos(filtros: FiltrosIngresos, pagina: number, tamano: number, signal: AbortSignal) {
  const parametros = new URLSearchParams({ ...filtros, pagina: String(pagina), tamano: String(tamano) })
  return apiFetch<{ items: ResumenIngreso[]; total: number; pagina: number; tamano: number }>(`${raiz}/ingresos?${parametros}`, {}, signal)
}

export interface LineaIngresoHistorico {
  id: number; producto: string; bodega: string; estante: string; cantidad: number; unidad: string | null
  costoUnitario: string | number; lote: string | null; serie: string | null
}
export interface IngresoHistorico {
  ingresoId: number; fechaRecepcion: string; tipoDocumentoRespaldo: string | null; numeroDocumentoRespaldo: string | null
  proveedor?: string | null
  coincidencia: 'exacta' | 'probable'; lineas: LineaIngresoHistorico[]
}
export interface AsignacionHistorica { ingresoLineaId: number; compraLineaId: number; unidad: string; distribucion?: DistribucionRecepcion[] }
export type AccionConciliacion = 'conciliar' | 'descartar' | 'corregir'
export interface DistribucionRegistrada extends DistribucionRecepcion {
  ingresoLineaId: number; referencia: string | null; numeroVersion: number | null
}
export interface RegistroConciliacion {
  id: number; ingresoId: number; actor: string; fecha: string; estado: string; activo?: boolean
  motivo: string | null; evidencia: string | null
  asignaciones: (Omit<AsignacionHistorica, 'distribucion'> & { cantidad?: number; activa?: boolean; distribucion?: DistribucionRegistrada[] })[]
}
export interface ConciliacionesCompra {
  candidatos: IngresoHistorico[]
  historial: RegistroConciliacion[]
  recepciones: { ingresoId: number; fechaRecepcion: string }[]
}
export interface CapturaConciliacion {
  clave: string; ingresoId: number; accion: AccionConciliacion
  asignaciones?: AsignacionHistorica[]; motivo?: string; evidencia?: string
}
const rutaConciliaciones = (compraId: number) => `${raiz}/compras/${compraId}/conciliaciones`
export const consultarConciliaciones = (compraId: number, signal: AbortSignal) =>
  apiFetch<ConciliacionesCompra>(rutaConciliaciones(compraId), {}, signal)
export const resolverConciliacion = (compraId: number, captura: CapturaConciliacion) =>
  apiFetch<{ id: number }>(rutaConciliaciones(compraId), {
    method: 'POST', body: JSON.stringify(captura),
  }, AbortSignal.timeout(20000))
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
type MovimientoKardex = Omit<DetalleIngreso, 'cantidad' | 'pais'> & {
  operacionInventarioId?: number | null; disponiblePorMovimientos?:string;
  cantidad: string; saldo: string; tipoMovimiento?: 'ingreso' | 'compensacion' | 'salida_interna' | 'descargo_venta' | 'devolucion_cliente' | 'reintegro_invalidacion' | 'recuperacion' | 'inverso_recuperacion' | 'ajuste_inventario'; reintegroId?: number | null; descargoReintegradoId?: number | null; documentoReintegradoId?: number | null; valeId?: number | null; documentoId?: number | null; devolucionId?: number | null; condicion?: string | null; disponible?: string | null; pendienteDisposicion?: string | null
}
export const filtrosKardex = (signal: AbortSignal) =>
  apiFetch<{ productos: OpcionKardex[]; bodegas: OpcionKardex[]; estantes: (OpcionKardex & { bodegaId: number })[] }>(
    raiz + '/kardex/filtros', {}, signal)

export function consultarKardex(filtro: FiltroKardex, despuesDe: number | undefined, signal: AbortSignal, porPagina?: number) {
  const parametros = new URLSearchParams(Object.entries(filtro).filter(([, valor]) => valor))
  if (despuesDe !== undefined) parametros.set('despuesDe', String(despuesDe))
  if (porPagina !== undefined) parametros.set('porPagina', String(porPagina))
  return apiFetch<{ saldoInicial: string; saldoCierre: string; disponibleOperativoActual: string; fechaDisponibilidadActual: string; movimientos: MovimientoKardex[]; siguiente: number | null; total: number }>(
    raiz + '/kardex?' + parametros, {}, signal)
}

export type OrigenSalidaInterna = {
  id: number; ingresoId: number; productoId: number; codigo: string; producto: string; estanteId: number;
  estante: string; bodega: string; fechaRecepcion: string; control: string; unidad: string | null;
  lote: string | null; caducidad: string | null; serie: string | null; costoUnitario: string; disponible: string
}
export type CapturaSalidaInterna = {
  clave: string; equipo: string; ordenTrabajo: string; motivo: string; responsable: string;
  lineas: { ingresoLineaId: number; cantidad: string }[]
}
type ValeSalidaInterna = Omit<CapturaSalidaInterna, 'clave' | 'lineas'> & {
  id: number; fecha: string; confirmadoPor: string | null;
  lineas: (Pick<OrigenSalidaInterna, 'codigo' | 'producto' | 'bodega' | 'estante' | 'costoUnitario' | 'unidad' | 'serie' | 'lote' | 'caducidad'>
    & { id: number; ingresoId: number; cantidad: string })[]
}
export const origenesSalidaInterna = (signal: AbortSignal) =>
  apiFetch<OrigenSalidaInterna[]>(raiz + '/salidas-internas/origenes', {}, signal)
export const guardarSalidaInterna = (captura: CapturaSalidaInterna) =>
  apiFetch<{ id: number }>(raiz + '/salidas-internas', { method: 'POST', body: JSON.stringify(captura) }, AbortSignal.timeout(20000))
export const consultarValeSalida = (id: number, signal: AbortSignal) =>
  apiFetch<ValeSalidaInterna>(raiz + '/salidas-internas/' + id, {}, signal)
