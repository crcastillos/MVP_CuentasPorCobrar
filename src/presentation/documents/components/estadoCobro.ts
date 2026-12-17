import type { PaymentCondition } from '../../../domain/payments/paymentTypes'

export type EstadoCobro = {
  texto: 'Sin saldo' | 'Sin condición' | 'Vencido' | 'Vence hoy' | 'Por vencer' | 'Pendiente'
  variante: 'success' | 'warning' | 'destructive' | 'info'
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
  if (saldo != null && saldo <= 0) return { texto: 'Sin saldo', variante: 'success' }
  if (condicionPago === null) return { texto: 'Sin condición', variante: 'warning' }
  if (saldo == null) return null
  const vence = condicionPago === 'CREDITO' ? fechaVencimiento?.slice(0, 10) : undefined
  if (!vence) return { texto: 'Pendiente', variante: 'info' }
  if (vence < hoy) return { texto: 'Vencido', variante: 'destructive' }
  if (vence === hoy) return { texto: 'Vence hoy', variante: 'warning' }
  return { texto: 'Por vencer', variante: 'info' }
}
