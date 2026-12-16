import { horaCapturada } from '../../domain/payments/fechaCobro'
import type { ReporteCobro } from '../../infrastructure/http/reportes'
import { monto } from '../receivables/finanzasUi'
import { Ban } from 'lucide-react'
import { Badge } from '../shadcn/ui/badge'
import { ListadoLocal } from '../ui/ListadoRegistros'
import { EmptyState } from '../ui/States'

export function ListaAbonos({ cobros, moneda }: { cobros: ReporteCobro[]; moneda: string }) {
  return <ListadoLocal etiqueta="Abonos y pagos" placeholder="Forma, banco, referencia o comentario"
    encabezados={['Fecha', 'Forma de pago', 'Importe y referencia', 'Estado']}
    vacio={<EmptyState title="Sin abonos ni pagos registrados." />}
    filas={cobros.map(cobro => ({
      id: cobro.id, codigo: horaCapturada(cobro.fechaUtc, cobro.desfaseMinutos), titulo: cobro.otroMedio ?? cobro.forma,
      texto: [cobro.otroMedio, cobro.forma, cobro.banco, cobro.referencia, cobro.comentario].join(' '),
      estado: cobro.anulado ? <Badge variant="destructive"><Ban aria-hidden="true" />Anulado</Badge> : undefined,
      datos: <>
        <p className={`text-base font-bold tabular-nums ${cobro.anulado ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{monto(cobro.importe, moneda)}</p>
        <div className="text-xs text-muted-foreground">
          {cobro.banco && <p>{cobro.banco}</p>}
          {cobro.referencia && <p>Ref. {cobro.referencia}</p>}
          {cobro.comentario && <p>{cobro.comentario}</p>}
        </div>
      </>,
    }))} />
}
