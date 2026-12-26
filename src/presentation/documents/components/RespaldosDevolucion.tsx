import { useCallback } from 'react'
import { ApiError } from '../../../infrastructure/http/client'
import { respaldosDocumento } from '../../../infrastructure/http/respaldoFiscal'
import { useLecturaFinanciera } from '../../receivables/finanzasUi'
import { Badge } from '../../ui/Card'
import { ErrorState, LoadingState } from '../../ui/States'

const tipos = { nota_credito: 'Nota de crédito', retorno: 'Evento de retorno', invalidacion: 'Invalidación' }
export function RespaldosDevolucion({ documentoId }: { documentoId: number }) {
  const leer = useCallback(async (signal: AbortSignal) => {
    try { return await respaldosDocumento(documentoId, signal) }
    catch (e) { if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return null; throw e }
  }, [documentoId])
  const consulta = useLecturaFinanciera(leer)
  if (consulta.error) return <ErrorState message="No pudimos consultar los respaldos de devolución." onRetry={consulta.recargar} />
  if (!consulta.data) return consulta.consultando ? <LoadingState label="Consultando respaldos…" /> : null
  if (!consulta.data.respaldos.length) return null
  return <section className="space-y-3" aria-label="Respaldos de devolución">
    <h2 className="text-lg font-semibold">Respaldos de devolución</h2>
    {consulta.data.respaldos.map(r => <div key={r.id} className="space-y-2 rounded-xl border border-line p-4">
      <h3 className="font-semibold">{tipos[r.tipo]}</h3><Badge tone="success">Vinculado</Badge>
      <p className="text-sm">{r.codigoGeneracion}{r.numeroControl && ` · Control ${r.numeroControl}`} · {r.fecha.slice(0, 10).split('-').reverse().join('/')}</p>
      {r.coberturas.map((c, i) => <p key={i} className="text-sm text-slate">Devolución {c.devolucionId} · Venta {c.ventaId}
        {c.numeroItemFiscal != null && ` · Renglón fiscal ${c.numeroItemFiscal}`}{c.cantidad != null && ` · Cantidad ${c.cantidad}`}</p>)}
      <p className="text-sm text-slate">El vínculo fiscal no modifica el saldo de cobro.</p>
    </div>)}
  </section>
}
