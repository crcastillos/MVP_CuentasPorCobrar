import { controlFinanciero } from '../receivables/finanzasUi'
import { Field } from './Field'

export function FiltrosListadoFichas({ id, etiqueta, placeholder, maxLength, buscar, estado, alBuscar, alFiltrar }: {
  id: string
  etiqueta: string
  placeholder: string
  maxLength?: number
  buscar: string
  estado: string
  alBuscar: (valor: string) => void
  alFiltrar: (valor: string) => void
}) {
  return <div className="flex flex-wrap items-end gap-3">
    <Field label={etiqueta} htmlFor={id + '-buscar'}>
      <input id={id + '-buscar'} type="search" className={controlFinanciero} value={buscar}
        placeholder={placeholder} maxLength={maxLength} onChange={e => alBuscar(e.target.value)} />
    </Field>
    <Field label="Estado" htmlFor={id + '-estado'}>
      <select id={id + '-estado'} className={controlFinanciero} value={estado} onChange={e => alFiltrar(e.target.value)}>
        <option value="">Todos</option>
        <option value="true">Activos</option>
        <option value="false">Inactivos</option>
      </select>
    </Field>
  </div>
}
