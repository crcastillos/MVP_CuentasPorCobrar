import { useCallback, useState } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import { ApiError } from '../../infrastructure/http/client'
import { retencionDocumento, type ItemRetencion } from '../../infrastructure/http/cobros'
import {
  descargarReporteRetencionesExcel, obtenerReporteRetenciones,
  type DteRetenidoReporte, type FiltrosReporteGeneral, type ReporteRetenciones,
} from '../../infrastructure/http/reportes'
import { descargarBlob } from '../../infrastructure/pdf/pdfFiles'
import { Pagination } from '../documents/components/Pagination'
import { formatIsoDateShort } from '../payments/paymentTermsDisplay'
import { mensajeError, monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { CollapsibleSection } from '../ui/Layout'
import { FormDialog } from '../ui/FormDialog'
import { DownloadIcon } from '../ui/Icons'
import { FiltrosPeriodoReporte } from './FiltrosPeriodoReporte'

export function ReporteRetencionesModal({ cerrar }: { cerrar: () => void }) {
  const [filtros, setFiltros] = useState<FiltrosReporteGeneral>(() => ({ ...getMonthRange(), ambiente: '01' }))
  const [consulta, setConsulta] = useState(0)
  const [detalle, setDetalle] = useState<DetalleRetencion | null>(null)
  return (
    <>
      <FormDialog open title="DTE con retenciones de renta" size="xl" onClose={() => detalle ? setDetalle(null) : cerrar()}
        footer={<Button variant="secondary" onClick={() => detalle ? setDetalle(null) : cerrar()}>Cerrar</Button>}>
        <div className="space-y-2.5">
          <CollapsibleSection
            title="Filtros del período"
            summary={`${formatIsoDateShort(filtros.desde)}–${formatIsoDateShort(filtros.hasta)}`}
            defaultOpen
          >
            <FiltrosPeriodoReporte prefijo="retenciones" filtros={filtros} aplicar={(nuevos) => {
              setFiltros(nuevos)
              setConsulta((valor) => valor + 1)
            }} />
          </CollapsibleSection>
          <ResultadoRetenciones key={consulta} filtros={filtros} verDetalle={setDetalle} />
        </div>
      </FormDialog>
      {detalle ? <DetalleRetencionModal detalle={detalle} cerrar={() => setDetalle(null)} /> : null}
    </>
  )
}

interface DetalleRetencion {
  dte: DteRetenidoReporte
  cargando: boolean
  items?: ItemRetencion[]
  error?: string
}

function ResultadoRetenciones({ filtros, verDetalle }: {
  filtros: FiltrosReporteGeneral
  verDetalle: (detalle: DetalleRetencion) => void
}) {
  const leer = useCallback((signal: AbortSignal) => obtenerReporteRetenciones(filtros, signal), [filtros])
  const consulta = useLecturaFinanciera(leer)
  const [descarga, setDescarga] = useState<'xlsx' | 'pdf' | null>(null)
  const [errorDescarga, setErrorDescarga] = useState<string>()
  const reporte = consulta.data
  if (consulta.error) return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="text-sm text-danger" role="alert">{consulta.error}</p>
      <Button size="sm" variant="secondary" onClick={consulta.recargar}>Reintentar</Button>
    </div>
  )
  if (!reporte) return <p role="status" className="text-sm text-slate">Consultando retenciones…</p>

  async function descargar(datos: ReporteRetenciones, formato: 'xlsx' | 'pdf') {
    setDescarga(formato)
    setErrorDescarga(undefined)
    try {
      const archivo = formato === 'xlsx' ? await descargarReporteRetencionesExcel(datos)
        : await (await import('../../infrastructure/pdf/reporteRetencionesPdf')).generarReporteRetencionesPdf(datos)
      descargarBlob(archivo, `Retenciones-renta-${datos.filtros.desde}_${datos.filtros.hasta}.${formato}`)
    } catch (causa) {
      if (causa instanceof ApiError && causa.codigo === 'REPORTE_ACTUALIZADO') consulta.recargar()
      setErrorDescarga(mensajeError(causa))
    } finally {
      setDescarga(null)
    }
  }

  return (
    <section aria-label="Resultados de retenciones" className="space-y-2 border-t border-line pt-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 className="font-display text-[14px] font-semibold text-navy">
            {formatIsoDateShort(reporte.filtros.desde)} a {formatIsoDateShort(reporte.filtros.hasta)}
          </h3>
          <p className="text-[10.5px] text-slate">{reporte.ambiente} · Corte al {formatIsoDateShort(reporte.fechaCorte)}</p>
          <p className="break-words text-[10.5px] text-slate">
            Emisor {reporte.filtros.emisor || 'todos'} · Cliente {reporte.filtros.cliente || 'todos'} · DTE {reporte.filtros.numeroControl || 'todos'}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" disabled={descarga !== null} onClick={() => void descargar(reporte, 'xlsx')}>
            <DownloadIcon className="h-4 w-4" />{descarga === 'xlsx' ? 'Preparando Excel…' : 'Descargar Excel'}
          </Button>
          <Button size="sm" variant="secondary" disabled={descarga !== null} onClick={() => void descargar(reporte, 'pdf')}>
            <DownloadIcon className="h-4 w-4" />{descarga === 'pdf' ? 'Preparando PDF…' : 'Descargar PDF'}
          </Button>
        </div>
      </div>
      {errorDescarga ? <p className="text-[11.5px] text-danger" role="alert">{errorDescarga}</p> : null}
      <p className="text-[10.5px] leading-relaxed text-slate">{reporte.alcance}</p>
      <section aria-label="Retención total del período"
        className="grid gap-3 rounded-xl bg-navy px-4 py-3 text-white sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <h4 className="font-display text-sm font-semibold">Retención total</h4>
          <p className="mt-0.5 text-xs text-white/85">{reporte.documentos.length} DTE con retención</p>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-2 sm:justify-end">
          {reporte.totales.map((total) => (
            <div key={total.moneda} className="flex min-w-0 items-baseline gap-2">
              <dt className="text-xs text-white/85">{total.moneda}</dt>
              <dd className="break-words font-display text-lg font-semibold tabular-nums">{monto(total.totalRetenido, total.moneda)}</dd>
            </div>
          ))}
        </dl>
      </section>
      {reporte.documentos.length === 0
        ? <p className="text-sm text-slate">No hay DTE con retención para los filtros consultados.</p>
        : <ListaRetenciones key={reporte.version} documentos={reporte.documentos} verDetalle={verDetalle} />}
    </section>
  )
}

