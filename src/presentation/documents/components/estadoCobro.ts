import type { TonoEstado } from '../../ui/estados'
import type { PaymentCondition } from '../../../domain/payments/paymentTypes'

export type EstadoCobro = {
  texto: 'Sin saldo' | 'Sin condición' | 'Vencido' | 'Vence hoy' | 'Por vencer' | 'Pendiente'
  tono: TonoEstado
}

const hoyElSalvador = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/El_Salvador' }).format(new Date())

/** Estado de cobro derivado solo de saldo, condición y vencimiento del listado. */
export function estadoCobro(
  { saldo, condicionPago, fechaVencimiento }: {
    saldo?: number | null; condicionPago?: PaymentCondition | null; fechaVencimiento?: string | null
  },
  hoy = hoyElSalvador(),
): EstadoCobro | null {
  // Saldo cero puede venir de cobros o de notas de crédito: no se afirma «Cobrado».
  if (saldo != null && saldo <= 0) return { texto: 'Sin saldo', tono: 'correcto' }
  if (condicionPago === null) return { texto: 'Sin condición', tono: 'atencion' }
  if (saldo == null) return null
  const vence = condicionPago === 'CREDITO' ? fechaVencimiento?.slice(0, 10) : undefined
  if (!vence) return { texto: 'Pendiente', tono: 'proceso' }
  if (vence < hoy) return { texto: 'Vencido', tono: 'vencido' }
  if (vence === hoy) return { texto: 'Vence hoy', tono: 'atencion' }
  return { texto: 'Por vencer', tono: 'proceso' }
}

const fechaCobroTexto = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')

/** Qué falta en una venta y para cuándo, en una frase. */
export function pasoCobro(
  { saldo, condicionPago, fechaVencimiento, vencido }: {
    saldo: number; condicionPago?: PaymentCondition | null; fechaVencimiento?: string | null; vencido: boolean
  },
  hoy = hoyElSalvador(),
): { tono: TonoEstado; texto: string } {
  if (saldo <= 0) return { tono: 'correcto', texto: 'No queda saldo por cobrar.' }
  if (condicionPago === null) return { tono: 'atencion', texto: 'Asigna la condición de pago para poder registrar cobros.' }
  const vence = fechaVencimiento?.slice(0, 10)
  if (!vence) return { tono: vencido ? 'vencido' : 'proceso', texto: 'Falta registrar el cobro.' }
  const dias = Math.round((Date.parse(vence) - Date.parse(hoy)) / 86_400_000)
  const plazo = (n: number) => `${n} día${n === 1 ? '' : 's'}`
  if (vencido) return { tono: 'vencido', texto: `Venció el ${fechaCobroTexto(vence)}${dias < 0 ? `, hace ${plazo(-dias)}` : ''}.` }
  if (dias === 0) return { tono: 'atencion', texto: 'Vence hoy.' }
  return { tono: 'proceso', texto: `Vence el ${fechaCobroTexto(vence)}${dias > 0 ? `, en ${plazo(dias)}` : ''}.` }
}
