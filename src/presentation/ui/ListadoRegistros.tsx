import { useId, useState, type MouseEvent, type ReactNode } from 'react'
import { Pagination } from '../documents/components/Pagination'
import { Button } from './Button'
import { Card } from './Card'
import { Field } from './Field'
import { FilterIcon, SearchIcon } from './Icons'
import { EmptyState } from './States'
import { campoListado } from './listadoOpciones'
import { SelectInput } from './SelectInput'
import { Input } from '@/presentation/shadcn/ui/input'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/presentation/shadcn/ui/table'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/presentation/shadcn/ui/collapsible'

export type FilaRegistro = {
  id: string | number; codigo: ReactNode; titulo: ReactNode; datos?: ReactNode; estado?: ReactNode; acciones?: ReactNode
  texto?: string; filtro?: string
  /** Abre el registro al pulsar la fila; el título queda como botón para el teclado. */
  abrir?: () => void
}

function Titulo({ fila }: { fila: FilaRegistro }) {
  if (!fila.abrir) return <>{fila.titulo}</>
  return <button type="button" onClick={fila.abrir} className="min-h-6 min-w-6 cursor-pointer text-left hover:underline">{fila.titulo}</button>
}

/** Un clic en la fila abre el registro, salvo que caiga en un control propio. */
const alPulsar = (fila: FilaRegistro) => fila.abrir && ((evento: MouseEvent) => {
  if (!(evento.target as Element).closest('button, a, input, label')) fila.abrir?.()
})

export function BarraListado({ buscar, alBuscar, limpiar, placeholder, filtros, activo, etiqueta = 'Buscar', maxLength }: {
  buscar: string; alBuscar: (valor: string) => void; limpiar: () => void; placeholder?: string
  filtros?: ReactNode; activo?: boolean; etiqueta?: string; maxLength?: number
}) {
  const id = useId()
  const [abierto, setAbierto] = useState(false)
  return <Collapsible open={abierto} onOpenChange={setAbierto} asChild><Card className="space-y-3 p-3 sm:p-4">
    <div className="flex flex-wrap items-end gap-3">
      <div className="min-w-48 grow">
        <Field label={etiqueta} htmlFor={id}>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-soft" />
            <Input id={id} className={`${campoListado} pl-9`} type="search" value={buscar} placeholder={placeholder}
              maxLength={maxLength} onChange={e => alBuscar(e.target.value)} />
          </div>
        </Field>
      </div>
      {filtros && <CollapsibleTrigger asChild><Button variant="secondary"><FilterIcon className="size-4" />Filtros{activo ? ' activos' : ''}</Button></CollapsibleTrigger>}
      {(buscar || activo) && <Button variant="secondary" onClick={limpiar}>Limpiar filtros</Button>}
    </div>
    {filtros && <CollapsibleContent forceMount className="border-t border-line pt-4 data-[state=closed]:hidden">{filtros}</CollapsibleContent>}
  </Card></Collapsible>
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
          <Table aria-label={etiqueta} className="w-full text-left text-sm [overflow-wrap:anywhere]">
            <TableHeader className="border-b border-border bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground"><TableRow>
              <TableHead scope="col" className="w-[16%] px-4 py-3.5 font-semibold">{encabezados[0]}</TableHead>
              <TableHead scope="col" className={`px-4 py-3.5 font-semibold ${datos ? 'w-[24%]' : ''}`}>{encabezados[1]}</TableHead>
              {datos && <TableHead scope="col" className="w-[38%] px-4 py-3.5 font-semibold">{encabezados[2]}</TableHead>}
              {estado && <TableHead scope="col" className="w-[20%] px-4 py-3.5 font-semibold">{encabezados[3]}</TableHead>}
              {acciones && <TableHead scope="col" className="w-px whitespace-nowrap px-4 py-3.5 font-semibold">Acciones</TableHead>}
            </TableRow></TableHeader>
            <TableBody className="divide-y divide-border">{filas.map(f => <TableRow key={f.id} onClick={alPulsar(f)} className={`transition-colors hover:bg-muted/50 ${f.abrir ? 'cursor-pointer' : ''}`}>
              <TableCell className="px-4 py-4 align-top text-xs tabular-nums text-muted-foreground [overflow-wrap:normal]">{f.codigo}</TableCell>
              <TableHead scope="row" className="px-4 py-4 align-top text-[15px] font-semibold leading-snug text-foreground"><Titulo fila={f} /></TableHead>
              {datos && <TableCell className="px-4 py-4 align-top text-[13px] text-foreground">{f.datos}</TableCell>}
              {estado && <TableCell className="px-4 py-4 align-top">{f.estado}</TableCell>}
              {acciones && <TableCell className="px-4 py-3 align-top"><div className="flex w-max gap-2">{f.acciones}</div></TableCell>}
            </TableRow>)}</TableBody>
          </Table>
        </div>
        <ul aria-label={etiqueta} className="grid grid-cols-1 gap-3 md:hidden">
          {filas.map(f => <li key={f.id} className={`min-w-0 ${f.abrir ? 'cursor-pointer' : ''}`} onClick={alPulsar(f)}>
            <Card className="h-full min-w-0 space-y-2 p-4 text-sm [overflow-wrap:anywhere]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-foreground"><Titulo fila={f} /></h2>{f.estado}
              </div>
              <div className="text-xs tabular-nums text-muted-foreground">{f.codigo}</div>
              {f.datos && <div className="text-[13px] text-foreground">{f.datos}</div>}
              {f.acciones && <div className="flex flex-wrap gap-2 border-t border-border pt-2.5">{f.acciones}</div>}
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
      filtros={filtrosExtra ?? (filtro && filtro.opciones.length > 1 && <Field label={filtro.etiqueta} htmlFor={id}>
        <SelectInput id={id} className={campoListado + ' sm:max-w-xs'} value={seleccion}
          onChange={e => { setSeleccion(e.target.value); setPagina(1) }}>
          <option value="">Todos</option>
          {filtro.opciones.map(o => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
        </SelectInput>
      </Field>)} />
    <ListadoRegistros filas={filtradas.slice((actual - 1) * tamano, actual * tamano)} etiqueta={etiqueta}
      encabezados={encabezados} total={filtradas.length}
      vacio={filas.length === 0 ? vacio : <EmptyState title="No encontramos registros con esos filtros." />} />
    {filtradas.length > 0 && <Pagination page={actual} pageSize={tamano} total={filtradas.length} onPageChange={setPagina}
      onPageSizeChange={n => { setTamano(n); setPagina(1) }} />}
  </div>
}
