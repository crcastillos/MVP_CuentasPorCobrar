export function OtpInput({
  id,
  value,
  onChange,
  disabled,
  className = '',
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  className?: string
}) {
  return (
    <input
      id={id}
      className={`w-full rounded-lg border border-line-strong bg-white px-3 py-2 text-center text-[20px] tracking-[0.6em] text-ink transition-colors focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/15 disabled:cursor-not-allowed disabled:bg-surface-soft disabled:text-slate ${className}`}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={8}
      placeholder="00000000"
      value={value}
      onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 8))}
      disabled={disabled}
    />
  )
}
