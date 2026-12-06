import type { PaymentCondition } from '../../domain/payments/paymentTypes'
import { formatIsoDateLong } from './paymentTermsDisplay'
import { Button } from '../ui/Button'
import { Card, CardHeader } from '../ui/Card'
import { CashIcon, CreditCardIcon, EditIcon, InfoIcon } from '../ui/Icons'
import { PaymentConditionBadge } from './PaymentConditionBadge'

/** Tarjeta de consulta/detalle de la condición de pago registrada. */
export function PaymentTermsCard({
  condicionPago,
  fechaEmision,
  fechaVencimiento,
  diasCredito,
  onAssign,
  onEdit,
  busy = false,
}: {
  condicionPago: PaymentCondition | null
  fechaEmision: string
  fechaVencimiento: string | null
  diasCredito: number | null
  onAssign?: () => void
  onEdit?: () => void
  busy?: boolean
}) {
  const pendiente = condicionPago === null
  const credito = condicionPago === 'CREDITO'

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Condición de pago"
        description="Dato interno de gestión; el archivo original no cambia."
        action={
          pendiente && onAssign ? (
            <Button size="sm" onClick={onAssign} disabled={busy}>
              Asignar condición
            </Button>
          ) : credito && onEdit ? (
            <Button variant="secondary" size="sm" onClick={onEdit} disabled={busy}>
              <EditIcon className="h-4 w-4" />
              Modificar vencimiento
            </Button>
          ) : undefined
        }
      />

      <div className="space-y-2.5 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <PaymentConditionBadge condition={condicionPago} />
          <span className="text-[11.5px] text-slate">
            {pendiente
              ? 'Sin condición asignada; necesaria para registrar cobros.'
              : credito
                ? 'Pago al crédito con vencimiento.'
                : 'Pago de contado, sin vencimiento.'}
          </span>
        </div>

        {pendiente ? (
          <div className="flex items-start gap-2 rounded-lg border border-warn/20 bg-warn-soft px-3 py-2 text-[11px] leading-relaxed text-warn">
            <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Asígnala con el mismo flujo de los documentos nuevos; el documento original no se modifica.</p>
          </div>
        ) : (
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-3">
            <div className="min-w-0">
              <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-slate">Fecha de emisión</dt>
              <dd className="mt-0.5 text-[11.5px] font-medium text-ink">{formatIsoDateLong(fechaEmision)}</dd>
            </div>

            {credito ? (
              <>
                <div className="min-w-0">
                  <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-slate">Días de crédito</dt>
                  <dd className="mt-0.5 text-[11.5px] font-medium tabular-nums text-ink">
                    {diasCredito !== null ? `${diasCredito} día${diasCredito === 1 ? '' : 's'}` : '—'}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-slate">Fecha de vencimiento</dt>
                  <dd className="mt-0.5 text-[11.5px] font-medium text-ink">
                    {fechaVencimiento ? formatIsoDateLong(fechaVencimiento) : '—'}
                  </dd>
                </div>
              </>
            ) : (
              <div className="min-w-0 sm:col-span-2">
                <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-slate">Vencimiento</dt>
                <dd className="mt-0.5 flex items-center gap-1.5 text-[11.5px] font-medium text-ink">
                  <CashIcon className="h-4 w-4 text-teal" />
                  Sin fecha de vencimiento
                </dd>
              </div>
            )}
          </dl>
        )}

        {!pendiente ? (
          <p className="flex items-start gap-1.5 border-t border-line pt-2 text-[10.5px] leading-relaxed text-slate">
            {credito ? <CreditCardIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <CashIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
            Los pagos y abonos se gestionan en la sección Cuenta por cobrar.
          </p>
        ) : null}
      </div>
    </Card>
  )
}
