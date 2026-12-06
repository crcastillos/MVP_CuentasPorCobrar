import { useId, type RefObject } from 'react'
import { Field } from '../ui/Field'
import { CalendarIcon } from '../ui/Icons'
import { formatIsoDateLong } from './paymentTermsDisplay'

/** Entrada de días de crédito: solo admite enteros positivos y muestra el vencimiento calculado. */
export function CreditDaysInput({
  value,
  onChange,
  dueDate,
  error,
  disabled = false,
  inputRef,
}: {
  value: string
  onChange: (value: string) => void
  dueDate: string | null
  error?: string | null
  disabled?: boolean
  inputRef?: RefObject<HTMLInputElement | null>
}) {
  const inputId = useId()
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const describedBy = [hintId, error ? errorId : null].filter(Boolean).join(' ')

  return (
    <div className="space-y-2">
      <Field
        label="Días de crédito"
        htmlFor={inputId}
        hint="Solo números enteros positivos. Se suman a la fecha de emisión del documento."
        hintId={hintId}
        error={error}
        errorId={error ? errorId : undefined}
        required
      >
        <div className="relative">
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            maxLength={6}
            value={value}
            disabled={disabled}
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            placeholder="Ej. 30"
            onChange={(event) => onChange(event.target.value)}
            className="h-10 w-full rounded-lg border border-line bg-white px-3 pr-16 text-[13px] text-ink tabular-nums focus:border-navy/40 focus:outline-none disabled:bg-mist disabled:text-slate"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11.5px] font-medium text-slate">
            días
          </span>
        </div>
      </Field>

      {dueDate ? (
        <p className="flex items-center gap-1.5 rounded-lg border border-line bg-[#f8fbff] px-3 py-2 text-[11.5px] text-slate">
          <CalendarIcon className="h-4 w-4 shrink-0 text-link" />
          <span>
            Fecha de vencimiento calculada:{' '}
            <strong className="font-medium text-navy">{formatIsoDateLong(dueDate)}</strong>
          </span>
        </p>
      ) : null}
    </div>
  )
}
