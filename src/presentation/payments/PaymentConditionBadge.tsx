import type { PaymentCondition } from '../../domain/payments/paymentTypes'
import { Badge } from '../ui/Card'
import { AlertIcon } from '../ui/Icons'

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
        <AlertIcon className="size-3.5 shrink-0" />
        Pendiente
      </Badge>
    )
  }

  return condition === 'CONTADO' ? (
    <Badge tone="neutral" className={className}>
      Contado
    </Badge>
  ) : (
    <Badge tone="sky" className={className}>
      Crédito
    </Badge>
  )
}
