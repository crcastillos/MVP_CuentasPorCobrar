import { apiFetch } from './client'

export interface Pagina<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface ResumenFinanciero {
  ventaId: number | null
  totalAjustes?: number | string; ajustesPorConciliar?: number | string; excedentePorConciliar?: number | string
  dteInvalidado?: boolean
  saldoPorConciliar?: number | string | null
  anticipo?: AnticipoCuenta | null
  documentoId: number
  revision: number
  totalPagar: number
  moneda: string
  totalCobrado: number
  totalRetenido: number
  totalNotas: number
  saldo: number
  retencionFiscal: number
  ultimoPagoUtc: string | null
  ultimoPagoDesfase: number | null
  condicionPago: 'CONTADO' | 'CREDITO' | null
  fechaVencimiento: string | null
  estado: 'PENDIENTE' | 'PARCIAL' | 'LIQUIDADO'
  vencido: boolean
  tieneRetencion: boolean
}

export interface AnticipoCuenta {
  id: number
  revision: string
  estado: string
  importe: string
  fechaPago: string
  referencia: string
  motivo: string | null
  cobroId: number | null
}

export const aplicarAnticipo = (id: number, datos: { clave: string; revision: number; anticipoId: number; revisionAnticipo: string; justificacion: string | null }) =>
  enviar<ResultadoFinanciero>(`${raiz(id)}/cobros/anticipo`, 'POST', datos)
export const retirarAnticipo = (id: number, datos: { clave: string; revision: number; anticipoId: number; motivo: string }) =>
  enviar<ResultadoFinanciero>(`${raiz(id)}/cobros/anticipo/retiro`, 'POST', datos)
export const vincularAnticipo = (id: number, datos: { clave: string; revision: number; anticipoId: number; revisionAnticipo: string; cobroId: number; evidencia: string; motivo: string }) =>
  enviar<ResultadoFinanciero>(`${raiz(id)}/cobros/anticipo/vinculo-historico`, 'POST', datos)
export const corregirVinculoAnticipo = (id: number, datos: { clave: string; revision: number; anticipoId: number; motivo: string }) =>
  enviar<ResultadoFinanciero>(`${raiz(id)}/cobros/anticipo/correccion-vinculo`, 'POST', datos)

export interface Cobro {
  anticipoId?: number | null
  fechaPagoAnticipo?: string | null
  id: number
  formaPagoId: number
  formaCodigo: string
  formaNombre: string
  institucionBancariaId: number | null
  institucionBancaria: string | null
  cuentaOrigen: string | null
  importe: number
  fechaUtc: string
  desfaseMinutos: number
  zonaHoraria: string
  referencia: string | null
  otroMedio: string | null
  comentario: string | null
  anuladoEn: string | null
  anuladoPor: string | null
  motivoAnulacion: string | null
  formaActiva: boolean
  banco: FormaCobro['banco']
  referenciaObligatoria: boolean
  otroMedioObligatorio: boolean
  cuentaOrigenObligatoria: boolean
}

export interface FormaCobro {
  id: number
  codigo: string
  nombre: string
  activo: boolean
  banco: 'noAplica' | 'opcional' | 'obligatorio'
  referenciaObligatoria: boolean
  otroMedioObligatorio: boolean
  cuentaOrigenObligatoria: boolean
}

export interface BancoCobro {
  id: number
  nombre: string
  activo: boolean
  enUso: boolean
}

export interface CatalogosCobros { formas: FormaCobro[]; bancos: BancoCobro[] }

export interface ItemRetencion {
  id: number
  numero: number
  descripcion: string
  cantidad: number
  ventaGravada: number
  base: number | null
  tasa: number
  importe: number | null
  motivoNoElegible: string | null
}

export interface RetencionConsulta {
  revision: number
  retencionFiscal: number
  total: number
  seleccion: number[]
  items: ItemRetencion[]
}

export interface SeleccionRetencion {
  itemIds: number[]
  revisionFiscalConfirmada: boolean
  justificacion: string | null
}

export interface NotaCredito {
  notaId: number
  numeroControl: string
  codigoGeneracion: string
  fecha: string
  importe: number
  documentoId: number | null
  ccfNumeroControl: string | null
  revision: number | null
  saldo: number | null
  estado: 'PENDIENTE' | 'APLICADA' | 'RETIRADA'
  motivo: string | null
  retiradaEn: string | null
  motivoRetiro: string | null
}

export interface Auditoria {
  revision: number
  operacion: string
  usuarioId: string
  fechaUtc: string
  motivo: string | null
  antes: unknown
  despues: unknown
}

export interface ResultadoFinanciero { resumen: ResumenFinanciero; cobroId: number | null; repetido: boolean }

