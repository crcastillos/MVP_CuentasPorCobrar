import { useCallback, useRef, useState } from 'react'
import { listarIngresos, type FiltrosIngresos } from '../../infrastructure/http/inventario'
import { Pagination } from '../documents/components/Pagination'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { controlClassName } from '../ui/controls'
import { DateInput } from '../ui/DateInput'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { BarraListado, ListadoRegistros } from '../ui/ListadoRegistros'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { IngresoGuardado } from './InventarioPanel'

function mesActual(): FiltrosIngresos {
  const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/El_Salvador' }).format(new Date())
  const [anio, mes] = hoy.split('-').map(Number)
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate()
  const prefijo = hoy.slice(0, 7)
  return { buscar: '', fechaDesde: `${prefijo}-01`, fechaHasta: `${prefijo}-${ultimo}` }
}
const fecha = (valor: string) => valor.split('-').reverse().join('/')

export function ListaIngresos({ activa, abrirIngreso, actualizacion }: { activa: boolean; abrirIngreso: () => void; actualizacion: number }) {
  const [filtros, setFiltros] = useState(mesActual)
  const [rango, setRango] = useState(() => ({ fechaDesde: filtros.fechaDesde, fechaHasta: filtros.fechaHasta }))
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(20)
  const [detalle, setDetalle] = useState<number>()
  const retorno = useRef<HTMLElement | null>(null)
  const leer = useCallback((signal: AbortSignal) => listarIngresos(filtros, pagina, tamano, signal), [filtros, pagina, tamano])
  const lista = useLecturaFinanciera(activa ? leer : null, String(actualizacion))
  const invalido = Boolean(rango.fechaDesde && rango.fechaHasta && rango.fechaDesde > rango.fechaHasta)
  const mes = mesActual()
  const activo = rango.fechaDesde !== mes.fechaDesde || rango.fechaHasta !== mes.fechaHasta
  function cambiarRango(campo: keyof typeof rango, valor: string) {
    const nuevo = { ...rango, [campo]: valor }
    setRango(nuevo); setPagina(1)
    if (!nuevo.fechaDesde || !nuevo.fechaHasta || nuevo.fechaDesde <= nuevo.fechaHasta)
      setFiltros(f => ({ ...f, ...nuevo }))
  }
  function limpiar() {
    const actual = mesActual()
    setFiltros(actual); setRango({ fechaDesde: actual.fechaDesde, fechaHasta: actual.fechaHasta }); setPagina(1)
  }
  function abrirDetalle(id: number) {
    retorno.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setDetalle(id)
  }
  return <section className="space-y-4" aria-label="Listado de ingresos">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold text-navy">Ingresos registrados</h2><p className="text-sm text-slate">Consulta las recepciones del mes o cambia las fechas.</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={lista.recargar}>Actualizar</Button><Button onClick={abrirIngreso}>Registrar ingreso</Button></div>
    </div>
    <BarraListado etiqueta="Buscar ingreso" buscar={filtros.buscar} alBuscar={buscar => { setFiltros(f => ({ ...f, buscar })); setPagina(1) }}
      placeholder="Proveedor o número de documento" maxLength={250} activo={activo} limpiar={limpiar}
      filtros={<div className="grid gap-3 sm:grid-cols-2">
        <Field label="Fecha de recepción desde" htmlFor="ingresos-desde"><DateInput id="ingresos-desde" className={controlClassName} value={rango.fechaDesde}
          aria-invalid={invalido} aria-describedby={invalido ? 'ingresos-rango-error' : undefined} onChange={e => cambiarRango('fechaDesde', e.target.value)} /></Field>
        <Field label="Fecha de recepción hasta" htmlFor="ingresos-hasta" error={invalido ? 'La fecha inicial debe ser anterior o igual a la final. Se conserva el último filtro válido.' : undefined} errorId="ingresos-rango-error">
          <DateInput id="ingresos-hasta" className={controlClassName} value={rango.fechaHasta} aria-invalid={invalido} aria-describedby={invalido ? 'ingresos-rango-error' : undefined}
            onChange={e => cambiarRango('fechaHasta', e.target.value)} /></Field>
        <p className="text-sm text-slate sm:col-span-2">Si dejas ambas fechas vacías, se consulta el mes actual.</p>
      </div>} />
    {lista.error && !lista.consultando ? <ErrorState message="No pudimos consultar los ingresos." onRetry={lista.recargar} />
      : !lista.data ? <LoadingState label="Cargando ingresos…" /> : <>
        <ListadoRegistros etiqueta="Ingresos registrados" total={lista.data.total} actualizando={lista.consultando}
          encabezados={['Ingreso', 'Documento y proveedor', 'Fecha y líneas', 'Estado']}
          vacio={<EmptyState title="No encontramos ingresos para esta búsqueda." description="Cambia las fechas o limpia los filtros." />}
          filas={lista.data.items.map(i => ({ id: i.id, codigo: `Ingreso ${i.id}`, titulo: i.numeroDocumento ?? 'Sin documento indicado',
            datos: <><p>{i.tipoDocumento ?? 'Documento no indicado'} · {i.proveedorNombre ?? 'Proveedor no indicado'}</p><p>Recibido {fecha(i.fechaRecepcion)} · {i.cantidadLineas} {i.cantidadLineas === 1 ? 'línea' : 'líneas'}</p></>,
            acciones: <Button size="sm" variant="secondary" onClick={() => abrirDetalle(i.id)}>Ver ingreso</Button> }))} />
        {lista.data.total > 0 && <Pagination page={lista.data.pagina} pageSize={lista.data.tamano} total={lista.data.total}
          onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />}
      </>}
    {detalle !== undefined && <FormDialog open title={`Ingreso ${detalle}`} size="lg" onClose={() => { setDetalle(undefined); requestAnimationFrame(() => retorno.current?.focus()) }}>
      <IngresoGuardado id={detalle} />
    </FormDialog>}
  </section>
}
