import type { PaymentCondition } from '../../domain/payments/paymentTypes'

export type PaymentConditionFilter = PaymentCondition | 'PENDIENTE'

/** Datos que viajan al backend al crear o asignar una condición de pago. */
export type PaymentTermsInput =
  | { condicionPago: 'CONTADO' }
  | { condicionPago: 'CREDITO'; modalidad: 'DIAS'; diasCredito: number }
  | { condicionPago: 'CREDITO'; modalidad: 'FECHA'; fechaVencimiento: string }

/** Condición registrada devuelta por el backend. */
export interface PaymentTermsInfo {
  documentoId: number
  condicionPago: PaymentCondition
  fechaEmision: string
  fechaVencimiento: string | null
  diasCredito: number | null
}

/** Campos de condición que acompañan al listado y al detalle de documentos. */
export interface PaymentTermsFields {
  condicionPago: PaymentCondition | null
  fechaVencimiento: string | null
  diasCredito: number | null
}
