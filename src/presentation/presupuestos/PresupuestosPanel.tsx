import { useCallback, useId, useState } from 'react'
import { detallePresupuesto, listarPresupuestos } from '../../infrastructure/http/presupuestos'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Pagination } from '../documents/components/Pagination'
import { Button } from '../ui/Button'
import { CloseIcon, EyeIcon, FilterIcon, PlusIcon, SearchIcon } from '../ui/Icons'
import { ErrorState, LoadingState } from '../ui/States'
import { EditorPresupuesto } from './EditorPresupuesto'
import { RevisionPresupuesto } from './RevisionPresupuesto'
import { estadosPresupuesto } from './estadosPresupuesto'
import {
  BadgeVencido, EncabezadoPresupuesto, EstadoPresupuestoBadge, PanelPresupuesto, campoStitch,
} from './presupuestosUi'

const tipos = { '01': 'Factura (DTE-01)', '03': 'Crédito fiscal (DTE-03)' }
const fechaCorta = (valor: string) => valor.slice(0, 10).split('-').reverse().join('/')

export function PresupuestosPanel({ soloRevision = false }: { soloRevision?: boolean }) {
  const [editor, setEditor] = useState<number | 'nuevo'>()
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(10)
  const [buscar, setBuscar] = useState('')
  const [estado, setEstado] = useState('')
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(false)
  const idBuscar = useId()
  const idEstado = useId()
  const idFiltros = useId()
  const leer = useCallback((signal: AbortSignal) => listarPresupuestos(pagina, tamano, buscar, estado, signal),
    [pagina, tamano, buscar, estado])
  const listado = useLecturaFinanciera(editor === undefined ? leer : null)
  if (editor !== undefined) return <AbrirEditor key={editor} seleccion={editor} volver={() => setEditor(undefined)} />
  const filtrado = Boolean(buscar.trim() || estado)
  const limpiar = () => { setBuscar(''); setEstado(''); setPagina(1) }

  return <section className="space-y-6">
    <EncabezadoPresupuesto
      title="Presupuestos"
      descripcion="Gestiona, consulta y da seguimiento a tus cotizaciones comerciales"
      acciones={!soloRevision && <Button variant="stitchPrimary" size="stitch" onClick={() => setEditor('nuevo')}>
        <PlusIcon className="h-[18px] w-[18px]" />
        Crear presupuesto
      </Button>} />

    <PanelPresupuesto className="p-4 sm:p-5">
      <div className="space-y-3">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <label htmlFor={idBuscar}
              className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.04em] text-stitch-muted">
              Buscar presupuesto
            </label>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-stitch-muted" />
              <input id={idBuscar} type="search" value={buscar}
                placeholder="Buscar por referencia (ej. P-11351) o nombre del cliente"
                onChange={e => { setBuscar(e.target.value); setPagina(1) }}
                className={`${campoStitch} pl-10`} />
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <Button variant="stitchSecondary" size="stitch" aria-expanded={filtrosAbiertos}
              aria-controls={idFiltros} onClick={() => setFiltrosAbiertos(abierto => !abierto)}>
              <FilterIcon className="h-[18px] w-[18px]" />
              {estado ? 'Filtros activos' : 'Filtros'}
            </Button>
            {(buscar.trim() || estado) && <Button variant="ghost" size="stitch" onClick={limpiar}>
              <CloseIcon className="h-[18px] w-[18px]" />
              Limpiar filtros
            </Button>}
          </div>
        </div>
        <div id={idFiltros} hidden={!filtrosAbiertos} className="border-t border-stitch-line pt-3">
          <div className="max-w-xs">
            <label htmlFor={idEstado}
              className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.04em] text-stitch-muted">
              Estado
            </label>
            <select id={idEstado} value={estado} className={campoStitch}
              onChange={e => { setEstado(e.target.value); setPagina(1) }}>
              <option value="">Todos</option>
              {Object.entries(estadosPresupuesto).filter(([clave]) => !soloRevision || clave !== 'borrador')
                .map(([clave, texto]) => <option key={clave} value={clave}>{texto}</option>)}
            </select>
          </div>
        </div>
      </div>
    </PanelPresupuesto>

    {listado.data && listado.data.total > 0 && !listado.error && <p role="status" className="text-sm text-stitch-muted tabular-nums">
      {listado.consultando ? 'Actualizando resultados…'
        : `Mostrando ${listado.data.items.length} de ${listado.data.total} ${listado.data.total === 1 ? 'presupuesto' : 'presupuestos'}`}
    </p>}

    {listado.error ? <PanelPresupuesto className="p-4 sm:p-5">
      <ErrorState message="No pudimos cargar los presupuestos. Inténtalo de nuevo." onRetry={listado.recargar} />
    </PanelPresupuesto>
      : !listado.data ? <PanelPresupuesto className="p-4 sm:p-5">
        <LoadingState label="Cargando presupuestos…" />
      </PanelPresupuesto>
      : listado.data.total === 0 ? <PanelPresupuesto>
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-stitch-surface-soft text-stitch-outline">
            <SearchIcon className="h-6 w-6" />
          </span>
          <p className="text-sm font-semibold text-stitch-navy">{filtrado ? 'Sin resultados' : 'Aún no hay presupuestos.'}</p>
          <p className="max-w-md text-sm leading-5 text-stitch-muted">
            {filtrado ? 'Prueba otra búsqueda o limpia los filtros.'
              : soloRevision ? 'Los presupuestos disponibles para revisión aparecerán aquí.'
                : 'Crea uno para comenzar.'}
          </p>
          {filtrado ? <Button variant="stitchSecondary" size="stitch" onClick={limpiar}>
            <CloseIcon className="h-[18px] w-[18px]" />
            Limpiar filtros
          </Button> : !soloRevision && <Button variant="stitchPrimary" size="stitch" onClick={() => setEditor('nuevo')}>
            <PlusIcon className="h-[18px] w-[18px]" />
            Crear presupuesto
          </Button>}
        </div>
      </PanelPresupuesto>
      : <>
        <PanelPresupuesto className="overflow-hidden">
          <div className="hidden overflow-x-auto md:block">
            <table aria-label="Presupuestos" className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-stitch-line">
                  <th scope="col" className="px-5 py-3.5 text-xs font-semibold text-stitch-muted">Referencia</th>
                  <th scope="col" className="px-5 py-3.5 text-xs font-semibold text-stitch-muted">Cliente</th>
                  <th scope="col" className="px-5 py-3.5 text-xs font-semibold text-stitch-muted">Documento y monto</th>
                  <th scope="col" className="px-5 py-3.5 text-xs font-semibold text-stitch-muted">Estado</th>
                  <th scope="col" className="px-5 py-3.5 text-right text-xs font-semibold text-stitch-muted">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stitch-line">
                {listado.data.items.map(p => <tr key={p.id} className="transition-colors hover:bg-stitch-surface-soft/60">
                  <td className="whitespace-nowrap px-5 py-4 align-top text-sm tabular-nums text-stitch-muted">P-{p.referencia}</td>
                  <th scope="row" className="px-5 py-4 align-top text-sm font-semibold text-stitch-navy [overflow-wrap:anywhere]">
                    {p.cliente}
                  </th>
                  <td className="px-5 py-4 align-top text-sm">
                    <p className="text-stitch-ink tabular-nums">
                      {p.tipo && tipos[p.tipo]}{p.tipo ? ' · ' : ''}$<span className="font-semibold">{p.total}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-stitch-muted tabular-nums">
                      Actualizado {fechaCorta(p.actualizadoEn)}
                      {p.validoHasta && ` · Válido hasta ${fechaCorta(p.validoHasta)}`}
                    </p>
                  </td>
                  <td className="px-5 py-4 align-top">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <EstadoPresupuestoBadge estado={p.estado} />
                      {p.vencido && <BadgeVencido />}
                    </div>
                    <p className="mt-1.5 text-xs text-stitch-muted">Versión {p.numeroVersion}</p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-right align-top">
                    <Button variant="stitchSecondary" size="stitchSm" onClick={() => setEditor(p.id)}>
                      <EyeIcon className="h-4 w-4" />
                      Ver presupuesto
                    </Button>
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
          <ul aria-label="Presupuestos" className="divide-y divide-stitch-line md:hidden">
            {listado.data.items.map(p => <li key={p.id} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <span className="text-sm tabular-nums text-stitch-muted">P-{p.referencia}</span>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <EstadoPresupuestoBadge estado={p.estado} />
                  {p.vencido && <BadgeVencido />}
                </div>
              </div>
              <h2 className="text-sm font-semibold text-stitch-navy [overflow-wrap:anywhere]">{p.cliente}</h2>
              <div className="space-y-0.5">
                <p className="text-sm text-stitch-ink tabular-nums">
                  {p.tipo && tipos[p.tipo]}{p.tipo ? ' · ' : ''}$<span className="font-semibold">{p.total}</span>
                </p>
                <p className="text-xs text-stitch-muted tabular-nums">
                  Actualizado {fechaCorta(p.actualizadoEn)}
                  {p.validoHasta && ` · Válido hasta ${fechaCorta(p.validoHasta)}`}
                </p>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-stitch-muted">Versión {p.numeroVersion}</span>
                <Button variant="stitchSecondary" size="stitchSm" onClick={() => setEditor(p.id)}>
                  <EyeIcon className="h-4 w-4" />
                  Ver presupuesto
                </Button>
              </div>
            </li>)}
          </ul>
        </PanelPresupuesto>
        <Pagination page={listado.data.pagina} pageSize={listado.data.tamano} total={listado.data.total}
          onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />
      </>}
  </section>
}

function AbrirEditor({ seleccion, volver }: { seleccion: number | 'nuevo'; volver: () => void }) {
  const [id, setId] = useState(seleccion === 'nuevo' ? undefined : seleccion)
  const [editar, setEditar] = useState(seleccion === 'nuevo')
  const [aviso, setAviso] = useState('')
  const leer = useCallback((signal: AbortSignal) => detallePresupuesto(id!, signal), [id])
  const consulta = useLecturaFinanciera(id === undefined ? null : leer)
  return <>
    <p role="status" aria-atomic="true" className={aviso ? 'mb-3 text-sm text-stitch-muted' : 'sr-only'}>{aviso}</p>
    {consulta.error && !consulta.consultando && (editar || consulta.data?.id !== id)
      ? <ErrorState message="No pudimos abrir el borrador." onRetry={consulta.recargar} />
      : consulta.data && !editar
        ? <RevisionPresupuesto datos={consulta.data} volver={volver} editar={() => setEditar(true)}
          cargando={consulta.data.id !== id} anunciar={setAviso}
          actualizarHistorial={consulta.recargar} actualizandoHistorial={consulta.consultando}
          errorHistorial={Boolean(consulta.error)}
          abrir={(nuevo, editando = false) => { setEditar(editando); setId(nuevo); consulta.recargar() }} />
        : id !== undefined && consulta.data?.id !== id ? <LoadingState label="Cargando presupuesto…" />
        : <EditorPresupuesto key={consulta.data?.revision ?? 'nuevo'} datos={consulta.data}
          volver={consulta.data ? () => setEditar(false) : volver}
          guardado={nuevo => { setEditar(false); setId(nuevo); consulta.recargar() }} />}
  </>
}
