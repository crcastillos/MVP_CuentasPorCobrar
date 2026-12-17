import { useId, useMemo, useState, type ReactNode } from 'react'
import { Pagination } from '../documents/components/Pagination'
import { Button } from './Button'
import { Card } from './Card'
import { Field } from './Field'
import { controlClassName } from './controls'
import { Input } from '@/presentation/shadcn/ui/input'
import { DateInput } from './DateInput'
import { Plegable } from './Plegable'

type EntradaHistorial = { id: number | string; titulo: string; autor: string; fecha: string; detalle?: string | null; clase?: string }
type Rango = { desde: string; hasta: string }
const sinFechas: Rango = { desde: '', hasta: '' }
const campo = controlClassName
const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Recibe todas las entradas ya autorizadas, en el orden que debe conservar la lista. */
export function Historial({ entradas, zonaHoraria, contexto, actualizar, actualizando, errorActualizacion, titulo = 'Historial' }: {
  entradas: EntradaHistorial[]
  zonaHoraria: string
  contexto?: ReactNode
  actualizar: () => void
  actualizando: boolean
  errorActualizacion: boolean
  titulo?: string
}) {
  const id = useId()
  const [buscar, setBuscar] = useState('')
  const [rango, setRango] = useState(sinFechas)
  const [rangoAplicado, setRangoAplicado] = useState(sinFechas)
  const [pagina, setPagina] = useState(1)
  const [porPagina, setPorPagina] = useState(10)
  const [recargaSolicitada, setRecargaSolicitada] = useState(false)
  const rangoInvalido = Boolean(rango.desde && rango.hasta && rango.desde > rango.hasta)

  const datos = useMemo(() => {
    const fechaLocal = new Intl.DateTimeFormat('en', {
      timeZone: zonaHoraria, year: 'numeric', month: '2-digit', day: '2-digit',
    })
    const horaLocal = new Intl.DateTimeFormat('es-SV', {
      timeZone: zonaHoraria, dateStyle: 'medium', timeStyle: 'short',
    })
    return entradas.map(entrada => {
      const instante = new Date(entrada.fecha)
      const partes = fechaLocal.formatToParts(instante)
      const dia = ['year', 'month', 'day'].map(tipo => partes.find(p => p.type === tipo)?.value).join('-')
      return { entrada, dia, hora: horaLocal.format(instante),
        texto: normalizar([entrada.titulo, entrada.autor, entrada.detalle ?? ''].join(' ')) }
    })
  }, [entradas, zonaHoraria])
  const terminos = normalizar(buscar).trim().split(/\s+/).filter(Boolean)
  const resultados = datos.filter(e => terminos.every(t => e.texto.includes(t))
    && (!rangoAplicado.desde || e.dia >= rangoAplicado.desde)
    && (!rangoAplicado.hasta || e.dia <= rangoAplicado.hasta))
  const paginaValida = Math.min(pagina, Math.max(1, Math.ceil(resultados.length / porPagina)))
  if (pagina !== paginaValida) setPagina(paginaValida)
  const visibles = resultados.slice((paginaValida - 1) * porPagina, paginaValida * porPagina)

  function cambiarFecha(limite: keyof Rango, fecha: string) {
    const siguiente = { ...rango, [limite]: fecha }
    setRango(siguiente)
    if (siguiente.desde && siguiente.hasta && siguiente.desde > siguiente.hasta) return
    setRangoAplicado(siguiente)
    setPagina(1)
  }

  function recargar() {
    if (actualizando) return
    setRecargaSolicitada(true)
    actualizar()
  }

  return <Card className="min-w-0 space-y-4 p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-base font-semibold text-navy">{titulo}</h2>
      <Button variant="secondary" size="sm" aria-disabled={actualizando} onClick={recargar}>
        {actualizando ? 'Actualizando…' : 'Actualizar'}
      </Button>
    </div>
    {contexto}
    <Plegable titulo="Buscar o filtrar por fecha" abrir={rangoInvalido} tituloClassName="text-sm text-teal-deep">
    <div className="grid pt-2 gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end">
      <Field label="Buscar en el historial" htmlFor={id + '-buscar'}>
        <Input id={id + '-buscar'} type="search" className={campo} value={buscar}
          onChange={e => { setBuscar(e.target.value); setPagina(1) }} />
      </Field>
      <Field label="Desde" htmlFor={id + '-desde'}>
        <DateInput id={id + '-desde'} className={campo} value={rango.desde}
          aria-invalid={rangoInvalido || undefined} aria-describedby={rangoInvalido ? id + '-rango' : undefined}
          onChange={e => cambiarFecha('desde', e.target.value)} />
      </Field>
      <Field label="Hasta" htmlFor={id + '-hasta'}>
        <DateInput id={id + '-hasta'} className={campo} value={rango.hasta}
          aria-invalid={rangoInvalido || undefined} aria-describedby={rangoInvalido ? id + '-rango' : undefined}
          onChange={e => cambiarFecha('hasta', e.target.value)} />
      </Field>
      <Button variant="secondary" onClick={() => {
        setBuscar(''); setRango(sinFechas); setRangoAplicado(sinFechas); setPagina(1)
      }}>Limpiar filtros</Button>
    </div>
    {rangoInvalido && <p id={id + '-rango'} role="alert" className="text-sm text-danger">
      La fecha inicial debe ser anterior o igual a la fecha final.
    </p>}
    </Plegable>
    {errorActualizacion && !actualizando && <div className="flex flex-wrap items-center gap-2">
      <p role="alert" className="text-sm text-danger">No pudimos actualizar el historial. Inténtalo de nuevo.</p>
      <Button size="sm" variant="secondary" onClick={recargar}>Reintentar</Button>
    </div>}
    <p role="status" aria-atomic="true" className="text-xs text-slate">
      {actualizando ? 'Actualizando historial… ' : recargaSolicitada && !errorActualizacion ? 'Historial actualizado. ' : ''}
      {resultados.length === 1 ? '1 evento' : `${resultados.length} eventos`}
    </p>
    {visibles.length === 0 ? <p className="text-sm">
      {entradas.length === 0 ? 'Aún no hay acciones registradas.' : 'No encontramos eventos con esos filtros.'}
    </p> : <>
      <ol className="ml-1.5 space-y-4 border-l-2 border-line pl-4" aria-label="Eventos del historial">
        {visibles.map(({ entrada, hora }) => <li key={entrada.id} className={`relative text-sm [overflow-wrap:anywhere] ${entrada.clase ?? ''}`}>
          <span aria-hidden="true" className="absolute top-1 -left-[23px] size-3 rounded-full border-2 border-white bg-(--estado,var(--color-slate))" />
          <p><strong>{entrada.titulo}</strong></p>
          <p className="text-xs text-slate">{entrada.autor} · <time dateTime={entrada.fecha}>{hora}</time></p>
          {entrada.detalle && <p className="mt-1 whitespace-pre-wrap rounded-lg bg-(--estado-suave,var(--color-surface-soft)) px-3 py-1.5">{entrada.detalle}</p>}
        </li>)}
      </ol>
      <Pagination page={paginaValida} pageSize={porPagina} total={resultados.length} onPageChange={setPagina}
        onPageSizeChange={n => { setPorPagina(n); setPagina(1) }} />
    </>}
  </Card>
}
