/**
 * Mensajes del sistema (shadcn): confirmaciones y errores en AlertDialog, éxitos en Sonner.
 * `Avisos` (montado una vez en la raíz) dibuja lo que se pide aquí.
 */
import { toast } from 'sonner'

export interface Aviso {
  id: number
  titulo: string
  texto: string
  accion: string
  /** Sin `cancelar` es un aviso de una sola acción. */
  cancelar?: string
  destructiva?: boolean
  pideMotivo?: boolean
  resolver: (respuesta: { confirmado: boolean; motivo: string }) => void
}

export interface AvisoSesion {
  id: number
  deadline: number
  continuar: () => void
  salir: () => void
}

interface Estado { aviso: Aviso | null; sesion: AvisoSesion | null }

let estado: Estado = { aviso: null, sesion: null }
let consecutivo = 0
const oyentes = new Set<() => void>()

function publicar(cambio: Partial<Estado>) {
  estado = { ...estado, ...cambio }
  oyentes.forEach(oyente => oyente())
}

export const leerAvisos = () => estado
export function suscribirAvisos(oyente: () => void) {
  oyentes.add(oyente)
  return () => { oyentes.delete(oyente) }
}

export function responderAviso(id: number, confirmado: boolean, motivo = '') {
  const aviso = estado.aviso
  if (aviso?.id !== id) return
  publicar({ aviso: null })
  aviso.resolver({ confirmado, motivo })
}

/** Solo hay un aviso a la vez: uno nuevo da por cancelado el anterior. */
function preguntar(datos: Omit<Aviso, 'id' | 'resolver'>) {
  if (estado.aviso) responderAviso(estado.aviso.id, false)
  return new Promise<{ confirmado: boolean; motivo: string }>(resolver => {
    publicar({ aviso: { ...datos, id: ++consecutivo, resolver } })
  })
}

export async function confirmarCambio(titulo: string, texto: string, accion: string, destructiva = false) {
  if (estado.sesion) return false
  return (await preguntar({ titulo, texto, accion, destructiva, cancelar: 'Cancelar' })).confirmado
}

export async function confirmarConMotivo(titulo: string, texto: string, accion: string): Promise<string | null> {
  if (estado.sesion) return null
  const { confirmado, motivo } = await preguntar({ titulo, texto, accion, destructiva: true, pideMotivo: true, cancelar: 'Cancelar' })
  return confirmado ? motivo.trim() || null : null
}

export function notificarFinanzas(texto: string, tipo: 'success' | 'error' = 'success') {
  if (estado.sesion) return
  if (tipo === 'success') toast.success('Operación guardada', { description: texto })
  else void preguntar({ titulo: 'No se completó la operación', texto, accion: 'Entendido', destructiva: true })
}

/** El aviso de sesión tiene prioridad: cancela cualquier pregunta abierta. */
export function abrirAvisoSesion(datos: Omit<AvisoSesion, 'id'>) {
  if (estado.aviso) responderAviso(estado.aviso.id, false)
  const id = ++consecutivo
  publicar({ sesion: { ...datos, id } })
  return () => { if (estado.sesion?.id === id) publicar({ sesion: null }) }
}