function ListaRetenciones({ documentos, verDetalle }: {
  documentos: DteRetenidoReporte[]
  verDetalle: (detalle: DetalleRetencion) => void
}) {
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(10)
  const inicio = (pagina - 1) * tamano
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <ul aria-label="DTE con retención" className="divide-y divide-line">
        {documentos.slice(inicio, inicio + tamano).map((dte) => (
          <li key={dte.documentoId} className="grid gap-x-4 gap-y-1.5 px-3 py-2.5 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(11rem,auto)] sm:items-center">
            <div className="min-w-0">
              <p className="text-xs text-slate">DTE-{dte.tipoDte} · {formatIsoDateShort(dte.fechaEmision)}</p>
              <p className="break-all font-mono text-xs font-medium text-navy">{dte.numeroControl}</p>
            </div>
            <div className="min-w-0 break-words">
              <p className="text-sm font-medium text-ink">{dte.cliente}</p>
              <dl className="text-xs text-slate">
                <div><dt className="mr-1 inline">NIT</dt><dd className="inline tabular-nums">{dte.nit ?? 'No consta'}</dd></div>
                <div><dt className="mr-1 inline">NRC</dt><dd className="inline tabular-nums">{dte.nrc ?? 'No consta'}</dd></div>
              </dl>
            </div>
            <dl className="min-w-0 sm:text-right">
              <dt className="text-xs text-slate">Retención</dt>
              <dd>
                <button type="button" onClick={() => void cargarDetalleRetencion(dte, verDetalle)}
                  className="break-words rounded font-display text-base font-semibold tabular-nums text-navy underline decoration-transparent underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-sky">
                  {monto(dte.retencion, dte.moneda)}
                </button>
              </dd>
            </dl>
          </li>
        ))}
      </ul>
      {documentos.length > 10 ? <Pagination page={pagina} pageSize={tamano} total={documentos.length}
        onPageChange={setPagina} onPageSizeChange={(valor) => { setTamano(valor); setPagina(1) }} /> : null}
    </div>
  )
}

