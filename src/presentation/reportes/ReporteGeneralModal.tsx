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
import { CollapsibleSection } from '../ui/Layout'
import { FormDialog } from '../ui/FormDialog'
import { DownloadIcon } from '../ui/Icons'
import { FiltrosResumenVentasForm } from './FiltrosResumenVentasForm'

const filtrosIniciales = (): FiltrosResumenVentas => ({ ...getMonthRange(), ambiente: '01' })

export function ReporteGeneralModal({ cerrar }: { cerrar: () => void }) {
  const [filtros, setFiltros] = useState(filtrosIniciales)
  const [revision, setRevision] = useState(0)

  function aplicar(nuevos: FiltrosResumenVentas) {
    setFiltros(nuevos)
    setRevision((valor) => valor + 1)
  }

  return (
    <FormDialog open title="Resumen general de ventas" size="lg" onClose={cerrar}
      footer={<Button variant="secondary" onClick={cerrar}>Cerrar</Button>}>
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
    </FormDialog>
  )
}

function ResultadoGeneral({ filtros }: { filtros: FiltrosResumenVentas }) {
  const leer = useCallback((signal: AbortSignal) => obtenerReporteGeneral(filtros, signal), [filtros])
  const consulta = useLecturaFinanciera(leer)
  const [descarga, setDescarga] = useState<'xlsx' | 'pdf' | null>(null)
  const [error, setError] = useState<string>()
  const reporte = consulta.data
  if (consulta.error && !reporte) return <div className="flex flex-wrap items-center gap-2">
    <p role="alert" className="text-sm text-danger">{consulta.error}</p>
    <Button variant="secondary" size="sm" onClick={consulta.recargar}>Reintentar</Button>
  </div>
  if (!reporte) return <p role="status" className="text-sm text-slate">Consultando el período…</p>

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
    <section className="space-y-3 border-t border-line pt-3" aria-label="Resultados del período">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-[14px] font-semibold text-navy">
            {formatIsoDateShort(reporte.filtros.desde)} a {formatIsoDateShort(reporte.filtros.hasta)}
          </h3>
          <p className="text-[10.5px] text-slate">{reporte.ambiente} · Corte al {formatIsoDateShort(reporte.fechaCorte)}</p>
          <p className="break-words text-[10.5px] text-slate">
            Cliente {reporte.clienteSeleccionado ?? reporte.filtros.cliente ?? (reporte.filtros.clienteId ? 'no disponible' : 'todos')}
            {' · '}NIT {reporte.filtros.nitCliente || 'todos'} · DTE {reporte.filtros.numeroControl || 'todos'}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" disabled={descarga !== null || !!consulta.error} onClick={() => void descargar(reporte, 'xlsx')}>
            <DownloadIcon className="h-4 w-4" />{descarga === 'xlsx' ? 'Preparando Excel…' : 'Descargar Excel'}
          </Button>
          <Button size="sm" variant="secondary" disabled={descarga !== null || !!consulta.error} onClick={() => void descargar(reporte, 'pdf')}>
            <DownloadIcon className="h-4 w-4" />{descarga === 'pdf' ? 'Preparando PDF…' : 'Descargar PDF'}
          </Button>
        </div>
      </div>
      {error ? <p role="alert" className="text-[11.5px] text-danger">{error}</p> : null}
      {consulta.error ? <p role="alert" className="text-[11.5px] text-danger">{consulta.error}</p> : null}
      {reporte.grupos.length === 0 ? <p className="text-[11.5px] text-slate">No hay DTE que coincidan con los filtros.</p> : (
        <>
          <p className="text-[10.5px] leading-relaxed text-slate">{reporte.alcance}</p>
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
    ['Menos retenciones aplicadas', grupo.rentaRetenidaItems],
    ['Menos notas de crédito aplicadas', grupo.notasAplicadasAlSaldo],
  ] as const
  const desglose = grupo.desgloseSaldo
  const componentesSaldo = [
    ['Base sin IVA', desglose.baseSinIva],
    ['IVA del saldo', desglose.iva],
  ] as const
  const impuestos = [
    ['IVA por pagar estimado', grupo.ivaPorPagar],
    ['Renta retenida en ítems', grupo.rentaRetenidaItems],
    ['Renta retenida según los DTE', grupo.rentaRetenidaDte],
  ] as const
  return (
    <section className="space-y-3 rounded-xl border border-line p-3">
      <header>
        <h4 className="break-words font-display text-[13px] font-semibold text-navy">{grupo.emisor || 'Emisor sin nombre'} · {grupo.moneda}</h4>
        <p className="text-[10.5px] text-slate">
          {grupo.nit ? `NIT ${grupo.nit} · ` : ''}{grupo.ventas} {grupo.ventas === 1 ? 'venta' : 'ventas'} · {grupo.notas} {grupo.notas === 1 ? 'nota de crédito' : 'notas de crédito'}
        </p>
      </header>
      <section aria-label="Ventas del período sin IVA" className="space-y-2 rounded-lg border border-line bg-mist p-2.5">
        <h5 className="flex flex-wrap items-center gap-2 font-display text-[12.5px] font-semibold text-navy">
          Ventas del período
          <span className="rounded-full bg-white px-2 py-0.5 font-sans text-[10.5px] font-medium text-navy">Sin IVA</span>
        </h5>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {ventas.map(([etiqueta, valor]) => (
            <div key={etiqueta} className="min-w-0 rounded-md bg-white px-2.5 py-1.5 text-navy last:col-span-2 last:bg-navy last:text-white sm:last:col-span-1">
              <dt className="text-[10.5px] leading-4">{etiqueta}</dt>
              <dd className="mt-0.5 break-words font-display text-[14px] font-semibold tabular-nums">{importe(valor)}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-label="Cobros y saldo al corte" className="space-y-2 rounded-lg border border-teal/25 bg-teal-soft/40 p-2.5">
        <h5 className="font-display text-[12.5px] font-semibold text-navy">Cobros y saldo al corte</h5>
        <p className="text-[10.5px] leading-relaxed text-slate">{alcanceCobros}</p>
        <div className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,13rem)]">
          <dl className="divide-y divide-line rounded-md bg-white px-2.5">
            {cobros.map(([etiqueta, valor]) => (
              <div key={etiqueta} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1.5 text-[11px]">
                <dt className="text-slate">{etiqueta}</dt>
                <dd className="break-words font-semibold tabular-nums text-navy">{importe(valor)}</dd>
              </div>
            ))}
          </dl>
          <div className="rounded-md bg-teal-soft px-3 py-2 text-navy">
            <dl>
              <dt className="text-[10.5px] font-medium">Saldo pendiente</dt>
              <dd className="mt-0.5 break-words font-display text-[16px] font-semibold tabular-nums">{importe(grupo.saldoAlCorte)}</dd>
            </dl>
            <dl aria-label="Composición del saldo pendiente" className="mt-2 space-y-1 border-t border-teal/20 pt-2 text-[10.5px]">
              {componentesSaldo.map(([etiqueta, valor]) => (
                <div key={etiqueta} className="flex flex-wrap justify-between gap-x-2">
                  <dt>{etiqueta}</dt><dd className="font-medium tabular-nums">{importe(valor)}</dd>
                </div>
              ))}
              {desglose.otrosImportes !== 0 ? <div className="flex flex-wrap justify-between gap-x-2">
                <dt>Otros importes y ajustes</dt><dd className="font-medium tabular-nums">{importe(desglose.otrosImportes)}</dd>
              </div> : null}
              {desglose.sinDesglose !== 0 ? <div className="flex flex-wrap justify-between gap-x-2">
                <dt>Saldo sin desglose</dt><dd className="font-medium tabular-nums">{importe(desglose.sinDesglose)}</dd>
              </div> : null}
            </dl>
            {desglose.nota ? <p className="mt-2 text-[10px] leading-4 text-slate">{desglose.nota}</p> : null}
          </div>
        </div>
      </section>
      <section aria-label="Impuestos y retenciones" className="space-y-2 border-t border-line pt-2.5">
        <h5 className="font-display text-[12.5px] font-semibold text-navy">Impuestos y retenciones</h5>
        <dl className="grid gap-x-3 gap-y-2 sm:grid-cols-3">
          {impuestos.map(([etiqueta, valor]) => (
            <div key={etiqueta} className="min-w-0 rounded-md border border-line px-2.5 py-1.5">
              <dt className="text-[10.5px] leading-4 text-slate">{etiqueta}</dt>
              <dd className="mt-0.5 break-words font-display text-[14px] font-semibold tabular-nums text-navy">{importe(valor)}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[10.5px] leading-relaxed text-slate">{alcanceFiscal}</p>
      </section>
      {grupo.dteSinBase || grupo.dteSinIva ? <p className="text-[10.5px] text-slate">
        Datos incompletos en DTE · Sin base de venta {grupo.dteSinBase} · Sin IVA verificable {grupo.dteSinIva}.
      </p> : null}
      <div>
        <h5 className="font-display text-[12.5px] font-semibold text-navy">Clientes con más compras netas sin IVA</h5>
        {grupo.clientes.length === 0 ? <p className="mt-1 text-xs text-slate">Sin clientes con compras netas positivas y base verificable.</p> : (
          <ol className="mt-2 divide-y divide-line overflow-hidden rounded-lg border border-line">
            {grupo.clientes.map((cliente, indice) => (
              <li key={indice} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2 px-2.5 py-2 text-sm">
                <span aria-hidden="true" className="text-xs tabular-nums text-slate">{indice + 1}.</span>
                <div className="min-w-0 break-words text-ink">
                  <span>{cliente.nombre}</span>
                  <p className="text-xs text-slate">{cliente.ventas} {cliente.ventas === 1 ? 'venta' : 'ventas'}</p>
                </div>
                <span className="text-right font-medium tabular-nums text-navy">{importe(cliente.comprasNetas)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
