import { apiFetch } from './client'

export interface CatalogoMaestro {
  codigo: string
  titulo: string
  descripcion: string
  territorial: boolean
}

export interface RegistroCatalogo {
  codigo: string
  nombre: string
  activo: boolean
  departamento: string | null
}

export interface DetalleCatalogoMaestro {
  registros: RegistroCatalogo[]
  departamentos: RegistroCatalogo[]
}

export interface RegistroCatalogoGestion extends RegistroCatalogo {
  motivoBloqueo: string | null
}

export interface ArchivoCatalogo {
  archivo: string
  contenido: string
}

export interface FilaCatalogo {
  linea: number
  codigo: string
  nombre: string
  departamento: string | null
  estado: 'nuevo' | 'actualizar' | 'sinCambios' | 'pendiente'
}

interface VistaPreviaCatalogo {
  filas: FilaCatalogo[]
  omitidas: number
}

interface ResultadoImportacion {
  nuevos: number
  actualizados: number
  sinCambios: number
  omitidos: number
}

const raiz = '/api/catalogos/maestros'

function enviar<T>(ruta: string, method: 'POST' | 'PUT', data: unknown) {
  return apiFetch<T>(`${raiz}/${ruta}`, { method, body: JSON.stringify(data) })
}

export const listarCatalogosMaestros = (signal?: AbortSignal) =>
  apiFetch<CatalogoMaestro[]>(raiz, {}, signal)

export const detalleCatalogoMaestro = (codigo: string, signal?: AbortSignal) =>
  apiFetch<DetalleCatalogoMaestro>(`${raiz}/${codigo}`, {}, signal)

export const gestionCatalogoMaestro = (codigo: string, signal?: AbortSignal) =>
  apiFetch<{ registros: RegistroCatalogoGestion[]; departamentos: RegistroCatalogo[] }>(`${raiz}/${codigo}/gestion`, {}, signal)

export const editarEncabezadoCatalogo = (codigo: string, titulo: string, descripcion: string) =>
  enviar<CatalogoMaestro>(`${codigo}/encabezado`, 'PUT', { titulo, descripcion })

export const crearRegistroCatalogo = (catalogo: string, codigo: string, nombre: string, departamento: string | null) =>
  enviar<RegistroCatalogo>(`${catalogo}/registros`, 'POST', { codigo, nombre, departamento })

function rutaRegistro(catalogo: string, registro: RegistroCatalogo) {
  const departamento = registro.departamento === null ? '' : `?${new URLSearchParams({ departamento: registro.departamento })}`
  return `${catalogo}/registros/${encodeURIComponent(registro.codigo)}${departamento}`
}

export const editarRegistroCatalogo = (catalogo: string, registro: RegistroCatalogo, nombre: string, activo: boolean) =>
  enviar<RegistroCatalogo>(rutaRegistro(catalogo, registro), 'PUT', { nombre, activo })

export const eliminarRegistroCatalogo = (catalogo: string, registro: RegistroCatalogo) =>
  apiFetch<void>(`${raiz}/${rutaRegistro(catalogo, registro)}`, { method: 'DELETE' })

export const previsualizarCatalogo = (codigo: string, archivo: ArchivoCatalogo, departamentos: Record<number, string>) =>
  enviar<VistaPreviaCatalogo>(`${codigo}/importacion/previsualizacion`, 'POST', { ...archivo, departamentos })

export const importarCatalogo = (codigo: string, archivo: ArchivoCatalogo, departamentos: Record<number, string>) =>
  enviar<ResultadoImportacion>(`${codigo}/importacion`, 'POST', { ...archivo, departamentos })