export interface GuardarCobro {
  motivo?: string
  justificacion?: string
  formaPagoId: number
  institucionBancariaId: number | null
  cuentaOrigen: string | null
  importe: number
  fecha: string
  zonaHoraria: string
  referencia: string | null
  otroMedio: string | null
  comentario: string | null
  retencion: SeleccionRetencion | null
}

const raiz = (id: number) => `/api/dte/${id}`
const rutaCatalogos = '/api/catalogos/cobros'
type FiltroFinanciero = { buscar: string; estado: string }
const pagina = (page: number, pageSize: number, filtro?: FiltroFinanciero) => {
  const parametros = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
  if (filtro?.buscar.trim()) parametros.set('buscar', filtro.buscar.trim())
  if (filtro?.estado) parametros.set('estado', filtro.estado)
  return '?' + parametros
}

function enviar<T>(path: string, method: string, data?: unknown, signal?: AbortSignal) {
  return apiFetch<T>(path, { method, body: data === undefined ? undefined : JSON.stringify(data) }, signal)
}

export const resumenFinanciero = (id: number, signal?: AbortSignal) =>
  apiFetch<ResumenFinanciero>(`${raiz(id)}/cobros/resumen`, {}, signal)
export const listarCobros = (id: number, page: number, size: number, signal?: AbortSignal, filtro?: FiltroFinanciero) =>
  apiFetch<Pagina<Cobro>>(`${raiz(id)}/cobros${pagina(page, size, filtro)}`, {}, signal)
export const listarNotas = (id: number, page: number, size: number, signal?: AbortSignal, filtro?: FiltroFinanciero) =>
  apiFetch<Pagina<NotaCredito>>(`${raiz(id)}/notas-credito${pagina(page, size, filtro)}`, {}, signal)
export const listarAuditoria = (id: number, page: number, size: number, signal?: AbortSignal, filtro?: FiltroFinanciero) =>
  apiFetch<Pagina<Auditoria>>(`${raiz(id)}/auditoria-financiera${pagina(page, size, filtro)}`, {}, signal)
export const notaCredito = (id: number, signal?: AbortSignal) =>
  apiFetch<NotaCredito>(`${raiz(id)}/aplicacion`, {}, signal)
export const retencionDocumento = (id: number, signal?: AbortSignal) =>
  apiFetch<RetencionConsulta>(`${raiz(id)}/retencion`, {}, signal)
export const previsualizarRetencion = (id: number, itemIds: number[], signal?: AbortSignal) =>
  enviar<RetencionConsulta>(`${raiz(id)}/retencion/previsualizacion`, 'POST', { itemIds }, signal)
export const catalogosCobros = (administracion = false, signal?: AbortSignal) =>
  apiFetch<CatalogosCobros>(`${rutaCatalogos}${administracion ? '/administracion' : ''}`, {}, signal)

export const guardarCobro = (id: number, cobroId: number | undefined, revision: number, clave: string, data: GuardarCobro) =>
  enviar<ResultadoFinanciero>(`${raiz(id)}/cobros${cobroId === undefined ? '' : `/${cobroId}`}`,
    cobroId === undefined ? 'POST' : 'PUT', { ...data, revision, clave })
export const anularCobro = (id: number, cobroId: number, revision: number, clave: string, motivo: string) =>
  enviar<ResultadoFinanciero>(`${raiz(id)}/cobros/${cobroId}/anulacion`, 'POST', { revision, clave, motivo })
export const registrarRetencion = (id: number, revision: number, clave: string, seleccion: SeleccionRetencion) =>
  enviar<ResultadoFinanciero>(`${raiz(id)}/retencion`, 'POST', { revision, clave, seleccion })
export const corregirRetencion = (id: number, revision: number, clave: string, seleccion: SeleccionRetencion, motivo: string) =>
  enviar<ResultadoFinanciero>(`${raiz(id)}/retencion`, 'PUT', { revision, clave, seleccion, motivo })
export const mutarNota = (id: number, revision: number, clave: string, accion: 'aplicar' | 'retirar', motivo?: string) =>
  enviar<ResultadoFinanciero>(`${raiz(id)}/aplicacion`, 'PUT', { revision, clave, accion, motivo })

export const cambiarForma = (id: number, activo: boolean) =>
  enviar<void>(`${rutaCatalogos}/formas/${id}/disponibilidad`, 'PUT', { activo })
export const guardarBanco = (id: number | undefined, nombre: string, activo: boolean) =>
  enviar<BancoCobro>(`${rutaCatalogos}/bancos${id === undefined ? '' : `/${id}`}`,
    id === undefined ? 'POST' : 'PUT', { nombre, activo })
export const eliminarBanco = (id: number) => enviar<void>(`${rutaCatalogos}/bancos/${id}`, 'DELETE')
