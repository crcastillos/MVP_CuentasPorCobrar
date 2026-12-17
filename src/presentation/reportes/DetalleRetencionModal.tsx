import { useCallback } from 'react'
import { retencionDocumento } from '../../infrastructure/http/cobros'
import { formatIsoDateShort } from '../payments/paymentTermsDisplay'
import { monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { EmptyState, ErrorState } from '../ui/States'
import { CargandoReporte, Importes } from './piezas'
import { FormDialog } from '../ui/FormDialog'
import { ListadoLocal } from '../ui/ListadoRegistros'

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
          <div><dt className="text-xs font-semibold uppercase tracking-wide text-slate">Fecha de emisión</dt>
            <dd className="mt-0.5 text-xs font-medium text-ink">{formatIsoDateShort(dte.fechaEmision)}</dd></div>
          <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-slate">Código de generación</dt>
            <dd className="mt-0.5 break-all font-mono text-xs text-ink">{dte.codigoGeneracion || 'No consta'}</dd></div>
          <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-slate">Número de control</dt>
            <dd className="mt-0.5 break-all font-mono text-xs text-ink">{dte.numeroControl}</dd></div>
          <div className="min-w-0"><dt className="text-xs font-semibold uppercase tracking-wide text-slate">Sello de recepción</dt>
            <dd className="mt-0.5 break-all font-mono text-xs text-ink">{dte.selloRecibido || 'No consta'}</dd></div>
        </dl>
        {!consulta.error && !consulta.data ? <CargandoReporte label="Consultando detalle…" />
          : consulta.error ? <ErrorState message={consulta.error} onRetry={consulta.recargar} />
            : <>
              <ListadoLocal etiqueta="Ítems con retención" placeholder="Número o descripción"
                encabezados={['Ítem', 'Descripción', 'Importes', 'Estado']}
                vacio={<EmptyState title="No hay ítems asociados a esta retención." />}
                filas={items.map(item => ({
                  id: item.id, codigo: item.numero, titulo: item.descripcion, texto: item.numero + ' ' + item.descripcion,
                  datos: <Importes filas={[
                    { etiqueta: 'Base de retención', valor: monto(item.base ?? 0, dte.moneda) },
                    { etiqueta: 'Retención', valor: monto(item.importe ?? 0, dte.moneda), fuerte: true },
                  ]} />,
                }))} />
              <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-primary/40 bg-info-soft px-4 py-3 text-sm font-semibold text-foreground">
                <span>Retención total</span>
                <span className="text-2xl font-bold tabular-nums">{monto(consulta.data?.total ?? 0, dte.moneda)}</span>
              </div>
            </>}
      </div>
    </FormDialog>
  )
}
