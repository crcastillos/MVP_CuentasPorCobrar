import type { PaymentModality } from '../../domain/payments/paymentTypes'
import { getSundayAlternatives } from '../../domain/payments/paymentTerms'
import { formatIsoDateLong, formatIsoDateShort } from './paymentTermsDisplay'
import { AlertIcon } from '../ui/Icons'
import { Button } from '../ui/Button'

/**
 * Advertencia informativa (no bloqueante por sí sola) para vencimientos en domingo.
 * En modalidad por días obliga a elegir una alternativa; en modalidad por fecha
 * permite confirmar explícitamente el domingo.
 */
export function SundayWarning({
  mode,
  fechaVencimiento,
  fechaEmision,
  confirmed = false,
  disabled = false,
  onChooseFriday,
  onChooseMonday,
  onEditDays,
  onEditDate,
  onKeepDate,
}: {
  mode: PaymentModality
  fechaVencimiento: string
  fechaEmision: string
  confirmed?: boolean
  disabled?: boolean
  onChooseFriday: () => void
  onChooseMonday: () => void
  onEditDays: () => void
  onEditDate: () => void
  onKeepDate: () => void
}) {
  const alternatives = getSundayAlternatives(fechaVencimiento, fechaEmision)

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-warn/20 bg-warn-soft px-3.5 py-3 text-warn"
    >
      <div className="flex gap-2">
        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0">
          <p className="text-[12px] font-semibold">
            {mode === 'DIAS' ? 'La fecha calculada cae en domingo' : 'La fecha seleccionada es domingo'}
          </p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-warn/90">
            {formatIsoDateLong(fechaVencimiento)}. {mode === 'DIAS'
              ? 'Elige cómo continuar para mantener una fecha hábil:'
              : 'Puedes conservarla o elegir otra fecha.'}
          </p>

          {mode === 'DIAS' ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={onChooseFriday}
                disabled={disabled || !alternatives.fridayValid}
                title={!alternatives.fridayValid ? 'El viernes anterior no es posterior a la fecha de emisión.' : undefined}
              >
                Viernes anterior · {formatIsoDateShort(alternatives.friday)}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={onChooseMonday}
                disabled={disabled || !alternatives.mondayValid}
              >
                Lunes siguiente · {formatIsoDateShort(alternatives.monday)}
              </Button>
              <Button variant="ghost" size="sm" onClick={onEditDays} disabled={disabled}>
                Modificar días
              </Button>
            </div>
          ) : confirmed ? (
            <p className="mt-2 flex items-center gap-1.5 text-[11.5px] font-medium">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-warn/15 text-[10px]">✓</span>
              Fecha de domingo confirmada. Puedes guardar el cambio.
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Button variant="secondary" size="sm" onClick={onKeepDate} disabled={disabled}>
                Confirmar y conservar
              </Button>
              <Button variant="ghost" size="sm" onClick={onEditDate} disabled={disabled}>
                Elegir otra fecha
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
