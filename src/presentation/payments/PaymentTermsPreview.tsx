import type { PaymentCondition } from '../../domain/payments/paymentTypes'
import { formatIsoDateLong } from './paymentTermsDisplay'
import { PaymentConditionBadge } from './PaymentConditionBadge'

/** Resumen en vivo de la condición, emisión, días y vencimiento. */
export function PaymentTermsPreview({
  condicionPago,
  fechaEmision,
  diasCredito,
  fechaVencimiento,
}: {
  condicionPago: PaymentCondition | null
  fechaEmision: string
  diasCredito: number | null
  fechaVencimiento: string | null
}) {
  const esCredito = condicionPago === 'CREDITO'

  return (
    <div aria-live="polite" className="rounded-xl border border-line bg-[#f8fbff] px-3.5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-slate-soft">
          Resumen de la condición
        </p>
        {condicionPago ? (
          <PaymentConditionBadge condition={condicionPago} />
        ) : (
          <span className="text-[11px] text-slate-soft">Sin seleccionar</span>
        )}
      </div>

      <dl className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-slate-soft">Fecha de emisión</dt>
          <dd className="mt-0.5 text-[12px] font-medium text-ink">{formatIsoDateLong(fechaEmision)}</dd>
        </div>

        {esCredito ? (
          <>
            <div className="min-w-0">
              <dt className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-slate-soft">Días de crédito</dt>
              <dd className="mt-0.5 text-[12px] font-medium tabular-nums text-ink">
                {diasCredito !== null ? `${diasCredito} día${diasCredito === 1 ? '' : 's'}` : '—'}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-slate-soft">Fecha de vencimiento</dt>
              <dd className="mt-0.5 text-[12px] font-medium text-ink">
                {fechaVencimiento ? formatIsoDateLong(fechaVencimiento) : '—'}
              </dd>
            </div>
          </>
        ) : (
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-[10.5px] font-medium uppercase tracking-[0.06em] text-slate-soft">Vencimiento</dt>
            <dd className="mt-0.5 text-[12px] font-medium text-ink">
              {condicionPago === 'CONTADO'
                ? 'Pago de contado · sin fecha de vencimiento'
                : condicionPago === null
                  ? 'Selecciona una condición de pago.'
                  : '—'}
            </dd>
          </div>
        )}
      </dl>
    </div>
  )
}
