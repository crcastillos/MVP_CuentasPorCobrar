import { lazy, Suspense, useCallback, useState, type FormEvent } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import { horaCapturada } from '../../domain/payments/fechaCobro'
import { ApiError } from '../../infrastructure/http/client'
import { listDocuments, type DocumentListItem } from '../../infrastructure/http/dte'
import { descargarReporteExcel, obtenerReporteVenta } from '../../infrastructure/http/reportes'
import { descargarBlob } from '../../infrastructure/pdf/pdfFiles'
import { Pagination } from '../documents/components/Pagination'
import { formatIsoDateShort } from '../payments/paymentTermsDisplay'
import { controlFinanciero, mensajeError, monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Badge } from '../ui/Card'
import { Button } from '../ui/Button'
import { CollapsibleSection, KpiStrip, PageHeader } from '../ui/Layout'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { CashIcon, DownloadIcon, ReporteVentaIcon, ResumenGeneralIcon, RetencionesIcon } from '../ui/Icons'
import { ReporteRetencionesModal } from './ReporteRetencionesModal'

const ReporteGeneralModal = lazy(() => import('./ReporteGeneralModal').then((modulo) => ({ default: modulo.ReporteGeneralModal })))
const ReporteCarteraModal = lazy(() => import('./ReporteCarteraModal').then((modulo) => ({ default: modulo.ReporteCarteraModal })))

export function Reportes() {
  const [abierto, setAbierto] = useState<'venta' | 'general' | 'retenciones' | 'cartera' | null>(null)
  return (
    <>
      <PageHeader
        eyebrow="Finanzas"
        title="Reportes"
        description="Consulta y descarga información de ventas, cobros y retenciones."
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <TarjetaReporte titulo="Resumen de venta" detalle="Saldo, cobros y retenciones de una venta."
          Icono={ReporteVentaIcon} abrir={() => setAbierto('venta')} />
        <TarjetaReporte titulo="Resumen general de ventas" detalle="Ingresos, clientes e indicadores fiscales por período."
          Icono={ResumenGeneralIcon} abrir={() => setAbierto('general')} />
        <TarjetaReporte titulo="DTE con retenciones de renta" detalle="Retenciones de ventas por documento y total del período."
          Icono={RetencionesIcon} abrir={() => setAbierto('retenciones')} />
        <TarjetaReporte titulo="Cuentas por cobrar" detalle="Saldos, vencimientos, abonos y ajustes por documento."
          Icono={CashIcon} abrir={() => setAbierto('cartera')} />
      </div>
      {abierto === 'venta' ? <ReporteVentaModal cerrar={() => setAbierto(null)} abrirGeneral={() => setAbierto('general')} /> : null}
      {abierto === 'general' ? (
        <Suspense fallback={<p className="mt-3 text-sm text-slate" role="status">Abriendo resumen…</p>}>
          <ReporteGeneralModal cerrar={() => setAbierto(null)} />
        </Suspense>
      ) : null}
      {abierto === 'retenciones' ? <ReporteRetencionesModal cerrar={() => setAbierto(null)} /> : null}
      {abierto === 'cartera' ? (
        <Suspense fallback={<p className="mt-3 text-sm text-slate" role="status">Abriendo cuentas por cobrar…</p>}>
          <ReporteCarteraModal cerrar={() => setAbierto(null)} />
        </Suspense>
      ) : null}
    </>
  )
}

function TarjetaReporte({ titulo, detalle, Icono, abrir }: {
  titulo: string
  detalle: string
  Icono: typeof ReporteVentaIcon
  abrir: () => void
}) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={abrir}
      className="group flex h-full flex-col items-start gap-3 rounded-xl border border-line bg-white p-4 text-left shadow-[0_14px_35px_-28px_rgba(15,47,99,0.4)] transition-colors hover:border-navy/40 hover:bg-[#f8fbff] focus-visible:outline-2 focus-visible:outline-navy">
      <span className="grid h-10 w-10 place-items-center rounded-lg bg-sky-soft text-navy"><Icono className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[14px] font-semibold text-navy">{titulo}</span>
        <span className="mt-1 block text-[11.5px] leading-snug text-slate">{detalle}</span>
      </span>
      <span className="text-[11px] font-medium text-sky group-hover:underline">Abrir reporte →</span>
    </button>
  )
}

type Filtros = { cliente: string; numeroControl: string; fechaDesde: string; fechaHasta: string; condicionPago: string }
const sinFiltros: Filtros = { cliente: '', numeroControl: '', fechaDesde: '', fechaHasta: '', condicionPago: '' }

