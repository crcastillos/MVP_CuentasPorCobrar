import { apiFetch } from './client'

export type TipoPresupuesto = '' | '01' | '03'
export type EstadoPresupuesto = 'borrador' | 'enRevision' | 'observado' | 'aprobado' | 'rechazado'
export type AccionPresupuesto = 'enviar' | 'aprobar' | 'observar' | 'rechazar' | 'comentar' | 'versionar'
type VersionPresupuesto = { id: number; numeroVersion: number; estado: EstadoPresupuesto }
export type BloqueComentario = { formato: 'texto' | 'vineta' | 'numero'; segmentos: { texto: string; negrita: boolean }[] }
export type OpcionPresupuesto = { id: number; nombre: string; codigo?: string }
export type ProductoPresupuesto = OpcionPresupuesto & { tipoItemCodigo: string; saldo: string | null }
export type CapturaPresupuesto = {
  claveCreacion: string; revision?: string; tipo: TipoPresupuesto; clienteId: number; validoHasta: string | null
  comentarios: BloqueComentario[]
  lineas: { productoId: number | null; cantidad: string | null; precioUnitario: string | null; comentario: string }[]
}
export type DetallePresupuesto = Omit<CapturaPresupuesto, 'clienteId' | 'lineas'> & {
  id: number; cliente: OpcionPresupuesto
  subtotal: string; iva: string; total: string
  flujo: VersionPresupuesto & {
    referencia: number; actualId: number; vencido: boolean; puedeDecidir: boolean; soloRevision: boolean
    aprobadaVigente: VersionPresupuesto | null; versiones: VersionPresupuesto[]
    historial: { id: number; accion: AccionPresupuesto | 'editar'; texto: string | null; fecha: string; actor: string | null; numeroVersion: number }[]
  }
  lineas: (CapturaPresupuesto['lineas'][number] & {
    codigo: string | null; nombre: string | null; tipoItemCodigo: string | null; saldo: string | null
    subtotal: string; iva: string; total: string
  })[]
}
const raiz = '/api/presupuestos'
export type DocumentoPresupuesto = {
  id: number; referencia: number; numeroVersion: number; estado: EstadoPresupuesto; tipo: '01' | '03'
  fechaCreacion: string
  validoHasta: string | null; vencido: boolean; uso: 'interno' | 'comercial' | 'vencido' | 'sustituido'
  cliente: { nombre: string; domicilio: string | null; correo: string | null; telefono: string | null }
  comentarios: BloqueComentario[]
  subtotal: string; iva: string | null; total: string; notaRedondeo: boolean
  lineas: { codigo: string | null; nombre: string | null; comentario: string
    cantidad: string | null; precioUnitario: string | null; importe: string }[]
}
export const documentoPresupuesto = (id: number, signal: AbortSignal) =>
  apiFetch<DocumentoPresupuesto>(`${raiz}/${id}/documento`, { cache: 'no-store' }, signal)

export const listarPresupuestos = (pagina: number, tamano: number, buscar: string, estado: string, signal: AbortSignal) =>
  apiFetch<{ pagina: number; tamano: number; total: number; conteos?: Partial<Record<EstadoPresupuesto, number>>; items: {
    id: number; tipo: TipoPresupuesto; cliente: string; actualizadoEn: string; validoHasta: string | null; total: string
    referencia: number; numeroVersion: number; estado: EstadoPresupuesto; vencido: boolean
  }[] }>(`${raiz}?${new URLSearchParams({ pagina: String(pagina), tamano: String(tamano), buscar, estado })}`, {}, signal)
export const buscarOpcionPresupuesto = (recurso: 'clientes' | 'productos', buscar: string, signal: AbortSignal) =>
  apiFetch<OpcionPresupuesto[]>(`${raiz}/${recurso}?${new URLSearchParams({ buscar })}`, {}, signal)
export const productoPresupuesto = (id: string, signal: AbortSignal) => apiFetch<ProductoPresupuesto>(`${raiz}/productos/${id}`, {}, signal)
export const detallePresupuesto = (id: number, signal: AbortSignal) => apiFetch<DetallePresupuesto>(`${raiz}/${id}`, {}, signal)
export const guardarPresupuesto = (id: number | undefined, datos: CapturaPresupuesto) =>
  apiFetch<{ id: number }>(id ? `${raiz}/${id}` : raiz, { method: id ? 'PUT' : 'POST', body: JSON.stringify(datos) }, AbortSignal.timeout(20000))
export const actuarPresupuesto = (id: number, datos: { clave: string; revision?: string; accion: AccionPresupuesto; texto?: string }) =>
  apiFetch<{ id: number }>(`${raiz}/${id}/acciones`, { method: 'POST', body: JSON.stringify(datos) }, AbortSignal.timeout(20000))
