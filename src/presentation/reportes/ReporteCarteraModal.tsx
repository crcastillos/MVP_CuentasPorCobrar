import { Fragment, useCallback, useRef, useState } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import { ApiError } from '../../infrastructure/http/client'
import {
  descargarReporteCarteraExcel, obtenerReporteCartera,
  type DocumentoCartera, type FiltrosReporteCartera, type ReporteCartera,
} from '../../infrastructure/http/reportes'
import { descargarBlob } from '../../infrastructure/pdf/pdfFiles'
import { Pagination } from '../documents/components/Pagination'
import { formatIsoDateShort as fecha } from '../payments/paymentTermsDisplay'
import { mensajeError, monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { Field } from '../ui/Field'
import { ChevronRightIcon, DownloadIcon } from '../ui/Icons'
import { DetalleAbonosModal } from './DetalleAbonosModal'
import { DetalleRetencionModal } from './DetalleRetencionModal'
import { MarcoReporte } from './MarcoReporte'

const columnas = ['Total DTE', 'Abonos', 'Retención aplicada', 'Notas aplicadas', 'Saldo']
type TipoDetalle = 'abonos' | 'retencion'
type AbrirDetalle = (tipo: TipoDetalle, documento: DocumentoCartera, origen: HTMLButtonElement) => void
const control = 'h-8 w-full min-w-0 rounded-lg border border-line bg-white px-2 text-xs text-ink'
const filtrosIniciales = (): FiltrosReporteCartera => ({
  ...getMonthRange(), ambiente: '01', estado: 'CON_SALDO',
})

export function ReporteCarteraModal({ cerrar, pagina = false }: { cerrar: () => void; pagina?: boolean }) {
  const [filtros, setFiltros] = useState(filtrosIniciales)
  const [revision, setRevision] = useState(0)
  const [detalle, setDetalle] = useState<{ tipo: TipoDetalle; documento: DocumentoCartera } | null>(null)
  const origenDetalle = useRef<HTMLButtonElement | null>(null)
  const leer = useCallback(async (signal: AbortSignal) => ({
    consulta: filtros,
    reporte: await obtenerReporteCartera(filtros, signal),
  }), [filtros])
  const consulta = useLecturaFinanciera(leer)
  const reporte = consulta.data?.consulta === filtros ? consulta.data.reporte : undefined
  const emisores = [...new Set(reporte?.documentos.map((documento) => documento.emisor).filter(Boolean))]
  const subtitulo = emisores.length
    ? `${emisores.length > 1 ? 'Emisores' : 'Emisor'}: ${emisores.join(' · ')}`
    : undefined
  const abrirDetalle: AbrirDetalle = (tipo, documento, origen) => {
    origenDetalle.current = origen
    setDetalle({ tipo, documento })
  }

  function cerrarDetalle() {
    setDetalle(null)
    window.requestAnimationFrame(() => origenDetalle.current?.focus({ preventScroll: true }))
  }

  return (
    <>
      <MarcoReporte pagina={pagina} title="Cuentas por cobrar" subtitle={subtitulo} size="xl" onClose={cerrar} suspended={detalle !== null}>
        <div className="space-y-3">
          <FiltrosCartera iniciales={filtros} aplicar={(nuevos) => {
            setFiltros(nuevos)
            setRevision((actual) => actual + 1)
          }} />
          <ResultadosCartera key={revision} reporte={reporte} errorConsulta={consulta.error}
            recargar={consulta.recargar} abrirDetalle={abrirDetalle} />
        </div>
      </MarcoReporte>
      {detalle?.tipo === 'abonos' ? (
        <DetalleAbonosModal documentoId={detalle.documento.id} numeroControl={detalle.documento.numeroControl}
          cliente={detalle.documento.cliente} cerrar={cerrarDetalle} />
      ) : detalle?.tipo === 'retencion' ? (
        <DetalleRetencionModal dte={{ ...detalle.documento, documentoId: detalle.documento.id }} cerrar={cerrarDetalle} />
      ) : null}
    </>
  )
}

function FiltrosCartera({ iniciales, aplicar }: {
  iniciales: FiltrosReporteCartera
  aplicar: (filtros: FiltrosReporteCartera) => void
}) {
  const [borrador, setBorrador] = useState(iniciales)
  function actualizar(cambios: Partial<FiltrosReporteCartera>) {
    setBorrador((anterior) => ({ ...anterior, ...cambios }))
  }

  return (
    <form aria-label="Filtros de cuentas por cobrar" className="grid grid-cols-2 items-end gap-x-2 gap-y-1.5 sm:grid-cols-4 lg:flex lg:flex-wrap"
      onSubmit={(e) => { e.preventDefault(); aplicar({ ...borrador, cliente: borrador.cliente?.trim() }) }}>
      <Field label="Emisión desde" htmlFor="cartera-desde">
        <input id="cartera-desde" type="date" required className={control}
          max={borrador.hasta} value={borrador.desde} onChange={(e) => actualizar({ desde: e.target.value })} />
      </Field>
      <Field label="Emisión hasta" htmlFor="cartera-hasta">
        <input id="cartera-hasta" type="date" required className={control}
          min={borrador.desde} value={borrador.hasta} onChange={(e) => actualizar({ hasta: e.target.value })} />
      </Field>
      <Field label="Estado" htmlFor="cartera-estado">
        <select id="cartera-estado" className={control} value={borrador.estado}
          onChange={(e) => actualizar({ estado: e.target.value as FiltrosReporteCartera['estado'] })}>
          <option value="CON_SALDO">Con saldo</option>
          <option value="PENDIENTE">Pendiente sin abonos</option>
          <option value="PARCIAL">Parcial</option>
          <option value="VENCIDO">Vencida</option>
          <option value="LIQUIDADO">Liquidada</option>
          <option value="TODOS">Todos</option>
        </select>
      </Field>
      <div className="min-w-0 lg:min-w-28 lg:flex-1">
        <Field label="Cliente" htmlFor="cartera-cliente">
          <input id="cartera-cliente" className={control} maxLength={150} value={borrador.cliente ?? ''}
            onChange={(e) => actualizar({ cliente: e.target.value })} />
        </Field>
      </div>
      <FiltroPresencia id="cartera-retencion" label="Retención" valor={borrador.conRetencion}
        cambiar={(conRetencion) => actualizar({ conRetencion })} />
      <FiltroPresencia id="cartera-abonos" label="Abonos" valor={borrador.conAbonos}
        cambiar={(conAbonos) => actualizar({ conAbonos })} />
      <Field label="Ambiente" htmlFor="cartera-ambiente">
        <select id="cartera-ambiente" className={control} value={borrador.ambiente}
          onChange={(e) => actualizar({ ambiente: e.target.value === '00' ? '00' : '01' })}>
          <option value="01">Producción</option><option value="00">Pruebas</option>
        </select>
      </Field>
      <Button type="submit" size="sm">Consultar</Button>
    </form>
  )
}

function FiltroPresencia({ id, label, valor, cambiar }: {
  id: string
  label: string
  valor?: boolean
  cambiar: (valor?: boolean) => void
}) {
  return (
    <Field label={label} htmlFor={id}>
      <select id={id} className={control} value={valor == null ? '' : String(valor)}
        onChange={(e) => cambiar(e.target.value === '' ? undefined : e.target.value === 'true')}>
        <option value="">Todos</option><option value="true">Sí</option><option value="false">No</option>
      </select>
    </Field>
  )
}

function ResultadosCartera({ reporte, errorConsulta, recargar, abrirDetalle }: {
  reporte: ReporteCartera | undefined
  errorConsulta: string | undefined
  recargar: () => void
  abrirDetalle: AbrirDetalle
}) {
  const [descarga, setDescarga] = useState<'xlsx' | 'pdf' | null>(null)
  const [error, setError] = useState<string>()

  async function descargar(datos: ReporteCartera, formato: 'xlsx' | 'pdf') {
    setDescarga(formato)
    setError(undefined)
    try {
      const archivo = formato === 'xlsx' ? await descargarReporteCarteraExcel(datos)
        : await (await import('../../infrastructure/pdf/reporteCarteraPdf')).generarReporteCarteraPdf(datos)
      descargarBlob(archivo, `Cuentas-por-cobrar-${datos.filtros.desde}_${datos.filtros.hasta}.${formato}`)
    } catch (causa) {
      if (causa instanceof ApiError && causa.codigo === 'REPORTE_ACTUALIZADO') recargar()
      setError(mensajeError(causa))
    } finally {
      setDescarga(null)
    }
  }

  if (errorConsulta) return (
    <ErrorState message={errorConsulta} onRetry={recargar} />
  )
  if (!reporte) return <LoadingState label="Consultando cuentas por cobrar…" />

  return (
    <section aria-label="Resultados de cuentas por cobrar" className="space-y-2 border-t border-line pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 break-words text-xs text-slate">
          <strong className="text-navy">{reporte.documentos.length} documentos</strong>
          {' · '}Emisión {fecha(reporte.filtros.desde)} a {fecha(reporte.filtros.hasta)}
          {' · '}Corte {fecha(reporte.fechaCorte)} · {reporte.resumenFiltros}
        </p>
        <div className="ml-auto flex shrink-0 gap-1.5">
          <Button size="sm" aria-label="Descargar Excel" disabled={descarga !== null} onClick={() => void descargar(reporte, 'xlsx')}>
            <DownloadIcon className="h-4 w-4" />{descarga === 'xlsx' ? 'Preparando…' : 'Excel'}
          </Button>
          <Button size="sm" variant="secondary" aria-label="Descargar PDF" disabled={descarga !== null} onClick={() => void descargar(reporte, 'pdf')}>
            <DownloadIcon className="h-4 w-4" />{descarga === 'pdf' ? 'Preparando…' : 'PDF'}
          </Button>
        </div>
      </div>
      {error ? <ErrorState message={error} size="sm" /> : null}
      {reporte.totales.map(({ moneda, importes, saldoVencido }) => (
        <dl key={moneda} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-mist px-3 py-2 text-xs text-navy">
          <div className="font-semibold"><dt className="sr-only">Moneda</dt><dd>{moneda}</dd></div>
          {[...valores(importes), saldoVencido].map((valor, i) => {
            const nombre = columnas[i] ?? 'Saldo vencido'
            return <div key={nombre} className={i >= columnas.length - 1 ? 'font-semibold' : undefined}>
              <dt className="mr-1 inline text-slate">{nombre}</dt>
              <dd className="inline tabular-nums">{monto(valor, moneda)}</dd>
            </div>
          })}
        </dl>
      ))}
      <details className="text-xs text-slate">
        <summary className="cursor-pointer font-medium text-link">Cómo se calcula</summary>
        <p className="mt-1 leading-relaxed">{reporte.alcance}</p>
      </details>
      {reporte.documentos.length === 0
        ? <EmptyState title="No hay documentos que coincidan con los filtros." className="rounded-lg bg-mist p-3" />
        : <TablaCartera key={reporte.version} documentos={reporte.documentos} abrirDetalle={abrirDetalle} />}
    </section>
  )
}

function valores(i: DocumentoCartera['importes']) {
  return [i.totalDte, i.abonos, i.retencionAplicada, i.notasAplicadas, i.saldo]
}

function TablaCartera({ documentos, abrirDetalle }: { documentos: DocumentoCartera[]; abrirDetalle: AbrirDetalle }) {
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(10)
  const [expandido, setExpandido] = useState(false)
  const inicio = (pagina - 1) * tamano

  function renderValor(tipo: 'abonos' | 'retencion' | null, documento: DocumentoCartera, valor: number) {
    const importe = monto(valor, documento.moneda)
    if (!tipo) return <span className="whitespace-nowrap">{importe}</span>
    const etiqueta = tipo === 'abonos' ? 'abonos' : 'retención aplicada'
    return (
      <button type="button" aria-haspopup="dialog"
        aria-label={`Ver ${etiqueta} de ${documento.numeroControl} · ${importe}`}
        className="cursor-pointer whitespace-nowrap rounded-sm font-medium text-navy underline decoration-sky/60 underline-offset-2 hover:text-link focus-visible:outline-sky"
        onClick={(evento) => abrirDetalle(tipo, documento, evento.currentTarget)}>{importe}</button>
    )
  }

  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-soft px-2 py-1.5 lg:hidden">
        <span className="text-xs text-slate">Vista compacta</span>
        <Button size="sm" variant="secondary" aria-expanded={expandido}
          aria-label={expandido ? 'Ocultar columnas adicionales' : 'Mostrar columnas adicionales'}
          onClick={() => setExpandido((valor) => !valor)}>
          <ChevronRightIcon className={`h-4 w-4 transition-transform ${expandido ? 'rotate-90' : ''}`} />
          {expandido ? 'Ocultar columnas' : 'Mostrar columnas'}
        </Button>
      </div>
      <div role="region" aria-label="Detalle de cuentas por cobrar">
        <table className="w-full text-left text-xs">
          <thead className="bg-navy text-white">
            <tr>
              {['Documento', 'Cliente', 'Estado', ...columnas].map((titulo, i) => (
                <th key={titulo} scope="col"
                  className={`px-2 py-2 font-semibold ${i >= 3 ? 'text-right' : ''} ${i >= 2 && i <= 6 ? 'hidden lg:table-cell' : ''}`}>
                  {titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {documentos.slice(inicio, inicio + tamano).map((d, index) => {
              const alterno = index % 2 === 1
              return (
                <Fragment key={d.id}>
                  <tr className={`align-top ${alterno ? 'bg-mist' : ''}`}>
                    <th scope="row" className="px-2 py-2 font-medium">
                      <span className="block break-all font-mono text-xs text-navy">{d.numeroControl}</span>
                      <span className="block text-xs font-normal text-slate">
                        Emite {fecha(d.fechaEmision)}{d.fechaVencimiento ? ` · Vence ${fecha(d.fechaVencimiento)}` : ''}
                      </span>
                    </th>
                    <td className="break-words px-2 py-2">
                      {d.cliente}
                      {d.identificacionCliente ? <span className="block break-words text-xs text-slate">{d.identificacionCliente}</span> : null}
                    </td>
                    <td className="hidden px-2 py-2 lg:table-cell">
                      {d.estadoTexto}<span className="block text-xs text-slate">{d.condicionTexto}</span>
                      {d.diasVencido > 0 ? <span className="block text-xs font-medium text-danger">{d.diasVencido} días de mora</span> : null}
                    </td>
                    {valores(d.importes).map((valor, i) => (
                      <td key={columnas[i]}
                        className={`px-2 py-2 text-right tabular-nums ${i === columnas.length - 1 ? 'font-semibold text-navy' : ''} ${i <= 3 ? 'hidden lg:table-cell' : ''}`}>
                        {renderValor(i === 1 ? 'abonos' : i === 2 ? 'retencion' : null, d, valor)}
                        {i === 1 && d.cantidadAbonos > 0 ? (
                          <span className="block text-xs text-slate">{d.cantidadAbonos} {d.cantidadAbonos === 1 ? 'abono' : 'abonos'}</span>
                        ) : null}
                      </td>
                    ))}
                  </tr>
                  {expandido ? (
                    <tr className={`lg:hidden ${alterno ? 'bg-mist' : ''}`}>
                      <td colSpan={3} className="px-2 pb-2 pt-1">
                        <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                          <div>
                            <dt className="text-slate">Estado</dt>
                            <dd>{d.estadoTexto}{d.condicionTexto ? ` · ${d.condicionTexto}` : ''}{d.diasVencido > 0 ? ` · ${d.diasVencido} días de mora` : ''}</dd>
                          </div>
                          <div>
                            <dt className="text-slate">Total DTE</dt>
                            <dd className="tabular-nums">{monto(d.importes.totalDte, d.moneda)}</dd>
                          </div>
                          <div>
                            <dt className="text-slate">Abonos</dt>
                            <dd>{renderValor('abonos', d, d.importes.abonos)}</dd>
                          </div>
                          <div>
                            <dt className="text-slate">Retención aplicada</dt>
                            <dd>{renderValor('retencion', d, d.importes.retencionAplicada)}</dd>
                          </div>
                          <div>
                            <dt className="text-slate">Notas aplicadas</dt>
                            <dd className="tabular-nums">{monto(d.importes.notasAplicadas, d.moneda)}</dd>
                          </div>
                        </dl>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {documentos.length > 10 ? <Pagination page={pagina} pageSize={tamano} total={documentos.length}
        onPageChange={setPagina} onPageSizeChange={(valor) => { setTamano(valor); setPagina(1) }} /> : null}
    </div>
  )
}
