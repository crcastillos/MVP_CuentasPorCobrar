import type { PaymentCondition } from '../../domain/payments/paymentTypes'
import { Badge } from '../ui/Card'

/** Indicador visual reutilizable de la condición de pago registrada. */
export function PaymentConditionBadge({
  condition,
  className,
}: {
  condition: PaymentCondition | null | undefined
  className?: string
}) {
  if (condition === undefined) return null

  if (condition === null) {
    return (
      <Badge tone="warn" className={className}>
        Pendiente
      </Badge>
    )
  }

  return condition === 'CONTADO' ? (
    <Badge tone="teal" className={className}>
      Contado
    </Badge>
  ) : (
    <Badge tone="sky" className={className}>
      Crédito
    </Badge>
  )
}
