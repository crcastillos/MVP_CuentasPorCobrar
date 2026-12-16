import type { PaymentCondition } from '../../domain/payments/paymentTypes'
import { PAYMENT_CONDITION_DESCRIPTIONS, PAYMENT_CONDITION_LABELS } from './paymentTermsDisplay'
import { CashIcon, CreditCardIcon } from '../ui/Icons'
import { RadioGroup, RadioGroupItem } from '@/presentation/shadcn/ui/radio-group'

const OPTIONS: Array<{ value: PaymentCondition; icon: typeof CashIcon }> = [
  { value: 'CONTADO', icon: CashIcon },
  { value: 'CREDITO', icon: CreditCardIcon },
]

/** Selector de condición de pago: nunca preselecciona una opción. */
export function PaymentConditionSelector({
  value,
  onChange,
  disabled = false,
  error,
}: {
  value: PaymentCondition | null
  onChange: (value: PaymentCondition) => void
  disabled?: boolean
  error?: string | null
}) {
  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="text-xs font-medium uppercase tracking-[0.06em] text-slate">
        Condición de pago <span className="text-danger">*</span>
      </legend>

      <RadioGroup className="mt-2 grid-cols-1 sm:grid-cols-2" value={value ?? ''} disabled={disabled}
        aria-label="Condición de pago" aria-required="true" aria-invalid={error ? true : undefined}
        onValueChange={elegida => onChange(elegida as PaymentCondition)}>
        {OPTIONS.map(({ value: option, icon: Icon }) => {
          const active = value === option
          return (
            <label
              key={option}
              className={`flex cursor-pointer gap-2.5 rounded-xl border px-3 py-3 transition-colors focus-within:ring-2 focus-within:ring-ring/40 ${
                active
                  ? 'border-navy/45 bg-navy/[0.045] ring-1 ring-navy/10'
                  : 'border-line bg-white hover:border-sky-line hover:bg-surface-alt'
              } ${disabled ? 'cursor-not-allowed opacity-70' : ''}`}
            >
              <RadioGroupItem value={option} className="mt-0.5" />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-display text-[13px] font-semibold text-navy">
                  <Icon className="h-4 w-4 text-link" />
                  {PAYMENT_CONDITION_LABELS[option]}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-slate">
                  {PAYMENT_CONDITION_DESCRIPTIONS[option]}
                </span>
              </span>
            </label>
          )
        })}
      </RadioGroup>

      {error ? (
        <p role="alert" className="mt-1.5 text-xs leading-relaxed text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
