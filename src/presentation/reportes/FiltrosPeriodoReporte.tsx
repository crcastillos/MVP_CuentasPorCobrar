import { useState, type FormEvent } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import type { FiltrosReporteGeneral } from '../../infrastructure/http/reportes'
import { controlFinanciero } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { SelectInput } from '../ui/SelectInput'
import { Input } from '@/presentation/shadcn/ui/input'
import { DateInput } from '../ui/DateInput'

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
        <DateInput id={`${prefijo}-desde`} required className={controlReporte}
          max={periodo.hasta} value={periodo.desde} onChange={(e) => actualizar({ desde: e.target.value })} />
      </Field>
      <Field label="Emisión hasta" htmlFor={`${prefijo}-hasta`}>
        <DateInput id={`${prefijo}-hasta`} required className={controlReporte}
          min={periodo.desde} value={periodo.hasta} onChange={(e) => actualizar({ hasta: e.target.value })} />
      </Field>
      <Field label="Ambiente" htmlFor={`${prefijo}-ambiente`}>
        <SelectInput id={`${prefijo}-ambiente`} className={controlFinanciero} value={periodo.ambiente}
          onChange={(e) => actualizar({ ambiente: e.target.value === '00' ? '00' : '01' })}>
          <option value="01">Producción</option><option value="00">Pruebas</option>
        </SelectInput>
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
          <Input id={campo('emisor')} className={controlFinanciero} maxLength={150} value={borrador.emisor ?? ''}
            onChange={(e) => setBorrador({ ...borrador, emisor: e.target.value })} />
        </Field>
        <Field label="Cliente o documento" htmlFor={campo('cliente')}>
          <Input id={campo('cliente')} className={controlFinanciero} maxLength={150} value={borrador.cliente ?? ''}
            onChange={(e) => setBorrador({ ...borrador, cliente: e.target.value })} />
        </Field>
        <Field label="Número de control" htmlFor={campo('numero')}>
          <Input id={campo('numero')} className={controlFinanciero} maxLength={150} value={borrador.numeroControl ?? ''}
            onChange={(e) => setBorrador({ ...borrador, numeroControl: e.target.value })} />
        </Field>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => {
          const iniciales: FiltrosReporteGeneral = { ...getMonthRange(), ambiente: '01' }
          setBorrador(iniciales)
          aplicar(iniciales)
        }}>Limpiar filtros</Button>
        <Button type="submit">Consultar período</Button>
      </div>
    </form>
  )
}
