export function OtpInput({
  id,
  value,
  onChange,
  disabled,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  return (
    <input
      id={id}
      className="w-full rounded-lg border border-line px-3 py-2 text-center font-mono text-[20px] tracking-[0.6em] text-ink focus:border-navy/40 focus:outline-none"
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
