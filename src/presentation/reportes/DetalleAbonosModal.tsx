import { useCallback } from 'react'
import { obtenerReporteVenta } from '../../infrastructure/http/reportes'
import { monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { ErrorState } from '../ui/States'
import { CargandoReporte } from './piezas'
import { FormDialog } from '../ui/FormDialog'
import { ListaAbonos } from './ListaAbonos'

export function DetalleAbonosModal({ documentoId, numeroControl, cliente, cerrar }: {
  documentoId: number
  numeroControl: string
  cliente: string
  cerrar: () => void
}) {
  const leer = useCallback((signal: AbortSignal) => obtenerReporteVenta(documentoId, signal), [documentoId])
  const consulta = useLecturaFinanciera(leer)
  const datos = consulta.data

  return (
    <FormDialog open title="Detalle de abonos" subtitle={cliente} size="lg" onClose={cerrar}
      footer={<Button variant="secondary" onClick={cerrar}>Cerrar</Button>}>
      <div className="space-y-3">
        <p className="break-all font-mono text-xs text-navy">{numeroControl}</p>
        {consulta.error ? (
          <ErrorState message={consulta.error} onRetry={consulta.recargar} />
        ) : datos ? (
          <>
            <ListaAbonos cobros={datos.cobros.filter((cobro) => !cobro.anulado)} moneda={datos.resumen.moneda} />
            <p className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-primary/40 bg-info-soft px-4 py-3 text-sm font-semibold text-foreground">
              <span>Total abonado</span><span className="text-2xl font-bold tabular-nums">{monto(datos.resumen.totalCobrado, datos.resumen.moneda)}</span>
            </p>
          </>
        ) : <CargandoReporte label="Consultando abonos…" />}
      </div>
    </FormDialog>
  )
}
