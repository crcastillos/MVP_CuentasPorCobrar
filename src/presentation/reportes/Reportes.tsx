import { lazy, Suspense, useCallback, useState, type FormEvent, type ReactNode } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import { ApiError } from '../../infrastructure/http/client'
import { listDocuments, type DocumentListItem } from '../../infrastructure/http/dte'
import { descargarReporteExcel, obtenerReporteVenta } from '../../infrastructure/http/reportes'
import { descargarBlob } from '../../infrastructure/pdf/pdfFiles'
import { BookOpenText, ChartColumn, HandCoins, Percent, Receipt } from 'lucide-react'
import { estadoCobro, pasoCobro } from '../documents/components/estadoCobro'
import { InsigniaCobro } from '../documents/components/InsigniaCobro'
import { FichaResumen } from '../ui/FichaResumen'
import { Cifra, CargandoReporte, Exportar, Importes } from './piezas'
import { ListadoRegistros } from '../ui/ListadoRegistros'
import { Pagination } from '../documents/components/Pagination'
import { formatIsoDateShort } from '../payments/paymentTermsDisplay'
import { controlFinanciero, mensajeError, monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { ActionCard } from '../ui/ActionCard'
import { Button } from '../ui/Button'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { CollapsibleSection, PageHeader } from '../ui/Layout'
import { Field } from '../ui/Field'
import { MarcoReporte } from './MarcoReporte'
import { SearchIcon } from '../ui/Icons'
import { ListaAbonos } from './ListaAbonos'
import { ReporteRetencionesModal } from './ReporteRetencionesModal'
import { LibroVentasContribuyentes } from './LibroVentasContribuyentes'
import { SelectInput } from '../ui/SelectInput'
import { Input } from '@/presentation/shadcn/ui/input'
import { DateInput } from '../ui/DateInput'

const ReporteGeneralModal = lazy(() => import('./ReporteGeneralModal').then((modulo) => ({ default: modulo.ReporteGeneralModal })))
const ReporteCarteraModal = lazy(() => import('./ReporteCarteraModal').then((modulo) => ({ default: modulo.ReporteCarteraModal })))

export function Reportes({ permiteLibro = false }: { permiteLibro?: boolean }) {
  const [abierto, setAbierto] = useState<'venta' | 'general' | 'retenciones' | 'cartera' | 'libro' | null>(null)

  if (abierto === 'libro' && permiteLibro)
    return <LibroVentasContribuyentes cerrar={() => setAbierto(null)} />

  if (abierto === 'venta') {
    return <ReporteVentaModal pagina cerrar={() => setAbierto(null)} abrirGeneral={() => setAbierto('general')} />
  }
  if (abierto === 'general') {
    return (
      <Suspense fallback={<LoadingState label="Abriendo resumen…" />}>
        <ReporteGeneralModal pagina cerrar={() => setAbierto(null)} />
      </Suspense>
    )
  }
  if (abierto === 'retenciones') {
    return <ReporteRetencionesModal pagina cerrar={() => setAbierto(null)} />
  }
  if (abierto === 'cartera') {
    return (
      <Suspense fallback={<LoadingState label="Abriendo cuentas por cobrar…" />}>
        <ReporteCarteraModal pagina cerrar={() => setAbierto(null)} />
      </Suspense>
    )
  }

  return (
    <>
      <PageHeader
        eyebrow="Finanzas"
        title="Reportes"
        description="Consulta y descarga información de ventas, cobros y retenciones."
      />
      <div className="space-y-6">
        <GrupoReportes titulo="Cobros y retenciones">
          <ActionCard title="Cuentas por cobrar" description="Saldos, vencimientos, abonos y ajustes por documento."
            Icon={HandCoins} onClick={() => setAbierto('cartera')} ctaLabel="Ver saldos y vencimientos" tone="success" alignStart
            className="border-success-line bg-success-soft/40 md:col-span-2 xl:col-span-1" />
          <ActionCard title="DTE con retenciones de renta" description="Retenciones de ventas por documento y total del período."
            Icon={Percent} onClick={() => setAbierto('retenciones')} ctaLabel="Ver retenciones" tone="warn" alignStart />
        </GrupoReportes>
        <GrupoReportes titulo="Ventas">
          <ActionCard title="Resumen de venta" description="Saldo, cobros y retenciones de una venta."
            Icon={Receipt} onClick={() => setAbierto('venta')} ctaLabel="Elegir una venta" tone="sky" alignStart />
          <ActionCard title="Resumen general de ventas" description="Ingresos, clientes e indicadores fiscales por período."
            Icon={ChartColumn} onClick={() => setAbierto('general')} ctaLabel="Ver indicadores del período" tone="sky" alignStart />
          {permiteLibro && <ActionCard title="Libro de ventas a contribuyentes" description="Detalle mensual por fecha de emisión."
            Icon={BookOpenText} onClick={() => setAbierto('libro')} ctaLabel="Ver libro mensual" tone="sky" alignStart />}
        </GrupoReportes>
      </div>
    </>
  )
}

function GrupoReportes({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="space-y-2.5">
      <h2 className="text-base font-semibold text-navy">{titulo}</h2>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{children}</div>
    </section>
  )
}

type Filtros = { cliente: string; numeroControl: string; fechaDesde: string; fechaHasta: string; condicionPago: string }
const sinFiltros: Filtros = { cliente: '', numeroControl: '', fechaDesde: '', fechaHasta: '', condicionPago: '' }

function ReporteVentaModal({ cerrar, abrirGeneral, pagina = false }: { cerrar: () => void; abrirGeneral: () => void; pagina?: boolean }) {
  const [seleccion, setSeleccion] = useState<DocumentListItem | null>(null)
  const [filtros, setFiltros] = useState<Filtros>(() => {
    const { desde, hasta } = getMonthRange()
    return { ...sinFiltros, fechaDesde: desde, fechaHasta: hasta }
  })
  return (
    <MarcoReporte pagina={pagina} title="Resumen de venta" size="lg" onClose={cerrar}
      footer={<>
        {!seleccion ? <Button variant="secondary" onClick={abrirGeneral}>Ver resumen general</Button> : null}
        {pagina ? null : <Button variant="secondary" onClick={cerrar}>Cerrar</Button>}
      </>}>
      {seleccion ? (
        <div className="space-y-3">
          <Button size="sm" variant="secondary" onClick={() => setSeleccion(null)}>Elegir otra venta</Button>
          <VistaReporte key={seleccion.id} id={seleccion.id} pendienteFiscal={seleccion.estado === 'PendienteFiscal'} />
        </div>
      ) : <SelectorVenta filtros={filtros} aplicar={setFiltros} elegir={setSeleccion} />}
    </MarcoReporte>
  )
}

function SelectorVenta({ filtros, aplicar, elegir }: {
  filtros: Filtros
  aplicar: (filtros: Filtros) => void
  elegir: (venta: DocumentListItem) => void
}) {
  const [borrador, setBorrador] = useState(filtros)

  function buscar(e: FormEvent) {
    e.preventDefault()
    aplicar({ ...borrador, cliente: borrador.cliente.trim(), numeroControl: borrador.numeroControl.trim() })
  }

  return (
    <div className="space-y-3">
      <CollapsibleSection
        title="Filtros de búsqueda"
        summary={`${formatIsoDateShort(filtros.fechaDesde)}–${formatIsoDateShort(filtros.fechaHasta)}${filtros.cliente ? ` · ${filtros.cliente}` : ''}`}
        defaultOpen
      >
        <form onSubmit={buscar} className="grid gap-2 sm:grid-cols-6 sm:items-end">
          <div className="sm:col-span-3">
            <Field label="Cliente" htmlFor="reporte-cliente">
              <Input id="reporte-cliente" className={controlFinanciero} value={borrador.cliente}
                onChange={(e) => setBorrador({ ...borrador, cliente: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-3">
            <Field label="Número de control" htmlFor="reporte-control">
              <Input id="reporte-control" className={controlFinanciero} value={borrador.numeroControl}
                onChange={(e) => setBorrador({ ...borrador, numeroControl: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Emisión desde" htmlFor="reporte-venta-desde">
              <DateInput id="reporte-venta-desde" className={controlFinanciero} value={borrador.fechaDesde}
                max={borrador.fechaHasta || undefined} onChange={(e) => setBorrador({ ...borrador, fechaDesde: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Emisión hasta" htmlFor="reporte-venta-hasta">
              <DateInput id="reporte-venta-hasta" className={controlFinanciero} value={borrador.fechaHasta}
                min={borrador.fechaDesde || undefined} onChange={(e) => setBorrador({ ...borrador, fechaHasta: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Condición de pago" htmlFor="reporte-venta-condicion">
              <SelectInput id="reporte-venta-condicion" className={controlFinanciero} value={borrador.condicionPago}
                onChange={(e) => setBorrador({ ...borrador, condicionPago: e.target.value })}>
                <option value="">Todas</option><option value="CONTADO">Contado</option>
                <option value="CREDITO">Crédito</option><option value="PENDIENTE">Pendiente de asignación</option>
              </SelectInput>
            </Field>
          </div>
          <div className="flex flex-wrap justify-end gap-2 sm:col-span-6">
            <Button size="sm" variant="secondary" onClick={() => { setBorrador(sinFiltros); aplicar(sinFiltros) }}>Limpiar filtros</Button>
            <Button size="sm" icon={SearchIcon} type="submit">Buscar ventas</Button>
          </div>
        </form>
      </CollapsibleSection>
      <ResultadosVentas key={JSON.stringify(filtros)} filtros={filtros} elegir={elegir} />
    </div>
  )
}

function ResultadosVentas({ filtros, elegir }: { filtros: Filtros; elegir: (venta: DocumentListItem) => void }) {
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(10)
  const leer = useCallback((signal: AbortSignal) => listDocuments({
    ...filtros, page, pageSize: size, soloVentas: true,
  }, signal), [filtros, page, size])
  const consulta = useLecturaFinanciera(leer)
  if (consulta.error) return <ErrorLectura mensaje={consulta.error} reintentar={consulta.recargar} />
  if (!consulta.data) return <CargandoReporte label="Buscando ventas…" />
  const { items, total } = consulta.data
  if (total === 0) return <EmptyState title="No hay ventas que coincidan con la búsqueda." />
  return (
    <div className="space-y-3">
      <ListadoRegistros etiqueta="Ventas registradas" total={total}
        encabezados={['Número de control', 'Cliente', 'Importes y fecha', 'Estado']}
        filas={items.map(venta => {
          const moneda = venta.moneda ?? 'USD'
          const estado = estadoCobro({ saldo: venta.saldoPendiente, condicionPago: venta.condicionPago, fechaVencimiento: venta.fechaVencimiento })
          return {
            id: venta.id, codigo: venta.numeroControl ?? `Venta ${venta.id}`, titulo: venta.receptorNombre,
            datos: <>
              <p className="mb-1 text-xs text-muted-foreground">Emitido el {formatIsoDateShort(venta.fechaEmision)}</p>
              {venta.estado === 'PendienteFiscal' && <p className="text-sm text-warning">Datos fiscales pendientes</p>}
              <Importes filas={[
                { etiqueta: 'Total del documento', valor: monto(venta.totalPagar, moneda) },
                ...(venta.saldoPendiente != null ? [{ etiqueta: 'Saldo', valor: monto(venta.saldoPendiente, moneda), fuerte: true }] : []),
              ]} />
            </>,
            estado: estado ? <InsigniaCobro {...estado} /> : undefined,
            acciones: <Button size="sm" variant="info" onClick={() => elegir(venta)}>Ver detalle</Button>,
          }
        })} />
      <Pagination page={consulta.data.page} pageSize={consulta.data.pageSize} total={total}
        onPageChange={setPage} onPageSizeChange={(valor) => { setSize(valor); setPage(1) }} />
    </div>
  )
}

function VistaReporte({ id, pendienteFiscal }: { id: number; pendienteFiscal: boolean }) {
  const leer = useCallback((signal: AbortSignal) => obtenerReporteVenta(id, signal), [id])
  const consulta = useLecturaFinanciera(leer)
  const [descarga, setDescarga] = useState<'pdf' | 'xlsx' | null>(null)
  const [error, setError] = useState<string>()
  const reporte = consulta.data
  if (!reporte) return consulta.error ? <ErrorLectura mensaje={consulta.error} reintentar={consulta.recargar} />
    : <CargandoReporte label="Preparando resumen…" />

  const r = reporte.resumen
  const moneda = r.moneda
  const paso = pasoCobro({ saldo: r.saldo, condicionPago: r.condicionPago, fechaVencimiento: r.fechaVencimiento, vencido: r.vencido })

  async function descargar(formato: 'pdf' | 'xlsx') {
    if (!reporte || descarga || pendienteFiscal) return
    setDescarga(formato)
    setError(undefined)
    try {
      const archivo = formato === 'pdf'
        ? await (await import('../../infrastructure/pdf/reporteVentaPdf')).generarReporteVentaPdf(reporte)
        : await descargarReporteExcel(reporte)
      const codigo = reporte.numeroControl.replace(/[^a-z0-9_-]/gi, '-')
      descargarBlob(archivo, `Resumen-venta-${codigo}.${formato}`)
    } catch (causa) {
      if (causa instanceof ApiError && causa.codigo === 'REPORTE_ACTUALIZADO') consulta.recargar()
      setError(mensajeError(causa))
    } finally {
      setDescarga(null)
    }
  }

  return (
    <div className="space-y-4">
      <FichaResumen tono={paso.tono} titulo={reporte.cliente} etiquetaCifra="Saldo a la fecha" cifra={monto(r.saldo, moneda)}
        insignias={<>
          <InsigniaCobro tono={paso.tono} texto={reporte.estado} />
          <span className="break-all text-xs text-slate">{reporte.numeroControl ?? `Venta ${id}`}</span>
          {pendienteFiscal && <span className="rounded bg-warning-soft px-2 py-1 text-xs text-warning">Datos fiscales pendientes</span>}
        </>}
        etiquetaAcciones="Descargas del resumen"
        acciones={<div className="col-span-2">
          {pendienteFiscal ? <p className="text-sm text-slate">Completa los datos fiscales para descargar el documento.</p> : <Exportar descarga={descarga} excel={() => void descargar('xlsx')} pdf={() => void descargar('pdf')} />}
        </div>}>
        <p className="font-semibold">{paso.texto}</p>
      </FichaResumen>
      {error ? <ErrorState message={error} size="sm" /> : null}
      {consulta.error ? <ErrorLectura mensaje={consulta.error} reintentar={consulta.recargar} /> : null}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-border bg-card p-4 text-[13px] sm:grid-cols-4">
        <Dato etiqueta="Emisión" valor={formatIsoDateShort(reporte.fechaEmision)} />
        <Dato etiqueta="Condición" valor={reporte.condicion} />
        <Dato etiqueta="Vencimiento" valor={r.fechaVencimiento ? formatIsoDateShort(r.fechaVencimiento) : 'No aplica'} />
        <Dato etiqueta="Corte" valor={formatIsoDateShort(reporte.fechaCorte)} />
        {r.retencionFiscal > 0 ? <Dato etiqueta="Retención fiscal" valor={monto(r.retencionFiscal, moneda)} /> : null}
      </dl>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra etiqueta="Total de la venta" valor={monto(r.totalPagar, moneda)} />
        <Cifra etiqueta="Total abonado" valor={monto(r.totalCobrado, moneda)} tono="positivo" />
        <Cifra etiqueta="Retenciones" valor={monto(r.totalRetenido, moneda)} />
        <Cifra etiqueta="Notas de crédito" valor={monto(r.totalNotas, moneda)} />
      </dl>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Abonos y pagos</h3>
        <ListaAbonos cobros={reporte.cobros} moneda={moneda} />
      </section>
    </div>
  )
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return <div><dt className="text-xs text-muted-foreground">{etiqueta}</dt><dd className="mt-0.5 font-medium text-foreground">{valor}</dd></div>
}

function ErrorLectura({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return <ErrorState message={mensaje} onRetry={reintentar} />
}
