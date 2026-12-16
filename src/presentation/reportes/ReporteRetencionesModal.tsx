import { useCallback, useRef, useState } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import { ApiError } from '../../infrastructure/http/client'
import {
  descargarReporteRetencionesExcel, obtenerReporteRetenciones,
  type DteRetenidoReporte, type FiltrosReporteGeneral, type ReporteRetenciones,
} from '../../infrastructure/http/reportes'
import { descargarBlob } from '../../infrastructure/pdf/pdfFiles'
import { ListadoLocal } from '../ui/ListadoRegistros'
import { formatIsoDateShort } from '../payments/paymentTermsDisplay'
import { mensajeError, monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { EmptyState, ErrorState } from '../ui/States'
import { CabeceraResultado, CargandoReporte, Cifra, Exportar, Importes } from './piezas'
import { CollapsibleSection } from '../ui/Layout'
import { DetalleRetencionModal } from './DetalleRetencionModal'
import { FiltrosPeriodoReporte } from './FiltrosPeriodoReporte'
import { MarcoReporte } from './MarcoReporte'
import { Plegable } from '../ui/Plegable'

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
  if (!reporte) return <CargandoReporte label="Consultando retenciones…" />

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
    <section aria-label="Resultados de retenciones" className="space-y-3 pt-1">
      <CabeceraResultado titulo={`${formatIsoDateShort(reporte.filtros.desde)} a ${formatIsoDateShort(reporte.filtros.hasta)}`}
        acciones={<Exportar descarga={descarga} excel={() => void descargar(reporte, 'xlsx')} pdf={() => void descargar(reporte, 'pdf')} />}>
        <p>{reporte.ambiente} · Corte al {formatIsoDateShort(reporte.fechaCorte)}</p>
        <p>Emisor {reporte.filtros.emisor || 'todos'} · Cliente {reporte.filtros.cliente || 'todos'} · DTE {reporte.filtros.numeroControl || 'todos'}</p>
      </CabeceraResultado>
      {errorDescarga ? <ErrorState message={errorDescarga} size="sm" /> : null}
      <Plegable titulo="Cómo se calcula" className="text-xs text-muted-foreground" tituloClassName="font-medium text-link">
        <p className="mt-1 leading-relaxed">{reporte.alcance}</p>
      </Plegable>
      <section aria-label="Retención total del período">
        <dl className="grid gap-3 sm:grid-cols-2">
          {reporte.totales.map((total) => (
            <Cifra key={total.moneda} etiqueta={'Retención total · ' + total.moneda} valor={monto(total.totalRetenido, total.moneda)}
              tono="principal" nota={`${reporte.documentos.length} DTE con retención`} />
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
  return <ListadoLocal etiqueta="DTE con retención" placeholder="Número de control, cliente, NIT o NRC"
    encabezados={['Número de control', 'Cliente', 'Documento y retención', 'Estado']}
    filas={documentos.map(dte => ({
      id: dte.documentoId, codigo: dte.numeroControl, titulo: dte.cliente,
      texto: [dte.numeroControl, dte.cliente, dte.nit, dte.nrc].join(' '),
      datos: <>
        <p className="text-xs text-muted-foreground">DTE-{dte.tipoDte} · {formatIsoDateShort(dte.fechaEmision)}</p>
        <p className="mb-1 text-xs text-muted-foreground">NIT {dte.nit ?? 'No consta'} · NRC {dte.nrc ?? 'No consta'}</p>
        <Importes filas={[{ etiqueta: 'Retención', valor: monto(dte.retencion, dte.moneda), fuerte: true }]} />
      </>,
      acciones: <Button size="sm" variant="secondary" aria-haspopup="dialog"
        onClick={e => verDetalle(dte, e.currentTarget)}>Ver detalle</Button>,
    }))} />
}
