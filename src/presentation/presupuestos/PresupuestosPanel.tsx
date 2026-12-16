import { useCallback, useId, useState } from 'react'
import { detallePresupuesto, listarPresupuestos } from '../../infrastructure/http/presupuestos'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Pagination } from '../documents/components/Pagination'
import { Button } from '../ui/Button'
import { CloseIcon, EyeIcon, FilterIcon, PlusIcon, SearchIcon } from '../ui/Icons'
import { ErrorState, LoadingState } from '../ui/States'
import { Card } from '../ui/Card'
import { PageHeader } from '../ui/Layout'
import { Money } from '../ui/Money'
import { controlClassName } from '../ui/controls'
import { EditorPresupuesto } from './EditorPresupuesto'
import { RevisionPresupuesto } from './RevisionPresupuesto'
import { estadosPresupuesto } from './estadosPresupuesto'
import { BadgeVencido, EstadoPresupuestoBadge } from './EstadoPresupuestoBadge'
import { SelectInput } from '../ui/SelectInput'
import { Input } from '@/presentation/shadcn/ui/input'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/presentation/shadcn/ui/table'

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
    <PageHeader
      title="Presupuestos"
      description="Gestiona, consulta y da seguimiento a tus cotizaciones comerciales"
      actions={!soloRevision && <Button variant="primary" size="md" onClick={() => setEditor('nuevo')}>
        <PlusIcon className="h-[18px] w-[18px]" />
        Crear presupuesto
      </Button>} />

    <Card className="p-4 sm:p-5">
      <div className="space-y-3">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <label htmlFor={idBuscar} className="mb-2 block text-xs font-semibold text-slate">
              Buscar presupuesto
            </label>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate" />
              <Input id={idBuscar} type="search" value={buscar}
                placeholder="Buscar por referencia (ej. P-11351) o nombre del cliente"
                onChange={e => { setBuscar(e.target.value); setPagina(1) }}
                className={`${controlClassName} pl-10`} />
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <Button variant="secondary" size="md" aria-expanded={filtrosAbiertos}
              aria-controls={idFiltros} onClick={() => setFiltrosAbiertos(abierto => !abierto)}>
              <FilterIcon className="h-[18px] w-[18px]" />
              {estado ? 'Filtros activos' : 'Filtros'}
            </Button>
            {(buscar.trim() || estado) && <Button variant="ghost" size="md" onClick={limpiar}>
              <CloseIcon className="h-[18px] w-[18px]" />
              Limpiar filtros
            </Button>}
          </div>
        </div>
        <div id={idFiltros} hidden={!filtrosAbiertos} className="border-t border-line pt-3">
          <div className="max-w-xs">
            <label htmlFor={idEstado} className="mb-2 block text-xs font-semibold text-slate">
              Estado
            </label>
            <SelectInput id={idEstado} value={estado} className={controlClassName}
              onChange={e => { setEstado(e.target.value); setPagina(1) }}>
              <option value="">Todos</option>
              {Object.entries(estadosPresupuesto).filter(([clave]) => !soloRevision || clave !== 'borrador')
                .map(([clave, texto]) => <option key={clave} value={clave}>{texto}</option>)}
            </SelectInput>
          </div>
        </div>
      </div>
    </Card>

    {listado.data && listado.data.total > 0 && !listado.error && <p role="status" className="text-sm text-slate tabular-nums">
      {listado.consultando ? 'Actualizando resultados…'
        : `Mostrando ${listado.data.items.length} de ${listado.data.total} ${listado.data.total === 1 ? 'presupuesto' : 'presupuestos'}`}
    </p>}

    {listado.error ? <Card className="p-4 sm:p-5">
      <ErrorState message="No pudimos cargar los presupuestos. Inténtalo de nuevo." onRetry={listado.recargar} />
    </Card>
      : !listado.data ? <Card className="p-4 sm:p-5">
        <LoadingState label="Cargando presupuestos…" />
      </Card>
      : listado.data.total === 0 ? <Card>
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-soft text-slate-soft">
            <SearchIcon className="h-6 w-6" />
          </span>
          <p className="text-sm font-semibold text-navy">{filtrado ? 'Sin resultados' : 'Aún no hay presupuestos.'}</p>
          <p className="max-w-md text-sm leading-5 text-slate">
            {filtrado ? 'Prueba otra búsqueda o limpia los filtros.'
              : soloRevision ? 'Los presupuestos disponibles para revisión aparecerán aquí.'
                : 'Crea uno para comenzar.'}
          </p>
          {filtrado ? <Button variant="secondary" size="md" onClick={limpiar}>
            <CloseIcon className="h-[18px] w-[18px]" />
            Limpiar filtros
          </Button> : null}
        </div>
      </Card>
      : <>
        <Card className="overflow-hidden">
          <div className="hidden overflow-x-auto md:block">
            <Table aria-label="Presupuestos" className="w-full min-w-[860px] border-collapse text-left">
              <TableHeader className="bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <TableRow className="border-b border-border">
                  <TableHead scope="col" className="px-5 py-3">Cliente y referencia</TableHead>
                  <TableHead scope="col" className="px-5 py-3">Documento y vigencia</TableHead>
                  <TableHead scope="col" className="px-5 py-3 text-right">Monto</TableHead>
                  <TableHead scope="col" className="px-5 py-3">Estado</TableHead>
                  <TableHead scope="col" className="px-5 py-3 text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-border">
                {listado.data.items.map(p => <TableRow key={p.id} className="transition-colors hover:bg-muted/50">
                  <TableHead scope="row" className="px-5 py-4 text-left align-top font-normal [overflow-wrap:anywhere]">
                    <p className="text-[15px] font-semibold leading-snug text-foreground">{p.cliente}</p>
                    <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">P-{p.referencia} · Versión {p.numeroVersion}</p>
                  </TableHead>
                  <TableCell className="px-5 py-4 align-top">
                    <p className="text-[13px] text-foreground">{p.tipo ? tipos[p.tipo] : '—'}</p>
                    {p.validoHasta && <p className="text-xs tabular-nums text-muted-foreground">Válido hasta {fechaCorta(p.validoHasta)}</p>}
                    <p className="text-xs tabular-nums text-muted-foreground">Actualizado {fechaCorta(p.actualizadoEn)}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-5 py-4 text-right align-top tabular-nums">
                    <Money value={p.total} className="text-lg font-bold text-foreground" />
                  </TableCell>
                  <TableCell className="px-5 py-4 align-top">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <EstadoPresupuestoBadge estado={p.estado} />
                      {p.vencido && <BadgeVencido />}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-5 py-3 text-right align-top">
                    <Button variant="secondary" size="sm" onClick={() => setEditor(p.id)}>
                      <EyeIcon className="h-4 w-4" />
                      Ver presupuesto
                    </Button>
                  </TableCell>
                </TableRow>)}
              </TableBody>
            </Table>
          </div>
          <ul aria-label="Presupuestos" className="divide-y divide-line md:hidden">
            {listado.data.items.map(p => <li key={p.id} className="space-y-2.5 p-4">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <h2 className="min-w-40 flex-1 text-[15px] font-semibold leading-snug text-foreground [overflow-wrap:anywhere]">{p.cliente}</h2>
                <Money value={p.total} className="ml-auto text-lg font-bold tabular-nums text-foreground" />
              </div>
              <div className="space-y-0.5 text-xs tabular-nums text-muted-foreground">
                <p>P-{p.referencia} · Versión {p.numeroVersion}{p.tipo ? ' · ' + tipos[p.tipo] : ''}</p>
                <p>
                  Actualizado {fechaCorta(p.actualizadoEn)}
                  {p.validoHasta && ` · Válido hasta ${fechaCorta(p.validoHasta)}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <EstadoPresupuestoBadge estado={p.estado} />
                  {p.vencido && <BadgeVencido />}
                </div>
                <Button variant="secondary" size="sm" className="ml-auto" onClick={() => setEditor(p.id)}>
                  <EyeIcon className="h-4 w-4" />
                  Ver presupuesto
                </Button>
              </div>
            </li>)}
          </ul>
        </Card>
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
    <p role="status" aria-atomic="true" className={aviso ? 'mb-3 text-sm text-slate' : 'sr-only'}>{aviso}</p>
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
