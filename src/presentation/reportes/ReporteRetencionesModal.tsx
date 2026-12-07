import { useCallback, useRef, useState } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import { ApiError } from '../../infrastructure/http/client'
import {
  descargarReporteRetencionesExcel, obtenerReporteRetenciones,
  type DteRetenidoReporte, type FiltrosReporteGeneral, type ReporteRetenciones,
} from '../../infrastructure/http/reportes'
import { descargarBlob } from '../../infrastructure/pdf/pdfFiles'
import { Pagination } from '../documents/components/Pagination'
import { formatIsoDateShort } from '../payments/paymentTermsDisplay'
import { mensajeError, monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { CollapsibleSection } from '../ui/Layout'
import { DownloadIcon } from '../ui/Icons'
import { DetalleRetencionModal } from './DetalleRetencionModal'
import { FiltrosPeriodoReporte } from './FiltrosPeriodoReporte'
import { MarcoReporte } from './MarcoReporte'

type VerDetalle = (dte: DteRetenidoReporte, origen: HTMLButtonElement) => void

export function ReporteRetencionesModal({ cerrar, pagina = false }: { cerrar: () => void; pagina?: boolean }) {
  const [filtros, setFiltros] = useState<FiltrosReporteGeneral>(() => ({ ...getMonthRange(), ambiente: '01' }))
  const [consulta, setConsulta] = useState(0)
  const [detalle, setDetalle] = useState<DteRetenidoReporte | null>(null)
  const origenDetalle = useRef<HTMLButtonElement | null>(null)
  const verDetalle: VerDetalle = (dte, origen) => {
    origenDetalle.current = origen
    setDetalle(dte)
  }

  function cerrarDetalle() {
    setDetalle(null)
    window.requestAnimationFrame(() => origenDetalle.current?.focus({ preventScroll: true }))
  }

  return (
    <>
      <MarcoReporte pagina={pagina} title="DTE con retenciones de renta" size="xl" onClose={cerrar} suspended={detalle !== null}
        footer={pagina ? undefined : <Button variant="secondary" onClick={cerrar}>Cerrar</Button>}>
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
          <ResultadoRetenciones key={consulta} filtros={filtros} verDetalle={verDetalle} />
        </div>
      </MarcoReporte>
      {detalle ? <DetalleRetencionModal dte={detalle} cerrar={cerrarDetalle} /> : null}
    </>
  )
}

function ResultadoRetenciones({ filtros, verDetalle }: {
  filtros: FiltrosReporteGeneral
  verDetalle: VerDetalle
}) {
  const leer = useCallback((signal: AbortSignal) => obtenerReporteRetenciones(filtros, signal), [filtros])
  const consulta = useLecturaFinanciera(leer)
  const [descarga, setDescarga] = useState<'xlsx' | 'pdf' | null>(null)
  const [errorDescarga, setErrorDescarga] = useState<string>()
  const reporte = consulta.data
  if (consulta.error) return (
    <ErrorState message={consulta.error} onRetry={consulta.recargar} />
  )
  if (!reporte) return <LoadingState label="Consultando retenciones…" />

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
          <p className="text-xs text-slate">{reporte.ambiente} · Corte al {formatIsoDateShort(reporte.fechaCorte)}</p>
          <p className="break-words text-xs text-slate">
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
      {errorDescarga ? <ErrorState message={errorDescarga} size="sm" /> : null}
      <details className="text-xs text-slate">
        <summary className="cursor-pointer font-medium text-link">Cómo se calcula</summary>
        <p className="mt-1 leading-relaxed">{reporte.alcance}</p>
      </details>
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
        ? <EmptyState title="No hay DTE con retención para los filtros consultados." />
        : <ListaRetenciones key={reporte.version} documentos={reporte.documentos} verDetalle={verDetalle} />}
    </section>
  )
}

function ListaRetenciones({ documentos, verDetalle }: {
  documentos: DteRetenidoReporte[]
  verDetalle: VerDetalle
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
                <button type="button" aria-haspopup="dialog" onClick={(evento) => verDetalle(dte, evento.currentTarget)}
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
