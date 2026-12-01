import { useCallback, useState } from 'react'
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
import { FormDialog } from '../ui/FormDialog'
import { DownloadIcon } from '../ui/Icons'
import { FiltrosPeriodoReporte } from './FiltrosPeriodoReporte'

export function ReporteRetencionesModal({ cerrar }: { cerrar: () => void }) {
  const [filtros, setFiltros] = useState<FiltrosReporteGeneral>(() => ({ ...getMonthRange(), ambiente: '01' }))
  const [consulta, setConsulta] = useState(0)
  return (
    <FormDialog open title="DTE con retenciones de renta" size="lg" onClose={cerrar}
      footer={<Button variant="secondary" onClick={cerrar}>Cerrar</Button>}>
      <div className="space-y-5">
        <FiltrosPeriodoReporte prefijo="retenciones" filtros={filtros} aplicar={(nuevos) => {
          setFiltros(nuevos)
          setConsulta((valor) => valor + 1)
        }} />
        <ResultadoRetenciones key={consulta} filtros={filtros} />
      </div>
    </FormDialog>
  )
}

function ResultadoRetenciones({ filtros }: { filtros: FiltrosReporteGeneral }) {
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
    <section aria-label="Resultados de retenciones" className="space-y-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-navy">
            {formatIsoDateShort(reporte.filtros.desde)} a {formatIsoDateShort(reporte.filtros.hasta)}
          </h3>
          <p className="text-xs text-slate">{reporte.ambiente} · Corte al {formatIsoDateShort(reporte.fechaCorte)}</p>
          <p className="break-words text-xs text-slate">
            Emisor {reporte.filtros.emisor || 'todos'} · Cliente {reporte.filtros.cliente || 'todos'} · DTE {reporte.filtros.numeroControl || 'todos'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={descarga !== null} onClick={() => void descargar(reporte, 'xlsx')}>
            <DownloadIcon className="h-4 w-4" />{descarga === 'xlsx' ? 'Preparando Excel…' : 'Descargar Excel'}
          </Button>
          <Button size="sm" variant="secondary" disabled={descarga !== null} onClick={() => void descargar(reporte, 'pdf')}>
            <DownloadIcon className="h-4 w-4" />{descarga === 'pdf' ? 'Preparando PDF…' : 'Descargar PDF'}
          </Button>
        </div>
      </div>
      {errorDescarga ? <p className="text-sm text-danger" role="alert">{errorDescarga}</p> : null}
      <p className="text-xs leading-relaxed text-slate">{reporte.alcance}</p>
      <section aria-label="Total retenido del período" className="rounded-xl bg-navy px-4 py-3 text-white">
        <h4 className="font-display text-sm font-semibold">Total retenido del período</h4>
        <p className="mt-1 text-xs text-white/85">{reporte.documentos.length} DTE con retención</p>
        <dl className="mt-2 grid gap-2 sm:grid-cols-2">
          {reporte.totales.map((total) => (
            <div key={total.moneda} className="min-w-0">
              <dt className="text-xs text-white/85">{total.moneda}</dt>
              <dd className="break-words font-display text-lg font-semibold tabular-nums">{monto(total.totalRetenido, total.moneda)}</dd>
            </div>
          ))}
        </dl>
      </section>
      {reporte.documentos.length === 0
        ? <p className="text-sm text-slate">No hay DTE con retención para los filtros consultados.</p>
        : <ListaRetenciones key={reporte.version} documentos={reporte.documentos} />}
    </section>
  )
}

function ListaRetenciones({ documentos }: { documentos: DteRetenidoReporte[] }) {
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(10)
  const inicio = (pagina - 1) * tamano
  return (
    <div className="rounded-xl border border-line">
      <ul aria-label="DTE con retención" className="divide-y divide-line">
        {documentos.slice(inicio, inicio + tamano).map((dte) => (
          <li key={dte.documentoId} className="grid gap-2 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem]">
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
              <div><dt className="text-xs text-slate">Total retenido</dt>
                <dd className="break-words font-display text-base font-semibold tabular-nums text-navy">{monto(dte.totalRetenido, dte.moneda)}</dd></div>
              <div className="text-xs text-slate">
                <dt className="mr-1 inline">Declarada en DTE</dt><dd className="inline tabular-nums">{monto(dte.declaradaDte, dte.moneda)}</dd>
              </div>
              <div className="text-xs text-slate">
                <dt className="mr-1 inline">Por ítems</dt><dd className="inline tabular-nums">{monto(dte.porItems, dte.moneda)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
      {documentos.length > 10 ? <Pagination page={pagina} pageSize={tamano} total={documentos.length}
        onPageChange={setPagina} onPageSizeChange={(valor) => { setTamano(valor); setPagina(1) }} /> : null}
    </div>
  )
}
