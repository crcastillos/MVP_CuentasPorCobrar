import { apiFetch } from './client'
export type PendienteConteo = { ingresoLineaId: number; origen: 'devolucion' | 'reintegro'; origenId: number; productoId: number; estanteId: number; unidad: string; lote: string | null; serie: string | null; caducidad: string | null; condicion: 'danada' | 'vencida'; pendiente: string; costoUnitario: string }
export type DetallePendiente = Omit<PendienteConteo, 'origen' | 'origenId' | 'condicion'> & { revision: string }
export const detallePendiente = (id: number, signal: AbortSignal) => apiFetch<DetallePendiente>(`/api/inventario/conteos-ajustes/pendientes/${id}`, {}, signal)
export const registrarBaja = (datos: { clave: string; revision: string; ingresoLineaId: number; accion: 'baja'; cantidad: string; motivo: string; responsable: string; evidencia: string; verificacionFisica: true }) =>
  apiFetch<{ id: number; repetido: boolean }>('/api/inventario/conteos-ajustes/disposiciones', { method: 'POST', body: JSON.stringify(datos) }, AbortSignal.timeout(20000))
export type LecturaEstante = import('../../presentation/inventario/ConteoCaptura').ConteoLectura
export const lecturaEstante = (id: number, s: AbortSignal) => apiFetch<LecturaEstante>(`/api/inventario/conteos-ajustes/estantes/${id}`, {}, s)
export const registrarConteo = (datos: import('../../presentation/inventario/ConteoCaptura').ConteoCapturaDatos & { clave: string }) => apiFetch<{id:number; repetido:boolean}>('/api/inventario/conteos-ajustes/conteos', {method:'POST',body:JSON.stringify(datos)}, AbortSignal.timeout(20000))
export const registrarDisposicion = (datos: {clave:string; revision:string; ingresoLineaId:number; accion:'baja'|'recuperacion'; cantidad:string; motivo:string; responsable:string; evidencia:string; verificacionFisica:true}) => apiFetch<{id:number; repetido:boolean}>('/api/inventario/conteos-ajustes/disposiciones',{method:'POST',body:JSON.stringify(datos)},AbortSignal.timeout(20000))
export type OperacionResumen = {id:number; tipo:string; fecha:string; confirmadoEnUtc:string; motivo:string; responsable:string; actorId:string; inversaDeId:number|null}
export type OperacionDetalle = OperacionResumen & {evidencia:string|null; estanteId:number; revisionInventario:string; conteos:{productoId:number; unidad:string; fisicoReferencia:string; contado:string|null; diferencia:string|null; estado:string}[]; lineas:{productoId:number; ingresoId:number; estanteId:number; codigo:string; nombre:string; fechaOrigen:string; ingresoLineaId:number; ingresoDerivadoLineaId:number|null; cantidad:string; unidad:string; lote:string|null; serie:string|null; caducidad:string|null; costoUnitario:string}[]}
const raiz = '/api/inventario/conteos-ajustes'
export const historialConteos = (pagina:number,tamano:number,filtros:Record<string,string>,s:AbortSignal) => apiFetch<{items:OperacionResumen[];total:number;pagina:number;tamano:number}>(raiz+'?'+new URLSearchParams({pagina:String(pagina),tamano:String(tamano),...filtros}),{},s)
export const detalleOperacion = (id:number,s:AbortSignal) => apiFetch<OperacionDetalle>(`${raiz}/${id}`,{},s)
export const invertirOperacion = (id:number,datos:{clave:string;revision:string;motivo:string;responsable:string;evidencia:string;verificacionFisica:true}) => apiFetch<{id:number;repetido:boolean}>(`${raiz}/${id}/inverso`,{method:'POST',body:JSON.stringify(datos)},AbortSignal.timeout(20000))
export const pendientesConteo = (pagina: number, tamano: number, filtros: Record<string,string>, signal: AbortSignal) => {
  const q = new URLSearchParams({ pagina: String(pagina), tamano: String(tamano), ...Object.fromEntries(Object.entries(filtros).filter(([,v])=>v)) })
  return apiFetch<{ items: PendienteConteo[]; total: number; pagina: number; tamano: number }>('/api/inventario/conteos-ajustes/pendientes?' + q, {}, signal)
}
