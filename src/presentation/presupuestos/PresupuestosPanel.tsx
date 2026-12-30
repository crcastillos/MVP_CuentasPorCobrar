import { useCallback, useId, useState } from 'react'
import { detallePresupuesto, listarPresupuestos, type EstadoPresupuesto } from '../../infrastructure/http/presupuestos'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Pagination } from '../documents/components/Pagination'
import { Button } from '../ui/Button'
import { ChevronRightIcon, CloseIcon, PlusIcon, SearchIcon } from '../ui/Icons'
import { ErrorState, LoadingState } from '../ui/States'
import { Badge, Card } from '../ui/Card'
import { PageHeader } from '../ui/Layout'
import { Money } from '../ui/Money'
import { FiltroEstados } from '../ui/FiltroEstados'
import { controlClassName } from '../ui/controls'
import { EditorPresupuesto } from './EditorPresupuesto'
import { RevisionPresupuesto } from './RevisionPresupuesto'
import { estadosPresupuesto, tonoEstado } from './estadosPresupuesto'
import { BadgeVencido, EstadoPresupuestoBadge } from './EstadoPresupuestoBadge'
import { fechaCorta, vigencia } from '../ui/formatos'
import { claseTono } from '../ui/estados'
import { iconos } from '../layout/navegacion'
import { Input } from '@/presentation/shadcn/ui/input'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/presentation/shadcn/ui/table'

const tipos = { '01': 'Factura (DTE-01)', '03': 'Crédito fiscal (DTE-03)' }

function siguientePaso(estado: EstadoPresupuesto, vencido: boolean, soloRevision: boolean) {
  if (soloRevision) return estado === 'enRevision' ? 'Pendiente de decisión' : 'Solo consulta'
  if (vencido) return estado === 'aprobado' ? 'Solo consulta' : estado === 'borrador' ? 'Actualiza la fecha' : 'Puedes crear otra versión'
  return {
    borrador: 'Falta enviarlo a revisión', enRevision: 'Falta la decisión del revisor', observado: 'Crea una versión nueva',
    aprobado: 'Listo para descargar y enviar', rechazado: 'Puedes crear otra versión',
  }[estado]
}

