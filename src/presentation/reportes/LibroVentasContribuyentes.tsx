import { useCallback, useState, type FormEvent } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import {
  columnas, encabezadoLibro, fechaLibro, importe, importeResumen, mesLibro, meses, resumenLibro, tituloLibro,
  type LibroVentas, type ParametrosLibro,
} from '../../application/documents/libroVentas'
import { ChevronLeft, FileSpreadsheet, FileText, Printer, Search } from 'lucide-react'
import { apiBlob, apiFetch } from '../../infrastructure/http/client'
import { descargarBlob } from '../../infrastructure/pdf/pdfFiles'
import { controlFinanciero, mensajeError, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { ErrorState } from '../ui/States'
import { CargandoReporte } from './piezas'
import './LibroVentas.css'
import { SelectInput } from '../ui/SelectInput'
import { Input } from '@/presentation/shadcn/ui/input'
import { Table, TableHeader, TableBody, TableFooter, TableRow, TableHead, TableCell } from '@/presentation/shadcn/ui/table'

const ruta = '/api/reportes/ventas/libro-contribuyentes'

export function LibroVentasContribuyentes({ cerrar }: { cerrar: () => void }) {
  const [filtros, setFiltros] = useState<ParametrosLibro>(() => {
    const [anio, mes] = getMonthRange().desde.split('-').map(Number)
    return { mes, anio, ambiente: '01' }
  })
  const [borrador, setBorrador] = useState(filtros)
  const [revision, setRevision] = useState(0)
  function consultar(e: FormEvent) {
    e.preventDefault()
    setFiltros(borrador)
    setRevision(r => r + 1)
  }
  return <section aria-label="Libro de ventas a contribuyentes" className="space-y-4">
    <div className="libro-ventas-controles space-y-3">
      <Button variant="secondary" size="sm" className="max-sm:min-h-11" onClick={cerrar}>
        <ChevronLeft aria-hidden="true" className="size-4" />Volver a reportes
      </Button>
      <h1 className="sr-only">Libro de ventas a contribuyentes</h1>
      <form onSubmit={consultar} aria-label="Período del libro" className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4">
        <Field label="Mes" htmlFor="libro-mes">
          <SelectInput id="libro-mes" className={controlFinanciero} value={borrador.mes}
            onChange={e => setBorrador({ ...borrador, mes: Number(e.target.value) })}>
            {meses.map((mes, i) => <option key={mes} value={i + 1}>{mes}</option>)}
          </SelectInput>
        </Field>
        <Field label="Año" htmlFor="libro-anio">
          <Input id="libro-anio" className={controlFinanciero} type="number" required min={1} max={9999} value={borrador.anio || ''}
            onChange={e => setBorrador({ ...borrador, anio: Number(e.target.value) })} />
        </Field>
        <Field label="Ambiente" htmlFor="libro-ambiente">
          <SelectInput id="libro-ambiente" className={controlFinanciero} value={borrador.ambiente}
            onChange={e => setBorrador({ ...borrador, ambiente: e.target.value })}>
            <option value="01">Producción</option><option value="00">Pruebas</option>
          </SelectInput>
        </Field>
        <Button type="submit" className="max-sm:min-h-11"><Search aria-hidden="true" className="size-4" />Consultar</Button>
      </form>
    </div>
    <VistaLibro key={revision} filtros={filtros} />
  </section>
}

function parametros({ mes, anio, ambiente }: ParametrosLibro) {
  return new URLSearchParams({ mes: String(mes), anio: String(anio), ambiente })
}

function VistaLibro({ filtros }: { filtros: ParametrosLibro }) {
  const leer = useCallback((signal: AbortSignal) => {
    return apiFetch<LibroVentas>(ruta + '?' + parametros(filtros), {}, signal)
  }, [filtros])
  const consulta = useLecturaFinanciera(leer)
  const [descarga, setDescarga] = useState<'xlsx' | 'pdf' | null>(null)
  const [errorDescarga, setErrorDescarga] = useState('')
  if (consulta.error) return <ErrorState message={consulta.error} onRetry={consulta.recargar} />
  if (!consulta.data) return <CargandoReporte label="Preparando el libro…" />
  const libro = consulta.data

  async function descargar(formato: 'xlsx' | 'pdf') {
    if (descarga) return
    setDescarga(formato)
    setErrorDescarga('')
    try {
      const params = parametros(libro)
      params.set('version', libro.version)
      const archivo = formato === 'xlsx'
        ? await apiBlob(ruta + '/excel?' + params)
        : await (await import('../../infrastructure/pdf/libroVentasPdf')).generarLibroVentasPdf(libro)
      descargarBlob(archivo, `Libro-ventas-contribuyentes-${String(libro.anio).padStart(4, '0')}-${String(libro.mes).padStart(2, '0')}.${formato}`)
    } catch (causa) {
      setErrorDescarga(mensajeError(causa))
    } finally {
      setDescarga(null)
    }
  }
  return <>
    <div className="libro-ventas-controles flex flex-wrap justify-end gap-2">
      <Button variant="secondary" disabled={!!descarga} className="max-sm:min-h-11" onClick={() => void descargar('xlsx')}>
        <FileSpreadsheet aria-hidden="true" className="size-4" />{descarga === 'xlsx' ? 'Preparando Excel…' : 'Descargar Excel'}
      </Button>
      <Button variant="secondary" className="max-sm:min-h-11" disabled={!!descarga} onClick={() => void descargar('pdf')}>
        <FileText aria-hidden="true" className="size-4" />{descarga === 'pdf' ? 'Preparando PDF…' : 'Descargar PDF'}
      </Button>
      <Button variant="secondary" className="max-sm:min-h-11" onClick={() => window.print()}>
        <Printer aria-hidden="true" className="size-4" />Imprimir
      </Button>
    </div>
    {errorDescarga && <p className="libro-ventas-controles text-sm text-danger" role="alert">{errorDescarga}</p>}
    <article data-sin-color className="libro-ventas-impreso rounded-lg border border-line bg-white p-4 text-ink">
      <header className="text-center">
        <h2 className="text-lg font-bold">{tituloLibro}</h2>
        <p className="font-semibold">{libro.contribuyente}</p>
      </header>
      <p className="my-3 flex flex-wrap justify-between gap-2 text-sm">
        <span>NRC {libro.nrc ?? ''}</span><span>{mesLibro(libro)}</span><span>Folio N.º ______</span>
      </p>
      <div className="libro-ventas-scroll" tabIndex={0} role="region" aria-label="Detalle del libro">
        <Table className="libro-ventas-tabla">
          <colgroup><col style={{ width: '3%' }} /><col style={{ width: '7%' }} /><col style={{ width: '14%' }} />
            <col style={{ width: '13%' }} /><col style={{ width: '12%' }} /><col style={{ width: '6%' }} />
            {columnas.map(([clave]) => <col key={clave} />)}
          </colgroup>
          <TableHeader><TableRow>
            {encabezadoLibro.map(titulo => <TableHead scope="col" key={titulo}>{titulo}</TableHead>)}
            {columnas.map(([clave, titulo]) => <TableHead scope="col" key={clave}>{titulo}</TableHead>)}
          </TableRow></TableHeader>
          <TableBody>
            {libro.filas.map(f => <TableRow key={f.numero}>
              <TableCell>{f.numero}</TableCell><TableCell>{fechaLibro(f.fechaEmision)}</TableCell>
              <TableCell>{f.correlativo}</TableCell><TableCell>{f.numeroControl}</TableCell><TableCell>{f.cliente}</TableCell><TableCell>{f.nrcCliente}</TableCell>
              {columnas.map(([clave]) => <TableCell className="libro-ventas-importe" key={clave}>{importe(f.importes[clave])}</TableCell>)}
            </TableRow>)}
            {libro.filas.length === 0 && <TableRow><TableCell colSpan={14}>Sin documentos para el detalle de contribuyentes del período.</TableCell></TableRow>}
          </TableBody>
          <TableFooter><TableRow><TableHead scope="row" colSpan={6}>Totales</TableHead>
            {columnas.map(([clave]) => <TableCell className="libro-ventas-importe" key={clave}>{importe(libro.totales[clave])}</TableCell>)}
          </TableRow></TableFooter>
        </Table>
      </div>
      <section className="libro-ventas-resumen mt-4" aria-label="Resumen ventas">
        <h3 className="font-bold">Resumen ventas</h3>
        <Table>
          <TableBody>{resumenLibro(libro).map(([etiqueta, valor]) => <TableRow key={etiqueta}>
            <TableHead scope="row">{etiqueta}</TableHead><TableCell className="libro-ventas-importe">{importeResumen(valor)}</TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </section>
      {libro.avisos.length > 0 && <ul aria-label="Avisos del período" className="mt-2 list-disc space-y-1 pl-4 text-xs">
        {libro.avisos.map(aviso => <li key={aviso}>{aviso}</li>)}
      </ul>}
    </article>
  </>
}
