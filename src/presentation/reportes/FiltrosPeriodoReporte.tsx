import { useState, type FormEvent } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import type { FiltrosReporteGeneral } from '../../infrastructure/http/reportes'
import { controlFinanciero } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'

const controlReporte = `${controlFinanciero} min-w-0 w-full`

type PeriodoReporte = Pick<FiltrosReporteGeneral, 'desde' | 'hasta' | 'ambiente'>

export function CamposPeriodoReporte({ prefijo, periodo, actualizar }: {
  prefijo: string
  periodo: PeriodoReporte
  actualizar: (cambios: Partial<PeriodoReporte>) => void
}) {
  return (
    <>
      <Field label="Emisión desde" htmlFor={`${prefijo}-desde`}>
        <input id={`${prefijo}-desde`} type="date" required className={controlReporte}
          max={periodo.hasta} value={periodo.desde} onChange={(e) => actualizar({ desde: e.target.value })} />
      </Field>
      <Field label="Emisión hasta" htmlFor={`${prefijo}-hasta`}>
        <input id={`${prefijo}-hasta`} type="date" required className={controlReporte}
          min={periodo.desde} value={periodo.hasta} onChange={(e) => actualizar({ hasta: e.target.value })} />
      </Field>
      <Field label="Ambiente" htmlFor={`${prefijo}-ambiente`}>
        <select id={`${prefijo}-ambiente`} className={controlFinanciero} value={periodo.ambiente}
          onChange={(e) => actualizar({ ambiente: e.target.value === '00' ? '00' : '01' })}>
          <option value="01">Producción</option><option value="00">Pruebas</option>
        </select>
      </Field>
    </>
  )
}

export function FiltrosPeriodoReporte({ prefijo, filtros, aplicar }: {
  prefijo: string
  filtros: FiltrosReporteGeneral
  aplicar: (filtros: FiltrosReporteGeneral) => void
}) {
  const [borrador, setBorrador] = useState(filtros)
  const campo = (nombre: string) => `${prefijo}-${nombre}`

  function buscar(evento: FormEvent) {
    evento.preventDefault()
    aplicar({
      desde: borrador.desde, hasta: borrador.hasta, ambiente: borrador.ambiente,
      emisor: borrador.emisor?.trim(), cliente: borrador.cliente?.trim(), numeroControl: borrador.numeroControl?.trim(),
    })
  }

  return (
    <form onSubmit={buscar} className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <CamposPeriodoReporte prefijo={prefijo} periodo={borrador} actualizar={(cambios) =>
          setBorrador((anterior) => ({ ...anterior, ...cambios }))} />
        <Field label="Emisor o NIT" htmlFor={campo('emisor')}>
          <input id={campo('emisor')} className={controlFinanciero} maxLength={150} value={borrador.emisor ?? ''}
            onChange={(e) => setBorrador({ ...borrador, emisor: e.target.value })} />
        </Field>
        <Field label="Cliente o documento" htmlFor={campo('cliente')}>
          <input id={campo('cliente')} className={controlFinanciero} maxLength={150} value={borrador.cliente ?? ''}
            onChange={(e) => setBorrador({ ...borrador, cliente: e.target.value })} />
        </Field>
        <Field label="Número de control" htmlFor={campo('numero')}>
          <input id={campo('numero')} className={controlFinanciero} maxLength={150} value={borrador.numeroControl ?? ''}
            onChange={(e) => setBorrador({ ...borrador, numeroControl: e.target.value })} />
        </Field>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => {
          const iniciales: FiltrosReporteGeneral = { ...getMonthRange(), ambiente: '01' }
          setBorrador(iniciales)
          aplicar(iniciales)
        }}>Restablecer</Button>
        <Button type="submit">Consultar período</Button>
      </div>
    </form>
  )
}
