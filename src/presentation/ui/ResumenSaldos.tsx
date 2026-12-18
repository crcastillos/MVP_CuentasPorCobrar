import type { TotalSaldo } from '../../infrastructure/http/dte'
import { Money } from './Money'

const documentos = (cantidad: number) => `${cantidad} ${cantidad === 1 ? 'documento' : 'documentos'}`

/** Saldo pendiente y vencido, una fila por moneda y ambiente. */
export function ResumenSaldos({ totales, vacio }: { totales: TotalSaldo[]; vacio: string }) {
  if (!totales.length) return <p className="text-sm text-slate">{vacio}</p>
  return <div className="divide-y divide-line">
    {totales.map(total => <dl key={`${total.moneda}-${total.ambiente}`} className="grid grid-cols-2 gap-x-4 gap-y-2 py-2 first:pt-0 last:pb-0">
      <div>
        <dt className="text-xs font-semibold text-slate">Saldo pendiente{total.ambiente === '00' ? ' (pruebas)' : ''}</dt>
        <dd className="text-2xl font-bold text-navy"><Money value={total.saldoPendiente} moneda={total.moneda} /></dd>
        <dd className="text-xs tabular-nums text-slate">{documentos(total.documentos)} con saldo</dd>
      </div>
      <div>
        <dt className="text-xs font-semibold text-slate">Vencido</dt>
        <dd className={`text-2xl font-bold ${total.saldoVencido > 0 ? 'text-[#9a3412]' : 'text-navy'}`}>
          <Money value={total.saldoVencido} moneda={total.moneda} />
        </dd>
        <dd className="text-xs tabular-nums text-slate">{documentos(total.documentosVencidos)}</dd>
      </div>
    </dl>)}
  </div>
}
