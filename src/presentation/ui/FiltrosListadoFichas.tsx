import { Field } from './Field'
import { BarraListado } from './ListadoRegistros'
import { campoListado, filtroActivos } from './listadoOpciones'
import { SelectInput } from './SelectInput'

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
  return <BarraListado buscar={buscar} etiqueta={etiqueta} maxLength={maxLength} placeholder={placeholder} alBuscar={alBuscar}
    activo={Boolean(estado)} limpiar={() => { alBuscar(''); alFiltrar('') }}
    filtros={<Field label="Estado" htmlFor={id + '-estado'}>
      <SelectInput id={id + '-estado'} className={campoListado + ' sm:max-w-xs'} value={estado} onChange={e => alFiltrar(e.target.value)}>
        <option value="">Todos</option>
        {filtroActivos.opciones.map(o => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
      </SelectInput>
    </Field>} />
}
