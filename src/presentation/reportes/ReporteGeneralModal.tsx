import { useCallback, useState } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import { ApiError } from '../../infrastructure/http/client'
import {
  descargarReporteGeneralExcel, obtenerReporteGeneral,
  type FiltrosResumenVentas, type GrupoReporteGeneral, type ReporteGeneralVentas,
} from '../../infrastructure/http/reportes'
import { descargarBlob } from '../../infrastructure/pdf/pdfFiles'
import { formatIsoDateShort } from '../payments/paymentTermsDisplay'
import { mensajeError, monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { EmptyState, ErrorState } from '../ui/States'
import { CabeceraResultado, CargandoReporte, Cifra, Exportar } from './piezas'
import { CollapsibleSection } from '../ui/Layout'
import { FiltrosResumenVentasForm } from './FiltrosResumenVentasForm'
import { MarcoReporte } from './MarcoReporte'
import { Plegable } from '../ui/Plegable'

const filtrosIniciales = (): FiltrosResumenVentas => ({ ...getMonthRange(), ambiente: '01' })

export function ReporteGeneralModal({ cerrar, pagina = false }: { cerrar: () => void; pagina?: boolean }) {
  const [filtros, setFiltros] = useState(filtrosIniciales)
  const [revision, setRevision] = useState(0)

  function aplicar(nuevos: FiltrosResumenVentas) {
    setFiltros(nuevos)
    setRevision((valor) => valor + 1)
  }

  return (
    <MarcoReporte pagina={pagina} title="Resumen general de ventas" size="lg" onClose={cerrar}
      footer={pagina ? undefined : <Button variant="secondary" onClick={cerrar}>Cerrar</Button>}>
      <div className="space-y-3">
        <CollapsibleSection
          title="Filtros del período"
          summary={`${formatIsoDateShort(filtros.desde)}–${formatIsoDateShort(filtros.hasta)}`}
          defaultOpen
        >
          <FiltrosResumenVentasForm filtros={filtros} aplicar={aplicar} />
        </CollapsibleSection>
        <ResultadoGeneral key={revision} filtros={filtros} />
      </div>
    </MarcoReporte>
  )
}

function ResultadoGeneral({ filtros }: { filtros: FiltrosResumenVentas }) {
  const leer = useCallback((signal: AbortSignal) => obtenerReporteGeneral(filtros, signal), [filtros])
  const consulta = useLecturaFinanciera(leer)
  const [descarga, setDescarga] = useState<'xlsx' | 'pdf' | null>(null)
  const [error, setError] = useState<string>()
  const reporte = consulta.data
  if (consulta.error && !reporte) return <ErrorState message={consulta.error} onRetry={consulta.recargar} />
  if (!reporte) return <CargandoReporte label="Consultando el período…" />

  async function descargar(datos: ReporteGeneralVentas, formato: 'xlsx' | 'pdf') {
    setDescarga(formato)
    setError(undefined)
    try {
      const archivo = formato === 'xlsx' ? await descargarReporteGeneralExcel(datos)
        : await (await import('../../infrastructure/pdf/reporteGeneralVentasPdf')).generarReporteGeneralPdf(datos)
      descargarBlob(archivo, `Resumen-general-${datos.filtros.desde}_${datos.filtros.hasta}.${formato}`)
    } catch (causa) {
      if (causa instanceof ApiError && causa.codigo === 'REPORTE_ACTUALIZADO') consulta.recargar()
      setError(mensajeError(causa))
    } finally {
      setDescarga(null)
    }
  }

  return (
    <section className="space-y-4 pt-1" aria-label="Resultados del período">
      <CabeceraResultado titulo={`${formatIsoDateShort(reporte.filtros.desde)} a ${formatIsoDateShort(reporte.filtros.hasta)}`}
        acciones={<Exportar descarga={descarga} bloqueado={!!consulta.error} excel={() => void descargar(reporte, 'xlsx')} pdf={() => void descargar(reporte, 'pdf')} />}>
        <p>{reporte.ambiente} · Corte al {formatIsoDateShort(reporte.fechaCorte)}</p>
        <p>
          Cliente {reporte.clienteSeleccionado ?? reporte.filtros.cliente ?? (reporte.filtros.clienteId ? 'no disponible' : 'todos')}
          {' · '}NIT {reporte.filtros.nitCliente || 'todos'} · DTE {reporte.filtros.numeroControl || 'todos'}
        </p>
      </CabeceraResultado>
      {error ? <ErrorState message={error} size="sm" /> : null}
      {consulta.error ? <ErrorState message={consulta.error} size="sm" /> : null}
      {reporte.grupos.length === 0 ? <EmptyState title="No hay DTE que coincidan con los filtros." size="sm" /> : (
        <>
          <Plegable titulo="Cómo se calcula" className="text-xs text-slate" tituloClassName="font-medium text-link">
            <p className="mt-1 leading-relaxed">{reporte.alcance}</p>
          </Plegable>
          {reporte.grupos.map((grupo) => <Indicadores key={`${grupo.emisorId}:${grupo.moneda}`} grupo={grupo}
            alcanceCobros={reporte.alcanceCobros} alcanceFiscal={reporte.alcanceFiscal} />)}
        </>
      )}
    </section>
  )
}

function Indicadores({ grupo, alcanceCobros, alcanceFiscal }: {
  grupo: GrupoReporteGeneral
  alcanceCobros: string
  alcanceFiscal: string
}) {
  const importe = (valor: number | null) => valor == null ? 'No disponible' : monto(valor, grupo.moneda)
  const ventas = [
    ['Ventas antes de notas de crédito', grupo.ingresosAntesDeNotas],
    ['Notas de crédito emitidas', grupo.devoluciones],
    ['Ventas netas', grupo.ingresosNetos],
  ] as const
  const cobros = [
    ['Venta total consultada', grupo.totalPagarDte],
    ['Menos cobros registrados', grupo.cobradoAlCorte],
    ['Menos notas de crédito aplicadas', grupo.notasAplicadasAlSaldo],
  ] as const
  const impuestos = [
    ['Venta total consultada (con IVA)', grupo.totalPagarDte],
    ['IVA por pagar estimado', grupo.ivaPorPagar],
    ['Renta retenida en ítems', grupo.rentaRetenidaItems],
  ] as const
  return (
    <section className="space-y-5 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <header className="border-b border-border pb-3">
        <h4 className="break-words text-base font-semibold text-foreground">{grupo.emisor || 'Emisor sin nombre'} · {grupo.moneda}</h4>
        <p className="text-xs text-muted-foreground">
          {grupo.nit ? `NIT ${grupo.nit} · ` : ''}{grupo.ventas} {grupo.ventas === 1 ? 'venta' : 'ventas'} · {grupo.notas} {grupo.notas === 1 ? 'nota de crédito' : 'notas de crédito'}
        </p>
      </header>
      <section aria-label="Ventas del período sin IVA" className="space-y-2">
        <h5 className="text-sm font-semibold text-foreground">Ventas del período <span className="font-normal text-muted-foreground">· Sin IVA</span></h5>
        <dl className="grid gap-3 sm:grid-cols-3">
          {ventas.map(([etiqueta, valor]) => <Cifra key={etiqueta} etiqueta={etiqueta} valor={importe(valor)}
            tono={etiqueta === 'Ventas netas' ? 'principal' : 'normal'} />)}
        </dl>
      </section>
      <section aria-label="Cobros y saldo al corte" className="space-y-2">
        <h5 className="text-sm font-semibold text-foreground">Cobros y saldo al corte</h5>
        <p className="text-xs leading-relaxed text-muted-foreground">{alcanceCobros}</p>
        <div className="grid items-start gap-3 md:grid-cols-2">
          <dl className="divide-y divide-border rounded-xl border border-border px-4">
            {cobros.map(([etiqueta, valor]) => (
              <div key={etiqueta} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-3 text-[13px]">
                <dt className="text-muted-foreground">{etiqueta}</dt>
                <dd className="ml-auto break-words text-base font-semibold tabular-nums text-foreground">{importe(valor)}</dd>
              </div>
            ))}
          </dl>
          <dl aria-label="Cálculo del saldo pendiente" className="space-y-1.5 rounded-xl border border-primary/40 bg-info-soft px-4 py-3 text-[13px]">
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt className="text-muted-foreground">Antes de retenciones</dt>
              <dd className="ml-auto font-medium tabular-nums text-foreground">{importe(grupo.saldoAntesDeRetenciones)}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt className="text-muted-foreground">Menos retenciones</dt>
              <dd className="ml-auto font-medium tabular-nums text-foreground">{importe(grupo.rentaRetenidaItems)}</dd>
            </div>
            {grupo.desgloseSaldo.baseSinIva != null ? (
              <div className="flex flex-wrap justify-between gap-x-2">
                <dt className="text-muted-foreground">Base sin IVA</dt>
                <dd className="ml-auto font-medium tabular-nums text-foreground">{importe(grupo.desgloseSaldo.baseSinIva)}</dd>
              </div>
            ) : null}
            {grupo.desgloseSaldo.iva != null ? (
              <div className="flex flex-wrap justify-between gap-x-2">
                <dt className="text-muted-foreground">IVA</dt>
                <dd className="ml-auto font-medium tabular-nums text-foreground">{importe(grupo.desgloseSaldo.iva)}</dd>
              </div>
            ) : null}
            <div className="border-t border-primary/30 pt-2">
              <dt className="font-semibold text-foreground">Saldo pendiente</dt>
              <dd className="break-words text-3xl font-bold tabular-nums text-foreground">{importe(grupo.saldoAlCorte)}</dd>
            </div>
          </dl>
        </div>
      </section>
      <section aria-label="Impuestos y retenciones" className="space-y-2">
        <h5 className="text-sm font-semibold text-foreground">Impuestos y retenciones</h5>
        <dl className="grid gap-3 sm:grid-cols-3">
          {impuestos.map(([etiqueta, valor]) => <Cifra key={etiqueta} etiqueta={etiqueta} valor={importe(valor)} />)}
        </dl>
        <p className="text-xs leading-relaxed text-muted-foreground">{alcanceFiscal}</p>
      </section>
      {grupo.dteSinBase || grupo.dteSinIva ? <p className="text-xs text-slate">
        Datos incompletos en DTE · Sin base de venta {grupo.dteSinBase} · Sin IVA verificable {grupo.dteSinIva}.
      </p> : null}
      <div>
        <h5 className="text-sm font-semibold text-foreground">Ventas netas sin IVA por cliente</h5>
        {grupo.clientes.length === 0 ? <EmptyState title="No hay ventas netas positivas con base verificable para mostrar." size="sm" className="mt-1" /> : (
          <ol className="mt-2 divide-y divide-border overflow-hidden rounded-xl border border-border">
            {grupo.clientes.map((cliente, indice) => (
              <li key={indice} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 text-sm">
                <span aria-hidden="true" className="text-xs tabular-nums text-slate">{indice + 1}.</span>
                <div className="min-w-0 break-words text-ink">
                  <span className="font-semibold text-foreground">{cliente.nombre}</span>
                  <p className="text-xs text-slate">{cliente.ventas} {cliente.ventas === 1 ? 'venta' : 'ventas'}</p>
                </div>
                <span className="text-right text-base font-bold tabular-nums text-foreground">{importe(cliente.comprasNetas)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
