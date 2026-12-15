import { apiFetch } from './client'

interface PerfilEmpresa {
  id: number
  nit: string | null
  razonSocial: string
}

export interface AccesoCuenta {
  administracionInnovasal: boolean
  configuraciones: boolean
  legado: boolean
  carteraEmpresa: boolean
  soloRevisionPresupuestos: boolean
  presupuestos: boolean
  empresa: PerfilEmpresa | null
}

export interface EstadoInvitacion {
  email: string
  estado: 'aceptada' | 'vencida' | 'falloEnvio' | 'pendiente' | 'envioSinConfirmar'
  venceEnUtc: string
}

interface Empresa extends PerfilEmpresa {
  creadaEnUtc: string
  invitacion: EstadoInvitacion | null
  administradoresActuales: string[]
}

export interface AdministradorElegible {
  id: string | null
  email: string
  nombreCompleto: string | null
}

const raiz = '/api/administracion-innovasal/empresas'

export function consultarAccesoCuenta(signal: AbortSignal): Promise<AccesoCuenta> {
  return apiFetch('/api/users/me/acceso', {}, signal)
}

export function listarEmpresas(signal: AbortSignal): Promise<Empresa[]> {
  return apiFetch(raiz, {}, signal)
}

type AltaEmpresa = Record<string, string> & { administradorEmail: string }

export function previsualizarEmpresa(datos: AltaEmpresa): Promise<AdministradorElegible> {
  return apiFetch(raiz + '/previsualizar', { method: 'POST', body: JSON.stringify(datos) })
}

interface OpcionFiscal { codigo: string; nombre: string; departamento: string | null }

export interface CatalogosFiscales {
  tipos: OpcionFiscal[]
  actividades: OpcionFiscal[]
  departamentos: OpcionFiscal[]
  municipios: (OpcionFiscal & { distritos: string[] })[]
  distritos: OpcionFiscal[]
}

export function consultarCatalogosFiscales(signal: AbortSignal): Promise<CatalogosFiscales> {
  return apiFetch(raiz + '/catalogos-fiscales', {}, signal)
}

export function crearEmpresa(datos: AltaEmpresa, administradorId: string | null): Promise<Empresa> {
  return apiFetch(raiz, { method: 'POST', body: JSON.stringify({ ...datos, administradorId }) })
}

export function reenviarInvitacion(id: number): Promise<EstadoInvitacion> {
  return apiFetch(`${raiz}/${id}/invitacion/reenviar`, { method: 'POST' })
}

export function revisarInvitacion(accion: 'consultar' | 'aceptar', token: string, signal?: AbortSignal) {
  return apiFetch<{ email: string; empresa: string }>(`/api/invitaciones-administrador/${accion}`,
    { method: 'POST', body: JSON.stringify({ token }) }, signal)
}
