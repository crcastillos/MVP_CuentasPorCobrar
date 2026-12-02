import { useCallback, useState } from 'react'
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
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { DownloadIcon } from '../ui/Icons'

const columnas = ['Total DTE', 'Abonos', 'Retención aplicada', 'Notas aplicadas', 'Retención en DTE', 'Saldo']
const control = 'h-8 w-full min-w-0 rounded-lg border border-line bg-white px-2 text-xs text-ink'
const filtrosIniciales = (): FiltrosReporteCartera => ({
  ...getMonthRange(), ambiente: '01', estado: 'CON_SALDO',
})

export function ReporteCarteraModal({ cerrar }: { cerrar: () => void }) {
  const [filtros, setFiltros] = useState(filtrosIniciales)
  const [revision, setRevision] = useState(0)
  return (
    <FormDialog open title="Cuentas por cobrar" size="xl" onClose={cerrar}>
      <div className="space-y-3">
        <FiltrosCartera iniciales={filtros} aplicar={(nuevos) => {
          setFiltros(nuevos)
          setRevision((actual) => actual + 1)
        }} />
        <ResultadosCartera key={revision} filtros={filtros} />
      </div>
    </FormDialog>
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

function ResultadosCartera({ filtros }: { filtros: FiltrosReporteCartera }) {
  const leer = useCallback((signal: AbortSignal) => obtenerReporteCartera(filtros, signal), [filtros])
  const consulta = useLecturaFinanciera(leer)
  const [descarga, setDescarga] = useState<'xlsx' | 'pdf' | null>(null)
  const [error, setError] = useState<string>()
  const reporte = consulta.data

  async function descargar(datos: ReporteCartera, formato: 'xlsx' | 'pdf') {
    setDescarga(formato)
    setError(undefined)
    try {
      const archivo = formato === 'xlsx' ? await descargarReporteCarteraExcel(datos)
        : await (await import('../../infrastructure/pdf/reporteCarteraPdf')).generarReporteCarteraPdf(datos)
      descargarBlob(archivo, `Cuentas-por-cobrar-${datos.filtros.desde}_${datos.filtros.hasta}.${formato}`)
    } catch (causa) {
      if (causa instanceof ApiError && causa.codigo === 'REPORTE_ACTUALIZADO') consulta.recargar()
      setError(mensajeError(causa))
    } finally {
      setDescarga(null)
    }
  }

  if (consulta.error) return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="text-sm text-danger" role="alert">{consulta.error}</p>
      <Button size="sm" variant="secondary" onClick={consulta.recargar}>Reintentar</Button>
    </div>
  )
  if (!reporte) return <p role="status" className="text-sm text-slate">Consultando cuentas por cobrar…</p>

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
      {error ? <p role="alert" className="text-xs text-danger">{error}</p> : null}
      {reporte.totales.map(({ moneda, importes, saldoVencido }) => (
        <dl key={moneda} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-mist px-3 py-2 text-xs text-navy">
          <div className="font-semibold"><dt className="sr-only">Moneda</dt><dd>{moneda}</dd></div>
          {[...valores(importes), saldoVencido].map((valor, i) => {
            const nombre = columnas[i] ?? 'Saldo vencido'
            return <div key={nombre} className={i >= 5 ? 'font-semibold' : undefined}>
              <dt className="mr-1 inline text-slate">{nombre}</dt>
              <dd className="inline tabular-nums">{monto(valor, moneda)}</dd>
            </div>
          })}
        </dl>
      ))}
      <p className="text-[11px] text-slate">{reporte.alcance}</p>
      {reporte.documentos.length === 0
        ? <p className="rounded-lg bg-mist p-3 text-sm text-slate">No hay documentos que coincidan con los filtros.</p>
        : <TablaCartera key={reporte.version} documentos={reporte.documentos} />}
    </section>
  )
}

function valores(i: DocumentoCartera['importes']) {
  return [i.totalDte, i.abonos, i.retencionAplicada, i.notasAplicadas, i.retencionDte, i.saldo]
}

function TablaCartera({ documentos }: { documentos: DocumentoCartera[] }) {
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(10)
  const inicio = (pagina - 1) * tamano
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <div role="region" aria-label="Detalle de cuentas por cobrar" tabIndex={0} className="overflow-x-auto">
        <table className="w-full min-w-[910px] text-left text-xs">
          <thead className="bg-navy text-white">
            <tr>
              {['Documento', 'Cliente', 'Estado', ...columnas].map((titulo, i) => (
                <th key={titulo} scope="col" className={`px-2 py-2 font-semibold ${i >= 3 ? 'text-right' : ''}`}>{titulo}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {documentos.slice(inicio, inicio + tamano).map((d) => (
              <tr key={d.id} className="align-top even:bg-mist">
                <th scope="row" className="px-2 py-2 font-medium">
                  <span className="block break-all font-mono text-[11px] text-navy">{d.numeroControl}</span>
                  <span className="block text-[11px] font-normal text-slate">
                    Emite {fecha(d.fechaEmision)}{d.fechaVencimiento ? ` · Vence ${fecha(d.fechaVencimiento)}` : ''}
                  </span>
                  <span className="block text-[11px] font-normal text-slate">{d.emisor}</span>
                </th>
                <td className="min-w-28 px-2 py-2">
                  {d.cliente}
                  {d.identificacionCliente ? <span className="block text-[11px] text-slate">{d.identificacionCliente}</span> : null}
                </td>
                <td className="px-2 py-2">
                  {d.estadoTexto}<span className="block text-[11px] text-slate">{d.condicionTexto}</span>
                  {d.diasVencido > 0 ? <span className="block text-[11px] font-medium text-danger">{d.diasVencido} d de mora</span> : null}
                </td>
                {valores(d.importes).map((valor, i) => (
                  <td key={columnas[i]} className={`px-2 py-2 text-right tabular-nums ${i === 5 ? 'font-semibold text-navy' : ''}`}>
                    <span className="whitespace-nowrap">{monto(valor, d.moneda)}</span>
                    {i === 1 && d.cantidadAbonos > 0 ? (
                      <span className="block text-[10px] text-slate">{d.cantidadAbonos} {d.cantidadAbonos === 1 ? 'abono' : 'abonos'}</span>
                    ) : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {documentos.length > 10 ? <Pagination page={pagina} pageSize={tamano} total={documentos.length}
        onPageChange={setPagina} onPageSizeChange={(valor) => { setTamano(valor); setPagina(1) }} /> : null}
    </div>
  )
}
