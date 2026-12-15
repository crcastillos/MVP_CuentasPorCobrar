import { useEffect, useRef, useState } from 'react'
import Swal from 'sweetalert2'
import { ApiError } from '../../infrastructure/http/client'
import type { RetencionConsulta, SeleccionRetencion } from '../../infrastructure/http/cobros'
import { formatMoney } from '../../shared/format'
import { controlClassName } from '../ui/controls'

export const controlFinanciero = controlClassName
export const monto = (valor: number, moneda = 'USD') => formatMoney(valor, moneda)
export const centavos = (valor: number) => Math.round(valor * 100)
export const mensajeError = (error: unknown) => error instanceof Error ? error.message : 'No fue posible completar la operación.'
export const esConflicto = (error: unknown) => error instanceof ApiError && error.status === 409
export const seleccionVacia: SeleccionRetencion = {
  itemIds: [], revisionFiscalConfirmada: false, justificacion: null,
}

export function importeSeleccionado(consulta: RetencionConsulta | undefined, ids: number[]) {
  return (consulta?.items ?? []).reduce((total, item) =>
    ids.includes(item.id) ? total + centavos(item.importe ?? 0) : total, 0) / 100
}

const clases = {
  popup: 'finanzas-alerta',
  title: 'finanzas-alerta-titulo',
  htmlContainer: 'finanzas-alerta-texto',
  icon: 'finanzas-alerta-icono',
}

export async function confirmarCambio(titulo: string, texto: string, accion: string, destructiva = false) {
  if (Swal.getPopup()?.classList.contains('session-swal-popup')) return false
  const respuesta = await Swal.fire({
    titleText: titulo, text: texto, icon: destructiva ? 'warning' : 'info',
    showCancelButton: true, confirmButtonText: accion, cancelButtonText: 'Cancelar',
    focusCancel: destructiva,
    customClass: { ...clases, popup: `${clases.popup}${destructiva ? ' finanzas-alerta-destructiva' : ''}` },
    keydownListenerCapture: true,
  })
  return respuesta.isConfirmed
}

export async function confirmarConMotivo(titulo: string, texto: string, accion: string): Promise<string | null> {
  if (Swal.getPopup()?.classList.contains('session-swal-popup')) return null
  const respuesta = await Swal.fire<string>({
    titleText: titulo, text: texto, icon: 'warning',
    input: 'textarea', inputLabel: 'Motivo', inputAttributes: { maxlength: '500' },
    inputValidator: (valor) => valor.trim() ? undefined : 'Escribe el motivo de la operación.',
    showCancelButton: true, confirmButtonText: accion, cancelButtonText: 'Cancelar',
    customClass: { ...clases, popup: `${clases.popup} finanzas-alerta-destructiva` }, keydownListenerCapture: true,
  })
  return respuesta.isConfirmed ? respuesta.value?.trim() || null : null
}

export function notificarFinanzas(texto: string, tipo: 'success' | 'error' = 'success') {
  if (Swal.getPopup()?.classList.contains('session-swal-popup')) return
  void Swal.fire({
    titleText: tipo === 'success' ? 'Operación guardada' : 'No se completó la operación',
    text: texto, icon: tipo, confirmButtonText: 'Entendido', customClass: clases, keydownListenerCapture: true,
  })
}

export function useClaveOperacion() {
  const pendiente = useRef<{ firma: string; clave: string } | null>(null)
  return (datos: unknown) => {
    const firma = JSON.stringify(datos)
    if (pendiente.current?.firma !== firma) pendiente.current = { firma, clave: crypto.randomUUID() }
    return pendiente.current.clave
  }
}

export function useLecturaFinanciera<T>(leer: ((signal: AbortSignal) => Promise<T>) | null, clave?: string) {
  const [estado, setEstado] = useState<{
    data?: T; error?: string; lector: typeof leer; clave?: string; version: number
  } | null>(null)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (!leer) return
    const controller = new AbortController()
    void leer(controller.signal).then((data) => {
      if (!controller.signal.aborted) setEstado({ data, lector: leer, clave, version })
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setEstado((previo) => ({ ...previo, error: mensajeError(error), lector: leer, clave, version }))
    })
    return () => controller.abort()
  }, [leer, version, clave])
  const consultando = leer !== null && (estado?.lector !== leer || estado?.version !== version || estado?.clave !== clave)
  return { data: estado?.data, error: estado?.error, consultando, recargar: () => setVersion((v) => v + 1) }
}
