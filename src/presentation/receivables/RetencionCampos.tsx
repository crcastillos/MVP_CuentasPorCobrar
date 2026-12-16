import type { RetencionConsulta, SeleccionRetencion } from '../../infrastructure/http/cobros'
import { decimals } from '../../shared/format'
import { Field } from '../ui/Field'
import { controlFinanciero, importeSeleccionado, monto } from './finanzasUi'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { CheckboxInput } from '../ui/CheckboxInput'

export function RetencionCampos({ consulta, valor, onChange, moneda }: {
  consulta: RetencionConsulta
  valor: SeleccionRetencion
  onChange: (valor: SeleccionRetencion) => void
  moneda: string
}) {
  const total = importeSeleccionado(consulta, valor.itemIds)
  return (
    <fieldset className="space-y-3 rounded-xl border border-line p-3">
      <legend className="px-1 text-sm font-semibold text-navy">Ítems sujetos a retención</legend>
      <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
        {consulta.items.length === 0 ? <p className="text-sm text-slate">El DTE no contiene ítems disponibles.</p> : null}
        {consulta.items.map((item) => {
          const seleccionado = valor.itemIds.includes(item.id)
          return (
            <label key={item.id} className="flex gap-2 rounded-lg bg-surface-input p-2.5 text-sm text-ink">
              <CheckboxInput className="mt-1 self-start"
                checked={seleccionado} disabled={item.base === null}
                onChange={() => onChange({
                  ...valor, revisionFiscalConfirmada: false,
                  itemIds: seleccionado ? valor.itemIds.filter((id) => id !== item.id) : [...valor.itemIds, item.id],
                })} />
              <span className="min-w-0">
                <span className="block break-words font-medium">{item.numero}. {item.descripcion}</span>
                <span className="block text-xs text-slate">
                  Cantidad {decimals(item.cantidad, 4)} · Venta gravada {monto(item.ventaGravada, moneda)}
                  {item.base !== null ? ` · Base ${decimals(item.base, 8).replace(/0+$/, '').replace(/\.$/, '')} · ${item.tasa * 100}% · ${monto(item.importe ?? 0, moneda)}` : ''}
                </span>
                {item.motivoNoElegible ? <span className="block text-xs text-slate">{item.motivoNoElegible}</span> : null}
              </span>
            </label>
          )
        })}
      </div>
      <p className="text-sm font-semibold text-navy" aria-live="polite">Retención calculada {monto(total, moneda)}</p>
      {consulta.retencionFiscal > 0 && valor.itemIds.length > 0 ? (
        <div className="space-y-2 border-t border-line pt-3">
          <p className="text-sm font-semibold text-navy">Revisar retención adicional</p>
          <p className="text-xs text-slate">Retención fiscal del DTE {monto(consulta.retencionFiscal, moneda)} · Retención adicional {monto(total, moneda)}</p>
          <Field label="Justificación" htmlFor="retencion-justificacion" required>
            <Textarea id="retencion-justificacion" className={controlFinanciero} required maxLength={500}
              value={valor.justificacion ?? ''}
              onChange={(e) => onChange({ ...valor, justificacion: e.target.value, revisionFiscalConfirmada: false })} />
          </Field>
          <label className="flex items-start gap-2 text-sm text-ink">
            <CheckboxInput className="mt-1" required checked={valor.revisionFiscalConfirmada}
              onChange={(e) => onChange({ ...valor, revisionFiscalConfirmada: e.target.checked })} />
            Confirmo que la retención adicional corresponde a un importe distinto.
          </label>
        </div>
      ) : null}
    </fieldset>
  )
}
