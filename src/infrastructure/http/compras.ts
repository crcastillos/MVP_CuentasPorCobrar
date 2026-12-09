import { apiFetch } from './client'

interface DatosCompra {
  codigoGeneracion: string
  ambiente: string
  numeroControl: string
  fechaEmision: string
  moneda: string
  total: number
}

export interface ResumenCompra {
  empresa: string
  proveedor: string | null
  tipo: string
  version: number
  datos: DatosCompra
}

export interface RevisionCompra extends ResumenCompra {
  comprobante: string | null
  requiereConfirmarReceptor: boolean
}

const ruta = '/api/compras'

export const previsualizarCompra = (archivo: File) =>
  apiFetch<RevisionCompra>(ruta + '/previsualizar', { method: 'POST', body: archivo }, AbortSignal.timeout(20000))

export const confirmarCompra = (comprobante: string, confirmarReceptor: boolean) =>
  apiFetch<{ compraId: number }>(ruta + '/confirmar', {
    method: 'POST', body: JSON.stringify({ comprobante, confirmarReceptor }),
  }, AbortSignal.timeout(20000))

export const consultarCompra = (id: number) =>
  apiFetch<ResumenCompra>(ruta + '/' + id, {}, AbortSignal.timeout(15000))
