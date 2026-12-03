import { useCallback } from 'react'
import { obtenerReporteVenta } from '../../infrastructure/http/reportes'
import { monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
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
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-danger">{consulta.error}</p>
            <Button size="sm" variant="secondary" onClick={consulta.recargar}>Reintentar</Button>
          </div>
        ) : datos ? (
          <>
            <ListaAbonos cobros={datos.cobros.filter((cobro) => !cobro.anulado)} moneda={datos.resumen.moneda} />
            <p className="flex flex-wrap justify-between gap-2 rounded-lg bg-mist px-3 py-2 text-sm font-semibold text-navy">
              <span>Total abonado</span><span className="tabular-nums">{monto(datos.resumen.totalCobrado, datos.resumen.moneda)}</span>
            </p>
          </>
        ) : <p role="status" className="text-sm text-slate">Consultando abonos…</p>}
      </div>
    </FormDialog>
  )
}
