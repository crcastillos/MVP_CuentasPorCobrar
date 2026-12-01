import { normalizeIsoDate, parseIsoDate } from '../../domain/payments/paymentTerms'
import type { PaymentCondition } from '../../domain/payments/paymentTypes'

export const PAYMENT_CONDITION_LABELS: Record<PaymentCondition, string> = {
  CONTADO: 'Contado',
  CREDITO: 'Crédito',
}

export const PAYMENT_CONDITION_DESCRIPTIONS: Record<PaymentCondition, string> = {
  CONTADO: 'El documento se registra sin fecha de vencimiento. No implica registrar un pago.',
  CREDITO: 'El documento se registra con una fecha de vencimiento posterior a su emisión.',
}

export const PENDING_CONDITION_LABEL = 'Pendiente de asignación'

export function formatIsoDateShort(value?: string | null): string {
  const iso = normalizeIsoDate(value)
  if (!iso) return '—'
  const [year, month, day] = iso.split('-')
  return `${day}/${month}/${year}`
}

export function formatIsoDateLong(value?: string | null): string {
  const date = parseIsoDate(value)
  if (!date) return '—'

  try {
    return new Intl.DateTimeFormat('es-SV', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date)
  } catch {
    return formatIsoDateShort(value)
  }
}

export function formatWeekday(value?: string | null): string | null {
  const date = parseIsoDate(value)
  if (!date) return null

  try {
    return new Intl.DateTimeFormat('es-SV', { weekday: 'long', timeZone: 'UTC' }).format(date)
  } catch {
    return null
  }
}

/** Etiqueta compacta para listados y tarjetas. */
export function paymentTermsSummary(input: {
  condicionPago: PaymentCondition | null
  fechaVencimiento: string | null
  diasCredito: number | null
}): string {
  if (input.condicionPago === null) return PENDING_CONDITION_LABEL
  if (input.condicionPago === 'CONTADO') return 'Contado'

  const vencimiento = formatIsoDateShort(input.fechaVencimiento)
  const dias = input.diasCredito !== null ? `${input.diasCredito} día${input.diasCredito === 1 ? '' : 's'}` : null
  return dias ? `Crédito · vence ${vencimiento} (${dias})` : `Crédito · vence ${vencimiento}`
}