async function cargarDetalleRetencion(dte: DteRetenidoReporte, verDetalle: (detalle: DetalleRetencion) => void) {
  verDetalle({ dte, cargando: true })
  try {
    const consulta = await retencionDocumento(dte.documentoId)
    const seleccion = new Set(consulta.seleccion)
    const items = consulta.items.filter((item) => seleccion.has(item.id) && item.importe !== null)
    verDetalle({ dte, cargando: false, items })
  } catch {
    verDetalle({ dte, cargando: false, error: 'No se pudo cargar el detalle de la retención.' })
  }
}

function DetalleRetencionModal({ detalle, cerrar }: { detalle: DetalleRetencion; cerrar: () => void }) {
  return (
    <FormDialog open title="Detalle de retención" subtitle={detalle.dte.cliente}
      size="lg" onClose={cerrar} footer={<Button variant="secondary" onClick={cerrar}>Cerrar</Button>}>
      <div className="space-y-3">
        <dl className="grid gap-2 rounded-xl bg-mist px-3 py-2.5 sm:grid-cols-2 lg:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
          <div><dt className="text-[10px] font-semibold uppercase tracking-wide text-slate">Fecha de emisión</dt>
            <dd className="mt-0.5 text-xs font-medium text-ink">{formatIsoDateShort(detalle.dte.fechaEmision)}</dd></div>
          <div className="min-w-0"><dt className="text-[10px] font-semibold uppercase tracking-wide text-slate">Código de generación</dt>
            <dd className="mt-0.5 break-all font-mono text-[10px] text-ink">{detalle.dte.codigoGeneracion || 'No consta'}</dd></div>
          <div className="min-w-0"><dt className="text-[10px] font-semibold uppercase tracking-wide text-slate">Número de control</dt>
            <dd className="mt-0.5 break-all font-mono text-[10px] text-ink">{detalle.dte.numeroControl}</dd></div>
          <div className="min-w-0"><dt className="text-[10px] font-semibold uppercase tracking-wide text-slate">Sello de recepción</dt>
            <dd className="mt-0.5 break-all font-mono text-[10px] text-ink">{detalle.dte.selloRecibido || 'No consta'}</dd></div>
        </dl>
        {detalle.cargando ? <p role="status" className="text-sm text-slate">Consultando detalle…</p>
          : detalle.error ? <p role="alert" className="text-sm text-danger">{detalle.error}</p>
            : <>
              <div className="overflow-hidden rounded-xl border border-line">
                <div className="max-h-[min(55vh,28rem)] overflow-y-auto">
                  <div className="sticky top-0 z-10 grid grid-cols-[minmax(0,1fr)_auto] gap-3 bg-navy px-3 py-2 text-xs font-semibold text-white sm:grid-cols-[minmax(0,1fr)_9rem_8rem]">
                    <span>Ítem</span><span className="hidden sm:block sm:text-right">Base de retención</span>
                    <span className="text-right">Retención</span>
                  </div>
                  <ul className="divide-y divide-line">
                    {detalle.items?.map((item) => (
                      <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_9rem_8rem] sm:items-center sm:gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate">Ítem {item.numero}</p>
                          <p className="break-words text-sm font-medium text-ink">{item.descripcion}</p>
                          <p className="text-xs text-slate sm:hidden">Base de retención {monto(item.base ?? 0, detalle.dte.moneda)}</p>
                        </div>
                        <span className="hidden text-right text-sm tabular-nums text-ink sm:block">{monto(item.base ?? 0, detalle.dte.moneda)}</span>
                        <span className="text-right font-display text-sm font-semibold tabular-nums text-navy">{monto(item.importe ?? 0, detalle.dte.moneda)}</span>
                      </li>
                    ))}
                    {detalle.items?.length === 0 ? <li className="px-3 py-3 text-sm text-slate">No hay ítems asociados a esta retención.</li> : null}
                  </ul>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-mist px-3 py-2 font-semibold text-navy">
                <span>Retención total</span>
                <span className="font-display tabular-nums">{monto(detalle.dte.retencion, detalle.dte.moneda)}</span>
              </div>
            </>}
      </div>
    </FormDialog>
  )
}
