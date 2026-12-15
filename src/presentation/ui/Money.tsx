import { formatMoney } from '../../shared/format'

export function Money({ value, moneda, className = '' }: {
  value: number | string | null | undefined
  moneda?: string | null
  className?: string
}) {
  return <span className={`tabular-nums ${className}`}>{formatMoney(value, moneda)}</span>
}
