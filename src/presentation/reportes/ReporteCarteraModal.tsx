import { CollapsibleSection } from '../ui/Layout'
import { InsigniaCobro } from '../documents/components/InsigniaCobro'
import { useCallback, useRef, useState } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import { ApiError } from '../../infrastructure/http/client'
import {
  descargarReporteCarteraExcel, obtenerReporteCartera,
  type DocumentoCartera, type FiltrosReporteCartera, type ReporteCartera,
} from '../../infrastructure/http/reportes'
import { descargarBlob } from '../../infrastructure/pdf/pdfFiles'
import { ListadoLocal } from '../ui/ListadoRegistros'
import { Search } from 'lucide-react'
import { CabeceraResultado, CargandoReporte, Cifra, Exportar, Importes } from './piezas'
import { formatIsoDateShort as fecha } from '../payments/paymentTermsDisplay'
import { mensajeError, monto, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { EmptyState, ErrorState } from '../ui/States'
import { Field } from '../ui/Field'
import { controlClassName } from '../ui/controls'
import { DetalleAbonosModal } from './DetalleAbonosModal'
import { DetalleRetencionModal } from './DetalleRetencionModal'
import { MarcoReporte } from './MarcoReporte'
import { SelectInput } from '../ui/SelectInput'
import { Input } from '@/presentation/shadcn/ui/input'
import { Button as BotonBase } from '@/presentation/shadcn/ui/button'
import { DateInput } from '../ui/DateInput'
import { Plegable } from '../ui/Plegable'

const columnas = ['Total DTE', 'Abonos', 'Retención aplicada', 'Notas aplicadas', 'Saldo']
type TipoDetalle = 'abonos' | 'retencion'
type AbrirDetalle = (tipo: TipoDetalle, documento: DocumentoCartera, origen: HTMLButtonElement) => void
const control = controlClassName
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
          <CollapsibleSection title="Filtros del reporte"
            summary={`${fecha(filtros.desde)}–${fecha(filtros.hasta)}${filtros.cliente ? ` · ${filtros.cliente}` : ''}`}>
            <FiltrosCartera iniciales={filtros} aplicar={(nuevos) => {
              setFiltros(nuevos)
              setRevision((actual) => actual + 1)
            }} />
          </CollapsibleSection>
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
    <form aria-label="Filtros de cuentas por cobrar" className="grid grid-cols-2 items-end gap-3 sm:grid-cols-4"
      onSubmit={(e) => { e.preventDefault(); aplicar({ ...borrador, cliente: borrador.cliente?.trim() }) }}>
      <Field label="Emisión desde" htmlFor="cartera-desde">
        <DateInput id="cartera-desde" required className={control}
          max={borrador.hasta} value={borrador.desde} onChange={(e) => actualizar({ desde: e.target.value })} />
      </Field>
      <Field label="Emisión hasta" htmlFor="cartera-hasta">
        <DateInput id="cartera-hasta" required className={control}
          min={borrador.desde} value={borrador.hasta} onChange={(e) => actualizar({ hasta: e.target.value })} />
      </Field>
      <Field label="Estado" htmlFor="cartera-estado">
        <SelectInput id="cartera-estado" className={control} value={borrador.estado}
          onChange={(e) => actualizar({ estado: e.target.value as FiltrosReporteCartera['estado'] })}>
          <option value="CON_SALDO">Con saldo</option>
          <option value="PENDIENTE">Pendiente sin abonos</option>
          <option value="PARCIAL">Parcial</option>
          <option value="VENCIDO">Vencida</option>
          <option value="LIQUIDADO">Liquidada</option>
          <option value="TODOS">Todos</option>
        </SelectInput>
      </Field>
      <div className="min-w-0">
        <Field label="Cliente" htmlFor="cartera-cliente">
          <Input id="cartera-cliente" className={control} maxLength={150} value={borrador.cliente ?? ''}
            onChange={(e) => actualizar({ cliente: e.target.value })} />
        </Field>
      </div>
      <FiltroPresencia id="cartera-retencion" label="Retención" valor={borrador.conRetencion}
        cambiar={(conRetencion) => actualizar({ conRetencion })} />
      <FiltroPresencia id="cartera-abonos" label="Abonos" valor={borrador.conAbonos}
        cambiar={(conAbonos) => actualizar({ conAbonos })} />
      <Field label="Ambiente" htmlFor="cartera-ambiente">
        <SelectInput id="cartera-ambiente" className={control} value={borrador.ambiente}
          onChange={(e) => actualizar({ ambiente: e.target.value === '00' ? '00' : '01' })}>
          <option value="01">Producción</option><option value="00">Pruebas</option>
        </SelectInput>
      </Field>
      <div className="flex gap-2 max-sm:col-span-2">
        <Button type="submit" className="max-sm:min-h-11 max-sm:flex-1"><Search aria-hidden="true" className="size-4" />Consultar</Button>
        <Button type="button" variant="secondary" className="max-sm:min-h-11 max-sm:flex-1" onClick={() => {
          const inicio = filtrosIniciales()
          setBorrador(inicio)
          aplicar(inicio)
        }}>Limpiar filtros</Button>
      </div>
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
      <SelectInput id={id} className={control} value={valor == null ? '' : String(valor)}
        onChange={(e) => cambiar(e.target.value === '' ? undefined : e.target.value === 'true')}>
        <option value="">Todos</option><option value="true">Sí</option><option value="false">No</option>
      </SelectInput>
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
  if (!reporte) return <CargandoReporte label="Consultando cuentas por cobrar…" />

  return (
    <section aria-label="Resultados de cuentas por cobrar" className="space-y-3 pt-1">
      <CabeceraResultado titulo={`${reporte.documentos.length} ${reporte.documentos.length === 1 ? 'documento' : 'documentos'}`}
        acciones={<Exportar descarga={descarga} excel={() => void descargar(reporte, 'xlsx')} pdf={() => void descargar(reporte, 'pdf')} />}>
        <p>Emisión {fecha(reporte.filtros.desde)} a {fecha(reporte.filtros.hasta)} · Corte {fecha(reporte.fechaCorte)} · {reporte.resumenFiltros}</p>
      </CabeceraResultado>
      {error ? <ErrorState message={error} size="sm" /> : null}
      {reporte.totales.map(({ moneda, importes, saldoVencido }) => (
        <section key={moneda} aria-label={'Totales en ' + moneda} className="space-y-3">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Cifra etiqueta={'Saldo por cobrar · ' + moneda} valor={monto(importes.saldo, moneda)} tono="principal" />
            <Cifra etiqueta={'Saldo vencido · ' + moneda} valor={monto(saldoVencido, moneda)} tono={saldoVencido > 0 ? 'alerta' : 'normal'} />
          </dl>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {valores(importes).slice(0, 4).map((valor, i) => <Cifra key={columnas[i]} etiqueta={columnas[i]} valor={monto(valor, moneda)} tono={i === 1 ? 'positivo' : 'normal'} />)}
          </dl>
        </section>
      ))}
      <Plegable titulo="Cómo se calcula" className="text-xs text-muted-foreground" tituloClassName="font-medium text-link">
        <p className="mt-1 leading-relaxed">{reporte.alcance}</p>
      </Plegable>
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
  function renderValor(tipo: 'abonos' | 'retencion' | null, documento: DocumentoCartera, valor: number) {
    const importe = monto(valor, documento.moneda)
    if (!tipo || valor === 0) return <span className="whitespace-nowrap">{importe}</span>
    const etiqueta = tipo === 'abonos' ? 'abonos' : 'retención aplicada'
    return (
      <BotonBase unstyled type="button" aria-haspopup="dialog"
        aria-label={`Ver ${etiqueta} de ${documento.numeroControl} · ${importe}`}
        className="inline-flex min-h-6 min-w-6 cursor-pointer items-center justify-end whitespace-nowrap rounded-sm font-medium text-navy underline decoration-sky/60 underline-offset-2 hover:text-link focus-visible:outline-sky"
        onClick={(evento) => abrirDetalle(tipo, documento, evento.currentTarget)}>{importe}</BotonBase>
    )
  }

  return <ListadoLocal etiqueta="Detalle de cuentas por cobrar" placeholder="Documento, cliente o identificación"
    encabezados={['Número de control', 'Cliente', 'Importes y fechas', 'Estado']}
    filtro={{ etiqueta: 'Estado', opciones: [...new Set(documentos.map(d => d.estadoTexto))].map(texto => ({ valor: texto, texto })) }}
    filas={documentos.map(d => ({
      id: d.id, codigo: d.numeroControl, titulo: d.cliente,
      texto: [d.numeroControl, d.cliente, d.identificacionCliente, d.estadoTexto].join(' '),
      filtro: d.estadoTexto,
      estado: <div className="space-y-1">
        <InsigniaCobro tono={d.diasVencido > 0 ? 'vencido' : d.importes.saldo <= 0 ? 'correcto' : d.estadoTexto.startsWith('Parcial') ? 'proceso' : 'neutro'} texto={d.estadoTexto} />
        {d.diasVencido > 0 && <p className="text-xs font-semibold text-destructive">{d.diasVencido} días de mora</p>}
        <p className="text-xs text-muted-foreground">{d.condicionTexto}</p>
      </div>,
      datos: <>
        <div className="mb-1 text-xs text-muted-foreground">
          {d.identificacionCliente && <p>{d.identificacionCliente}</p>}
          <p>Emite {fecha(d.fechaEmision)}{d.fechaVencimiento && ' · Vence ' + fecha(d.fechaVencimiento)}</p>
        </div>
        <Importes filas={valores(d.importes).map((valor, i) => ({
          etiqueta: columnas[i],
          nota: i === 1 && d.cantidadAbonos > 0 ? `(${d.cantidadAbonos} ${d.cantidadAbonos === 1 ? 'abono' : 'abonos'})` : undefined,
          valor: renderValor(i === 1 ? 'abonos' : i === 2 ? 'retencion' : null, d, valor),
          fuerte: i === columnas.length - 1,
        }))} />
      </>,
    }))} />
}
