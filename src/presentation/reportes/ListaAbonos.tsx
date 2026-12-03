import { horaCapturada } from '../../domain/payments/fechaCobro'
import type { ReporteCobro } from '../../infrastructure/http/reportes'
import { monto } from '../receivables/finanzasUi'
import { Badge } from '../ui/Card'

export function ListaAbonos({ cobros, moneda }: { cobros: ReporteCobro[]; moneda: string }) {
  if (cobros.length === 0) return <p className="text-[11.5px] text-slate">Sin abonos ni pagos registrados.</p>
  return (
    <ul className="max-h-56 divide-y divide-line overflow-y-auto rounded-xl border border-line">
      {cobros.map((cobro) => (
        <li key={cobro.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2">
          <div className="min-w-0">
            <p className="break-words text-[12px] font-medium text-ink">{cobro.otroMedio ?? cobro.forma}</p>
            <p className="text-[10.5px] text-slate">{horaCapturada(cobro.fechaUtc, cobro.desfaseMinutos)}</p>
            {cobro.banco || cobro.referencia ? <p className="break-words text-[10.5px] text-slate">
              {[cobro.banco, cobro.referencia ? `Ref. ${cobro.referencia}` : null].filter(Boolean).join(' · ')}
            </p> : null}
            {cobro.comentario ? <p className="break-words text-[10.5px] text-slate">{cobro.comentario}</p> : null}
          </div>
          <div className="flex items-center gap-2">
            {cobro.anulado ? <Badge tone="danger">Anulado</Badge> : null}
            <p className="text-[12px] font-medium tabular-nums text-navy">{monto(cobro.importe, moneda)}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
