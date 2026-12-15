import { useId, useState, type ReactNode } from 'react'
import { Pagination } from '../documents/components/Pagination'
import { Button } from './Button'
import { Card } from './Card'
import { Field } from './Field'
import { FilterIcon, SearchIcon } from './Icons'
import { EmptyState } from './States'
import { campoListado } from './listadoOpciones'

export type FilaRegistro = {
  id: string | number; codigo: ReactNode; titulo: ReactNode; datos?: ReactNode; estado?: ReactNode; acciones?: ReactNode
  texto?: string; filtro?: string
}

export function BarraListado({ buscar, alBuscar, limpiar, placeholder, filtros, activo, etiqueta = 'Buscar', maxLength }: {
  buscar: string; alBuscar: (valor: string) => void; limpiar: () => void; placeholder?: string
  filtros?: ReactNode; activo?: boolean; etiqueta?: string; maxLength?: number
}) {
  const id = useId()
  const [abierto, setAbierto] = useState(false)
  return <Card className="space-y-4 p-4 sm:p-5">
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-48 grow">
        <Field label={etiqueta} htmlFor={id}>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-soft" />
            <input id={id} className={`${campoListado} pl-9`} type="search" value={buscar} placeholder={placeholder}
              maxLength={maxLength} onChange={e => alBuscar(e.target.value)} />
          </div>
        </Field>
      </div>
      {filtros && <Button variant="secondary" aria-expanded={abierto} aria-controls={id + '-filtros'}
        onClick={() => setAbierto(v => !v)}><FilterIcon className="size-4" />Filtros{activo ? ' activos' : ''}</Button>}
      {(buscar || activo) && <Button variant="secondary" onClick={limpiar}>Limpiar filtros</Button>}
    </div>
    {filtros && <div id={id + '-filtros'} hidden={!abierto} className="border-t border-line pt-4">{filtros}</div>}
  </Card>
}

export function ListadoRegistros({ filas, etiqueta, total, vacio, actualizando = false,
  encabezados = ['Identificador', 'Nombre', 'Datos', 'Estado'] }: {
  filas: FilaRegistro[]; etiqueta: string; total?: number; vacio?: ReactNode
  actualizando?: boolean
  encabezados?: [string, string, string, string]
}) {
  const datos = filas.some(f => f.datos != null)
  const estado = filas.some(f => f.estado != null)
  const acciones = filas.some(f => f.acciones != null)
  return <div className="min-w-0 space-y-2">
    {(actualizando || total !== undefined) && <p role="status" className="text-sm text-slate tabular-nums">
      {actualizando ? 'Actualizando resultados…' : `${total} ${total === 1 ? 'resultado' : 'resultados'}`}
    </p>}
    <div aria-busy={actualizando}>
      {filas.length === 0 ? (!actualizando && (vacio ?? <EmptyState title="No hay registros." />)) : <>
        <div className="hidden overflow-x-auto rounded-2xl border border-line bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] md:block">
          <table aria-label={etiqueta} className="w-full table-fixed text-left text-sm [overflow-wrap:anywhere]">
            <thead className="border-b border-line bg-white text-xs font-semibold text-slate"><tr>
              <th scope="col" className="w-[16%] px-4 py-3.5 font-semibold">{encabezados[0]}</th>
              <th scope="col" className="px-4 py-3.5 font-semibold">{encabezados[1]}</th>
              {datos && <th scope="col" className="px-4 py-3.5 font-semibold">{encabezados[2]}</th>}
              {estado && <th scope="col" className="w-[20%] px-4 py-3.5 font-semibold">{encabezados[3]}</th>}
              {acciones && <th scope="col" className="w-[22%] px-4 py-3.5 font-semibold">Acciones</th>}
            </tr></thead>
            <tbody className="divide-y divide-line">{filas.map(f => <tr key={f.id} className="transition-colors hover:bg-surface-soft/60">
              <td className="px-4 py-4 align-top text-slate tabular-nums">{f.codigo}</td>
              <th scope="row" className="px-4 py-4 align-top font-semibold text-navy">{f.titulo}</th>
              {datos && <td className="px-4 py-4 align-top">{f.datos}</td>}
              {estado && <td className="px-4 py-4 align-top">{f.estado}</td>}
              {acciones && <td className="px-4 py-4 align-top"><div className="flex flex-wrap gap-2">{f.acciones}</div></td>}
            </tr>)}</tbody>
          </table>
        </div>
        <ul aria-label={etiqueta} className="grid grid-cols-1 gap-3 md:hidden">
          {filas.map(f => <li key={f.id} className="min-w-0">
            <Card className="h-full min-w-0 space-y-2 p-4 text-sm [overflow-wrap:anywhere]">
              <div className="flex flex-wrap items-start justify-between gap-2"><span className="min-w-0 text-slate">{f.codigo}</span>{f.estado}</div>
              <h2 className="font-semibold">{f.titulo}</h2>
              {f.datos && <div>{f.datos}</div>}
              {f.acciones && <div className="flex flex-wrap gap-2">{f.acciones}</div>}
            </Card>
          </li>)}
        </ul>
      </>}
    </div>
  </div>
}

const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function ListadoLocal({ filas, etiqueta, placeholder, filtro, encabezados, vacio, filtrosExtra, claveFiltro, limpiarExtra }: {
  filas: FilaRegistro[]; etiqueta: string; placeholder?: string; encabezados?: [string, string, string, string]
  filtro?: { etiqueta: string; opciones: { valor: string; texto: string }[] }
  vacio?: ReactNode
  filtrosExtra?: ReactNode; claveFiltro?: string; limpiarExtra?: () => void
}) {
  const id = useId()
  const [buscar, setBuscar] = useState('')
  const [seleccion, setSeleccion] = useState('')
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(10)
  const [filtroAnterior, setFiltroAnterior] = useState(claveFiltro)
  if (filtroAnterior !== claveFiltro) {
    setFiltroAnterior(claveFiltro)
    setPagina(1)
  }
  const palabras = normalizar(buscar).trim().split(/\s+/).filter(Boolean)
  const filtradas = filas.filter(f => (!seleccion || f.filtro === seleccion)
    && palabras.every(p => normalizar(f.texto ?? '').includes(p)))
  const actual = Math.min(pagina, Math.max(1, Math.ceil(filtradas.length / tamano)))
  if (pagina !== actual) setPagina(actual)
  return <div className="space-y-3">
    <BarraListado buscar={buscar} placeholder={placeholder} alBuscar={v => { setBuscar(v); setPagina(1) }}
      limpiar={() => { setBuscar(''); setSeleccion(''); setPagina(1); limpiarExtra?.() }} activo={Boolean(seleccion || claveFiltro)}
      filtros={filtrosExtra ?? (filtro && <Field label={filtro.etiqueta} htmlFor={id}>
        <select id={id} className={campoListado + ' sm:max-w-xs'} value={seleccion}
          onChange={e => { setSeleccion(e.target.value); setPagina(1) }}>
          <option value="">Todos</option>
          {filtro.opciones.map(o => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
        </select>
      </Field>)} />
    <ListadoRegistros filas={filtradas.slice((actual - 1) * tamano, actual * tamano)} etiqueta={etiqueta}
      encabezados={encabezados} total={filtradas.length}
      vacio={filas.length === 0 ? vacio : <EmptyState title="No encontramos registros con esos filtros." />} />
    {filtradas.length > 0 && <Pagination page={actual} pageSize={tamano} total={filtradas.length} onPageChange={setPagina}
      onPageSizeChange={n => { setTamano(n); setPagina(1) }} />}
  </div>
}
