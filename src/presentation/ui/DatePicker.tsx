import { useId, type RefObject } from 'react'
import { Field } from './Field'
import { CalendarIcon } from './Icons'

/**
 * Selector de fecha (solo fecha, sin hora) basado en el control nativo.
 * Es accesible por teclado y usa el DatePicker del sistema en móviles.
 */
export function DatePicker({
  id,
  label,
  value,
  onChange,
  min,
  max,
  hint,
  error,
  disabled = false,
  required = false,
  inputRef,
}: {
  id?: string
  label: string
  value: string
  onChange: (value: string) => void
  min?: string
  max?: string
  hint?: string
  error?: string | null
  disabled?: boolean
  required?: boolean
  inputRef?: RefObject<HTMLInputElement | null>
}) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined

  return (
    <Field
      label={label}
      htmlFor={inputId}
      hint={hint}
      hintId={hint ? hintId : undefined}
      error={error}
      errorId={error ? errorId : undefined}
      required={required}
    >
      <div className="relative">
        <CalendarIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-soft" />
        <input
          ref={inputRef}
          id={inputId}
          type="date"
          value={value}
          min={min}
          max={max}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
          className="h-10 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-ink focus:border-navy/40 focus:outline-none disabled:bg-mist disabled:text-slate"
        />
      </div>
    </Field>
  )
}
