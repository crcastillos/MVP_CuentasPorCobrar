import { useCallback } from 'react'
import { retencionDocumento } from '../../infrastructure/http/cobros'
import { formatIsoDateShort } from '../payments/paymentTermsDisplay'
import { monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { FormDialog } from '../ui/FormDialog'

interface DocumentoDetalleRetencion {
  documentoId: number
  cliente: string
  fechaEmision: string
  codigoGeneracion: string
  numeroControl: string
  selloRecibido: string | null
  moneda: string
}

export function DetalleRetencionModal({ dte, cerrar }: { dte: DocumentoDetalleRetencion; cerrar: () => void }) {
  const leer = useCallback((signal: AbortSignal) => retencionDocumento(dte.documentoId, signal), [dte.documentoId])
  const consulta = useLecturaFinanciera(leer)
  const seleccion = new Set(consulta.data?.seleccion)
  const items = consulta.data?.items.filter((item) => seleccion.has(item.id) && item.importe !== null) ?? []
  return (
    <FormDialog open title="Detalle de retención" subtitle={dte.cliente}
      size="lg" onClose={cerrar} footer={<Button variant="secondary" onClick={cerrar}>Cerrar</Button>}>
      <div className="space-y-3">
        <dl className="grid gap-2 rounded-xl bg-mist px-3 py-2.5 sm:grid-cols-2 lg:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
          <div><dt className="text-[10px] font-semibold uppercase tracking-wide text-slate">Fecha de emisión</dt>
            <dd className="mt-0.5 text-xs font-medium text-ink">{formatIsoDateShort(dte.fechaEmision)}</dd></div>
          <div className="min-w-0"><dt className="text-[10px] font-semibold uppercase tracking-wide text-slate">Código de generación</dt>
            <dd className="mt-0.5 break-all font-mono text-[10px] text-ink">{dte.codigoGeneracion || 'No consta'}</dd></div>
          <div className="min-w-0"><dt className="text-[10px] font-semibold uppercase tracking-wide text-slate">Número de control</dt>
            <dd className="mt-0.5 break-all font-mono text-[10px] text-ink">{dte.numeroControl}</dd></div>
          <div className="min-w-0"><dt className="text-[10px] font-semibold uppercase tracking-wide text-slate">Sello de recepción</dt>
            <dd className="mt-0.5 break-all font-mono text-[10px] text-ink">{dte.selloRecibido || 'No consta'}</dd></div>
        </dl>
        {!consulta.error && !consulta.data ? <p role="status" className="text-sm text-slate">Consultando detalle…</p>
          : consulta.error ? <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-danger">{consulta.error}</p>
            <Button variant="secondary" size="sm" onClick={consulta.recargar}>Reintentar</Button>
          </div>
            : <>
              <div className="overflow-hidden rounded-xl border border-line">
                <div className="max-h-[min(55vh,28rem)] overflow-y-auto">
                  <div className="sticky top-0 z-10 grid grid-cols-[minmax(0,1fr)_auto] gap-3 bg-navy px-3 py-2 text-xs font-semibold text-white sm:grid-cols-[minmax(0,1fr)_9rem_8rem]">
                    <span>Ítem</span><span className="hidden sm:block sm:text-right">Base de retención</span>
                    <span className="text-right">Retención</span>
                  </div>
                  <ul className="divide-y divide-line">
                    {items.map((item) => (
                      <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_9rem_8rem] sm:items-center sm:gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate">Ítem {item.numero}</p>
                          <p className="break-words text-sm font-medium text-ink">{item.descripcion}</p>
                          <p className="text-xs text-slate sm:hidden">Base de retención {monto(item.base ?? 0, dte.moneda)}</p>
                        </div>
                        <span className="hidden text-right text-sm tabular-nums text-ink sm:block">{monto(item.base ?? 0, dte.moneda)}</span>
                        <span className="text-right font-display text-sm font-semibold tabular-nums text-navy">{monto(item.importe ?? 0, dte.moneda)}</span>
                      </li>
                    ))}
                    {items.length === 0 ? <li className="px-3 py-3 text-sm text-slate">No hay ítems asociados a esta retención.</li> : null}
                  </ul>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-mist px-3 py-2 font-semibold text-navy">
                <span>Retención total</span>
                <span className="font-display tabular-nums">{monto(consulta.data?.total ?? 0, dte.moneda)}</span>
              </div>
            </>}
      </div>
    </FormDialog>
  )
}
