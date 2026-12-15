import { horaCapturada } from '../../domain/payments/fechaCobro'
import type { ReporteCobro } from '../../infrastructure/http/reportes'
import { monto } from '../receivables/finanzasUi'
import { Badge } from '../ui/Card'
import { ListadoLocal } from '../ui/ListadoRegistros'
import { EmptyState } from '../ui/States'

export function ListaAbonos({ cobros, moneda }: { cobros: ReporteCobro[]; moneda: string }) {
  return <ListadoLocal etiqueta="Abonos y pagos" placeholder="Forma, banco, referencia o comentario"
    encabezados={['Fecha', 'Forma de pago', 'Importe y referencia', 'Estado']}
    vacio={<EmptyState title="Sin abonos ni pagos registrados." />}
    filas={cobros.map(cobro => ({
      id: cobro.id, codigo: horaCapturada(cobro.fechaUtc, cobro.desfaseMinutos), titulo: cobro.otroMedio ?? cobro.forma,
      texto: [cobro.otroMedio, cobro.forma, cobro.banco, cobro.referencia, cobro.comentario].join(' '),
      estado: cobro.anulado ? <Badge tone="danger">Anulado</Badge> : undefined,
      datos: <>
        <p><strong>{monto(cobro.importe, moneda)}</strong></p>
        {cobro.banco && <p>{cobro.banco}</p>}
        {cobro.referencia && <p>Ref. {cobro.referencia}</p>}
        {cobro.comentario && <p>{cobro.comentario}</p>}
      </>,
    }))} />
}
