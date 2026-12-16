import { InputOTP } from '@/presentation/shadcn/ui/input-otp'

const normalizarCodigo = (texto: string) => texto.replace(/\D/g, '').slice(0, 8)

export function LoginOtpInput({ id, value, onChange, disabled }: {
  id: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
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
      placeholder="00000000"
      textAlign="center"
      containerClassName="login-otp-control"
      render={({ slots }) => {
        const texto = slots.map(({ char, placeholderChar }) => char ?? placeholderChar ?? '').join('')
        const inicio = slots.findIndex(slot => slot.isActive)
        const fin = slots.findLastIndex(slot => slot.isActive) + 1
        return (
          <span className="login-otp-text" aria-hidden="true">
            {inicio < 0 ? texto : <>
              {texto.slice(0, inicio)}
              {slots[inicio].hasFakeCaret
                ? <span className="login-otp-caret" />
                : <span className="login-otp-selection">{texto.slice(inicio, fin)}</span>}
              {texto.slice(slots[inicio].hasFakeCaret ? inicio : fin)}
            </>}
          </span>
        )
      }}
    />
  )
}
