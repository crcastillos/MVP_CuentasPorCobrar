import { useId } from 'react'
import type { PaymentCondition } from '../../domain/payments/paymentTypes'
import { PAYMENT_CONDITION_DESCRIPTIONS, PAYMENT_CONDITION_LABELS } from './paymentTermsDisplay'
import { CashIcon, CreditCardIcon } from '../ui/Icons'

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
  const groupName = useId()

  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-slate-soft">
        Condición de pago <span className="text-danger">*</span>
      </legend>

      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {OPTIONS.map(({ value: option, icon: Icon }) => {
          const active = value === option
          return (
            <label
              key={option}
              className={`flex cursor-pointer gap-2.5 rounded-xl border px-3 py-3 transition-colors focus-within:ring-2 focus-within:ring-sky/40 ${
                active
                  ? 'border-navy/45 bg-navy/[0.045] ring-1 ring-navy/10'
                  : 'border-line bg-white hover:border-line-strong hover:bg-[#fbfdff]'
              } ${disabled ? 'cursor-not-allowed opacity-70' : ''}`}
            >
              <input
                type="radio"
                name={groupName}
                value={option}
                checked={active}
                disabled={disabled}
                onChange={() => onChange(option)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-navy"
              />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-display text-[13px] font-semibold text-navy">
                  <Icon className="h-4 w-4 text-sky" />
                  {PAYMENT_CONDITION_LABELS[option]}
                </span>
                <span className="mt-1 block text-[11px] leading-relaxed text-slate">
                  {PAYMENT_CONDITION_DESCRIPTIONS[option]}
                </span>
              </span>
            </label>
          )
        })}
      </div>

      {error ? (
        <p role="alert" className="mt-1.5 text-[11px] leading-relaxed text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