function ReporteVentaModal({ cerrar, abrirGeneral }: { cerrar: () => void; abrirGeneral: () => void }) {
  const [seleccion, setSeleccion] = useState<DocumentListItem | null>(null)
  const [filtros, setFiltros] = useState<Filtros>(() => {
    const { desde, hasta } = getMonthRange()
    return { ...sinFiltros, fechaDesde: desde, fechaHasta: hasta }
  })
  return (
    <FormDialog open title="Resumen de venta" size="lg" onClose={cerrar}
      footer={<>
        {!seleccion ? <Button variant="secondary" onClick={abrirGeneral}>Ver resumen general</Button> : null}
        <Button variant="secondary" onClick={cerrar}>Cerrar</Button>
      </>}>
      {seleccion ? (
        <div className="space-y-3">
          <Button size="sm" variant="secondary" onClick={() => setSeleccion(null)}>Elegir otra venta</Button>
          <VistaReporte key={seleccion.id} id={seleccion.id} />
        </div>
      ) : <SelectorVenta filtros={filtros} aplicar={setFiltros} elegir={setSeleccion} />}
    </FormDialog>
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
              <input id="reporte-cliente" className={controlFinanciero} value={borrador.cliente}
                onChange={(e) => setBorrador({ ...borrador, cliente: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-3">
            <Field label="Número de control" htmlFor="reporte-control">
              <input id="reporte-control" className={controlFinanciero} value={borrador.numeroControl}
                onChange={(e) => setBorrador({ ...borrador, numeroControl: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Emisión desde" htmlFor="reporte-venta-desde">
              <input id="reporte-venta-desde" type="date" className={controlFinanciero} value={borrador.fechaDesde}
                max={borrador.fechaHasta || undefined} onChange={(e) => setBorrador({ ...borrador, fechaDesde: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Emisión hasta" htmlFor="reporte-venta-hasta">
              <input id="reporte-venta-hasta" type="date" className={controlFinanciero} value={borrador.fechaHasta}
                min={borrador.fechaDesde || undefined} onChange={(e) => setBorrador({ ...borrador, fechaHasta: e.target.value })} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Condición de pago" htmlFor="reporte-venta-condicion">
              <select id="reporte-venta-condicion" className={controlFinanciero} value={borrador.condicionPago}
                onChange={(e) => setBorrador({ ...borrador, condicionPago: e.target.value })}>
                <option value="">Todas</option><option value="CONTADO">Contado</option>
                <option value="CREDITO">Crédito</option><option value="PENDIENTE">Sin asignar</option>
              </select>
            </Field>
          </div>
          <div className="flex flex-wrap justify-end gap-2 sm:col-span-6">
            <Button size="sm" variant="secondary" onClick={() => { setBorrador(sinFiltros); aplicar(sinFiltros) }}>Limpiar</Button>
            <Button size="sm" type="submit">Buscar ventas</Button>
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
  if (!consulta.data) return <p role="status" className="text-sm text-slate">Buscando ventas…</p>
  const { items, total } = consulta.data
  if (total === 0) return <p className="text-sm text-slate">No hay ventas que coincidan con la búsqueda.</p>
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <ul aria-label="Ventas registradas" className="divide-y divide-line">
        {items.map((venta) => (
          <li key={venta.id}>
            <button type="button" onClick={() => elegir(venta)}
              className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2.5 text-left hover:bg-mist focus-visible:outline-2 focus-visible:outline-navy">
              <span className="min-w-0 basis-full sm:flex-1">
                <span className="block break-words text-sm font-medium text-navy">{venta.receptorNombre}</span>
                <span className="block break-all text-xs text-slate">{venta.numeroControl} · {formatIsoDateShort(venta.fechaEmision)}</span>
              </span>
              <span className="flex flex-wrap gap-x-4 gap-y-1 sm:text-right">
                <span>
                  <span className="block text-xs text-slate">Total del documento</span>
                  <span className="block text-sm font-semibold tabular-nums text-navy">
                    {monto(venta.totalPagar, venta.moneda ?? 'USD')}
                  </span>
                </span>
                {venta.saldoPendiente != null ? (
                  <span className="sm:min-w-24">
                    <span className="block text-xs text-slate">Saldo</span>
                    <span className="block text-sm font-medium tabular-nums text-navy">
                      {monto(venta.saldoPendiente, venta.moneda ?? 'USD')}
                    </span>
                  </span>
                ) : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Pagination page={consulta.data.page} pageSize={consulta.data.pageSize} total={total}
        onPageChange={setPage} onPageSizeChange={(valor) => { setSize(valor); setPage(1) }} />
    </div>
  )
}

function VistaReporte({ id }: { id: number }) {
  const leer = useCallback((signal: AbortSignal) => obtenerReporteVenta(id, signal), [id])
  const consulta = useLecturaFinanciera(leer)
  const [descarga, setDescarga] = useState<'pdf' | 'xlsx' | null>(null)
  const [error, setError] = useState<string>()
  const reporte = consulta.data
  if (!reporte) return consulta.error ? <ErrorLectura mensaje={consulta.error} reintentar={consulta.recargar} />
    : <p role="status" className="text-sm text-slate">Preparando resumen…</p>

  const r = reporte.resumen
  const moneda = r.moneda
  const tonoEstado = r.vencido ? 'warn' : r.estado === 'LIQUIDADO' ? 'teal' : 'sky'

  async function descargar(formato: 'pdf' | 'xlsx') {
    if (!reporte || descarga) return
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
    <div className="space-y-3">
      <section className="rounded-xl bg-navy p-3.5 text-white">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="break-words font-display text-[14px] font-semibold">{reporte.cliente}</h3>
            <p className="mt-0.5 break-all text-[10.5px] text-white/85">{reporte.numeroControl}</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-white/85">Saldo a la fecha</p>
            <p className="font-display text-[20px] font-semibold tabular-nums">{monto(r.saldo, moneda)}</p>
          </div>
        </div>
      </section>
      <KpiStrip
        items={[
          { label: 'Total de la venta', value: monto(r.totalPagar, moneda) },
          { label: 'Total abonado', value: monto(r.totalCobrado, moneda), tone: 'teal' },
          { label: 'Retenciones', value: monto(r.totalRetenido, moneda) },
          { label: 'Notas de crédito', value: monto(r.totalNotas, moneda) },
        ]}
      />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-line px-3 py-2.5 text-[11px] sm:grid-cols-5">
        <Dato etiqueta="Corte" valor={formatIsoDateShort(reporte.fechaCorte)} />
        <Dato etiqueta="Emisión" valor={formatIsoDateShort(reporte.fechaEmision)} />
        <Dato etiqueta="Condición" valor={reporte.condicion} />
        <Dato etiqueta="Vencimiento" valor={r.fechaVencimiento ? formatIsoDateShort(r.fechaVencimiento) : 'No aplica'} />
        <div>
          <dt className="text-[10px] text-slate">Estado</dt>
          <dd className="mt-0.5"><Badge tone={tonoEstado}>{reporte.estado}</Badge></dd>
        </div>
        {r.retencionFiscal > 0 ? <Dato etiqueta="Retención fiscal" valor={monto(r.retencionFiscal, moneda)} /> : null}
      </dl>
      <section className="space-y-2 border-t border-line pt-2.5">
        <h3 className="font-display text-[12.5px] font-semibold text-navy">Abonos y pagos</h3>
        {reporte.cobros.length === 0 ? <p className="text-[11.5px] text-slate">Sin abonos ni pagos registrados.</p> : (
          <ul className="max-h-56 divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {reporte.cobros.map((cobro) => (
              <li key={cobro.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2">
                <div className="min-w-0">
                  <p className="break-words text-[12px] font-medium text-ink">{cobro.otroMedio ?? cobro.forma}</p>
                  <p className="text-[10.5px] text-slate">{horaCapturada(cobro.fechaUtc, cobro.desfaseMinutos)}</p>
                  {cobro.banco || cobro.referencia ? <p className="break-words text-[10.5px] text-slate">
                    {[cobro.banco, cobro.referencia ? `Ref. ${cobro.referencia}` : null].filter(Boolean).join(' · ')}
                  </p> : null}
                  {cobro.comentario ? <p className="break-words text-[10.5px] text-slate">{cobro.comentario}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  {cobro.anulado ? <Badge tone="danger">Anulado</Badge> : null}
                  <p className="text-[12px] font-medium tabular-nums text-navy">{monto(cobro.importe, moneda)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" disabled={descarga !== null} onClick={() => void descargar('xlsx')}>
          <DownloadIcon className="h-4 w-4" />{descarga === 'xlsx' ? 'Preparando Excel…' : 'Descargar Excel'}
        </Button>
        <Button size="sm" variant="secondary" disabled={descarga !== null} onClick={() => void descargar('pdf')}>
          <DownloadIcon className="h-4 w-4" />{descarga === 'pdf' ? 'Preparando PDF…' : 'Descargar PDF'}
        </Button>
      </div>
      {error ? <p role="alert" className="text-[11.5px] text-danger">{error}</p> : null}
      {consulta.error ? <ErrorLectura mensaje={consulta.error} reintentar={consulta.recargar} /> : null}
    </div>
  )
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return <div><dt className="text-[10px] text-slate">{etiqueta}</dt><dd className="mt-0.5 font-medium text-ink">{valor}</dd></div>
}

function ErrorLectura({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return <div className="flex flex-wrap items-center gap-2"><p role="alert" className="text-sm text-danger">{mensaje}</p>
    <Button size="sm" variant="secondary" onClick={reintentar}>Reintentar</Button></div>
}
