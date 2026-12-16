import { InputOTP } from '@/presentation/shadcn/ui/input-otp'
import { cn } from '@/presentation/shadcn/utils'

const normalizarCodigo = (texto: string) => texto.replace(/\D/g, '').slice(0, 8)

/** Código de 8 dígitos (shadcn InputOTP) con una casilla por dígito. */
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
    <InputOTP
      id={id}
      value={value}
      onChange={texto => onChange(normalizarCodigo(texto))}
      pasteTransformer={normalizarCodigo}
      disabled={disabled}
      maxLength={8}
      inputMode="numeric"
      autoComplete="one-time-code"
      containerClassName={cn('w-full justify-center gap-1', className)}
      render={({ slots }) => slots.map((slot, indice) => (
        <span key={indice} aria-hidden="true" data-slot="input-otp-slot"
          className={cn('grid h-11 min-w-0 max-w-11 flex-1 place-items-center rounded-lg border border-input bg-card text-lg font-semibold tabular-nums text-foreground',
            slot.isActive && 'border-teal ring-[3px] ring-teal/30')}>
          {slot.char}
        </span>
      ))}
    />
  )
}
