import type { ReactNode } from 'react'

/** Label + hint + error accesibles para los controles del formulario. */
export function Field({
  label,
  htmlFor,
  hint,
  hintId,
  error,
  errorId,
  required = false,
  children,
}: {
  label: string
  htmlFor: string
  hint?: string
  hintId?: string
  error?: string | null
  errorId?: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-slate-soft">
        {label}
        {required ? <span className="ml-0.5 text-danger">*</span> : null}
      </label>
      {children}
      {hint ? (
        <p id={hintId} className="text-[11px] leading-relaxed text-slate">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-[11px] leading-relaxed text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}