export function PresupuestosPanel({ soloRevision = false }: { soloRevision?: boolean }) {
  const [editor, setEditor] = useState<number | 'nuevo'>()
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(10)
  const [buscar, setBuscar] = useState('')
  const [estado, setEstado] = useState('')
  const idBuscar = useId()
  const leer = useCallback((signal: AbortSignal) => listarPresupuestos(pagina, tamano, buscar, estado, signal),
    [pagina, tamano, buscar, estado])
  const listado = useLecturaFinanciera(editor === undefined ? leer : null)
  if (editor !== undefined) return <AbrirEditor key={editor} seleccion={editor} volver={() => setEditor(undefined)} />
  const filtrado = Boolean(buscar.trim() || estado)
  const limpiar = () => { setBuscar(''); setEstado(''); setPagina(1) }
  const filtros = [['', 'Todos'], ...Object.entries(estadosPresupuesto).filter(([clave]) => !soloRevision || clave !== 'borrador')]
  const crear = !soloRevision && <Button variant="primary" size="md" onClick={() => setEditor('nuevo')}>
    <PlusIcon className="h-[18px] w-[18px]" />
    Crear presupuesto
  </Button>

  return <section className="space-y-4">
    <PageHeader
      eyebrow="Ventas"
      icon={iconos.presupuestos}
      title="Presupuestos"
      description="Gestiona, consulta y da seguimiento a tus cotizaciones comerciales"
      actions={crear} />

    <FiltroEstados etiqueta="Filtrar por estado" valor={estado}
      alCambiar={clave => { setEstado(clave); setPagina(1) }}
      opciones={filtros.map(([clave, texto]) => {
        const conteos = listado.error ? undefined : listado.data?.conteos
        const cantidad = !conteos ? undefined : clave
          ? conteos[clave as EstadoPresupuesto] ?? 0
          : Object.values(conteos).reduce((suma, n) => suma + n, 0)
        return { valor: clave, texto, cantidad }
      })} />

    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-1">
        <label htmlFor={idBuscar} className="sr-only">Buscar presupuesto por cliente o referencia</label>
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate" />
        <Input id={idBuscar} type="search" value={buscar} placeholder="Cliente o referencia (ej. P-11351)"
          onChange={e => { setBuscar(e.target.value); setPagina(1) }} className={`${controlClassName} pl-10`} />
      </div>
      {filtrado && <Button variant="secondary" size="md" onClick={limpiar}>
        <CloseIcon className="h-[18px] w-[18px]" />
        Limpiar filtros
      </Button>}
    </div>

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
          <p className="text-sm font-semibold text-navy">{filtrado ? 'Sin resultados' : 'Aún no hay presupuestos'}</p>
          <p className="max-w-md text-sm leading-5 text-slate">
            {filtrado ? 'Prueba otra búsqueda o limpia los filtros.'
              : soloRevision ? 'Los presupuestos disponibles para revisión aparecerán aquí.'
                : 'Crea el primero, envíalo a revisión y descárgalo cuando esté aprobado.'}
          </p>
          {filtrado ? <Button variant="secondary" size="md" onClick={limpiar}>
            <CloseIcon className="h-[18px] w-[18px]" />
            Limpiar filtros
          </Button> : crear}
        </div>
      </Card>
      : <>
        <Card className="overflow-hidden">
          <div className="hidden overflow-x-auto md:block">
            <Table aria-label="Presupuestos" className="w-full min-w-[760px] border-collapse text-left">
              <TableHeader className="bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <TableRow className="border-b border-border">
                  <TableHead scope="col" className="px-5 py-3">Cliente</TableHead>
                  <TableHead scope="col" className="px-4 py-3">Estado</TableHead>
                  <TableHead scope="col" className="px-4 py-3 text-right">Total</TableHead>
                  <TableHead scope="col" className="px-4 py-3">Vigencia y siguiente paso</TableHead>
                  <TableHead scope="col" className="w-10"><span className="sr-only">Abrir</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-border">
                {listado.data.items.map(p => {
                  const plazo = vigencia(p.validoHasta, p.vencido)
                  return <TableRow key={p.id} onClick={() => setEditor(p.id)}
                    className={`${claseTono[tonoEstado[p.estado]]} cursor-pointer transition-colors hover:bg-muted/50`}>
                    <TableHead scope="row" className="border-l-[5px] border-l-(--estado) px-5 py-3.5 text-left align-middle font-normal whitespace-normal [overflow-wrap:anywhere]">
                      <button type="button" aria-label={`Ver presupuesto P-${p.referencia} de ${p.cliente}`}
                        onClick={e => { e.stopPropagation(); setEditor(p.id) }}
                        className="min-h-6 cursor-pointer text-left text-[15px] font-semibold leading-snug text-foreground hover:underline">
                        {p.cliente}
                      </button>
                      <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                        P-{p.referencia} · Versión {p.numeroVersion}{p.tipo ? ` · ${tipos[p.tipo]}` : ''}
                      </p>
                    </TableHead>
                    <TableCell className="px-4 py-3.5 align-middle">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <EstadoPresupuestoBadge estado={p.estado} />
                        {p.vencido && <BadgeVencido />}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-4 py-3.5 text-right align-middle">
                      <Money value={p.total} className="text-lg font-bold text-foreground" />
                      {p.abono && <AbonoEnListado {...p.abono} />}
                    </TableCell>
                    <TableCell className="px-4 py-3.5 align-middle whitespace-normal">
                      <p className={`text-[13px] font-semibold tabular-nums ${plazo.urgente ? 'text-[#9a3412]' : 'text-foreground'}`}>{plazo.texto}</p>
                      <p className="text-xs text-muted-foreground">{siguientePaso(p.estado, p.vencido, soloRevision)}</p>
                      <p className="text-xs tabular-nums text-muted-foreground">Actualizado {fechaCorta(p.actualizadoEn)}</p>
                    </TableCell>
                    <TableCell className="pr-4 align-middle">
                      <ChevronRightIcon aria-hidden="true" className="size-4 text-slate" />
                    </TableCell>
                  </TableRow>
                })}
              </TableBody>
            </Table>
          </div>
          <ul aria-label="Presupuestos" className="divide-y divide-line md:hidden">
            {listado.data.items.map(p => {
              const plazo = vigencia(p.validoHasta, p.vencido)
              return <li key={p.id} className={claseTono[tonoEstado[p.estado]]}>
                <button type="button" onClick={() => setEditor(p.id)}
                  className="block w-full cursor-pointer space-y-2 border-l-[5px] border-l-(--estado) p-4 text-left">
                  <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <span className="min-w-40 flex-1 text-[15px] font-semibold leading-snug text-foreground [overflow-wrap:anywhere]">{p.cliente}</span>
                    <Money value={p.total} className="ml-auto text-lg font-bold text-foreground" />
                  </span>
                  <span className="block text-xs tabular-nums text-muted-foreground">
                    P-{p.referencia} · Versión {p.numeroVersion}{p.tipo ? ` · ${tipos[p.tipo]}` : ''}
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    <EstadoPresupuestoBadge estado={p.estado} />
                    {p.vencido && <BadgeVencido />}
                  </span>
                  {p.abono && <AbonoEnListado {...p.abono} />}
                  <span className={`block text-[13px] font-semibold tabular-nums ${plazo.urgente ? 'text-[#9a3412]' : 'text-foreground'}`}>{plazo.texto}</span>
                  <span className="block text-xs tabular-nums text-muted-foreground">
                    {siguientePaso(p.estado, p.vencido, soloRevision)} · Actualizado {fechaCorta(p.actualizadoEn)}
                  </span>
                </button>
              </li>
            })}
          </ul>
        </Card>
        <Pagination page={listado.data.pagina} pageSize={listado.data.tamano} total={listado.data.total}
          onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />
      </>}
  </section>
}

function AbonoEnListado({ importe, saldo }: { importe: string; saldo: string }) {
  return <span className="mt-1 block space-y-1 tabular-nums">
    <span className="block"><Badge tone="sky" className="px-2 py-0">Abono <Money value={importe} /></Badge></span>
    <span className="block"><Badge tone="warn" className="px-2 py-0">Saldo <Money value={saldo} /></Badge></span>
  </span>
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
