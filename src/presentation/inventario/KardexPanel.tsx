import { useCallback, useState } from 'react'
import { consultarKardex, filtrosKardex, type FiltroKardex } from '../../infrastructure/http/inventario'
import { controlFinanciero, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react'
import { Card } from '../ui/Card'
import { InsigniaEstado } from '../ui/InsigniaEstado'
import { ListadoRegistros } from '../ui/ListadoRegistros'
import { Field } from '../ui/Field'
import { PageHeader } from '../ui/Layout'
import { RefreshIcon, SearchIcon } from '../ui/Icons'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { ValeSalidaGuardado } from './SalidaInternaPanel'
import { IngresoGuardado } from './InventarioPanel'
import { formatMoney } from '../../shared/format'
import { SelectInput } from '../ui/SelectInput'
import { DateInput } from '../ui/DateInput'
import { detalleOperacion } from '../../infrastructure/http/conteos'
import { OperacionVista } from './ConteosPanel'

const vacio: FiltroKardex = { productoId: '', bodegaId: '', estanteId: '', desde: '', hasta: '' }
const campo = controlFinanciero + ' min-w-0 w-full'
const fecha = (valor: string) => valor.split('-').reverse().join('/')

export function KardexPanel() {
  const opciones = useLecturaFinanciera(filtrosKardex)
  const [filtro, setFiltro] = useState(vacio)
  const [consulta, setConsulta] = useState<{ filtro: FiltroKardex; revision: number }>()
  const [aviso, setAviso] = useState('')
  const cambiar = (datos: Partial<FiltroKardex>) => {
    setFiltro(f => ({ ...f, ...datos }))
    setAviso('')
  }

  return <section className="space-y-4">
    <PageHeader title="Kardex" description="Consulta los movimientos confirmados y el saldo de un producto por ubicación." />
    {opciones.error ? <ErrorState message="No pudimos cargar los filtros." onRetry={opciones.recargar} />
      : !opciones.data ? <LoadingState label="Cargando filtros…" />
      : <Card className="p-4"><form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={e => {
        e.preventDefault()
        if (filtro.desde && filtro.hasta && filtro.desde > filtro.hasta) {
          setAviso('La fecha inicial debe ser anterior o igual a la fecha final.')
          return
        }
        setConsulta(previa => ({ filtro, revision: (previa?.revision ?? 0) + 1 }))
      }}>
        <Field label="Producto" htmlFor="kardex-producto" required>
          <SelectInput id="kardex-producto" className={campo} required value={filtro.productoId}
            onChange={e => cambiar({ productoId: e.target.value })}>
            <option value="">Selecciona un producto</option>
            {opciones.data.productos.map(x => <option key={x.id} value={x.id}>{x.codigo} · {x.nombre}</option>)}
          </SelectInput>
        </Field>
        <Field label="Bodega" htmlFor="kardex-bodega">
          <SelectInput id="kardex-bodega" className={campo} value={filtro.bodegaId}
            onChange={e => cambiar({ bodegaId: e.target.value, estanteId: '' })}>
            <option value="">Todas las bodegas</option>
            {opciones.data.bodegas.map(x => <option key={x.id} value={x.id}>{x.codigo} · {x.nombre}</option>)}
          </SelectInput>
        </Field>
        <Field label="Estante" htmlFor="kardex-estante">
          <SelectInput id="kardex-estante" className={campo} disabled={!filtro.bodegaId} value={filtro.estanteId}
            onChange={e => cambiar({ estanteId: e.target.value })}>
            <option value="">Todos los estantes</option>
            {opciones.data.estantes.filter(x => String(x.bodegaId) === filtro.bodegaId).map(x =>
              <option key={x.id} value={x.id}>{x.codigo}{x.nombre ? ' · ' + x.nombre : ''}</option>)}
          </SelectInput>
        </Field>
        <Field label="Desde" htmlFor="kardex-desde">
          <DateInput id="kardex-desde" className={campo} value={filtro.desde} max={filtro.hasta || undefined} onChange={e => cambiar({ desde: e.target.value })} />
        </Field>
        <Field label="Hasta" htmlFor="kardex-hasta">
          <DateInput id="kardex-hasta" className={campo} value={filtro.hasta} min={filtro.desde || undefined} onChange={e => cambiar({ hasta: e.target.value })} />
        </Field>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
          <Button type="submit" icon={SearchIcon}>Consultar Kardex</Button>
          {(filtro.productoId || consulta) && <Button type="button" variant="secondary" onClick={() => {
            setFiltro(vacio)
            setConsulta(undefined)
            setAviso('')
          }}>Limpiar filtros</Button>}
          {aviso && <p role="alert" className="text-sm text-danger">{aviso}</p>}
        </div>
      </form></Card>}
    {consulta && <Resultados key={consulta.revision} filtro={consulta.filtro} />}
  </section>
}

function Resultados({ filtro }: { filtro: FiltroKardex }) {
  const [cursores, setCursores] = useState<(number | undefined)[]>([undefined])
  const [version, setVersion] = useState(0)
  const [tamano, setTamano] = useState(10)
  const reiniciar = () => {
    setCursores([undefined])
    setVersion(v => v + 1)
  }
  const cursor = cursores.at(-1)
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" icon={RefreshIcon} onClick={reiniciar}>Actualizar movimientos</Button>
      <div className="flex items-center gap-2 text-sm">
        <label htmlFor="kardex-por-pagina">Por página</label>
        <SelectInput id="kardex-por-pagina" className={controlFinanciero} value={tamano} onChange={e => {
          setTamano(Number(e.target.value))
          reiniciar()
        }}>{[10, 20, 50].map(n => <option key={n}>{n}</option>)}</SelectInput>
      </div>
    </div>
    <Pagina key={`${version}:${cursor}`} filtro={filtro} cursor={cursor} tamano={tamano}
      anterior={cursores.length > 1 ? () => setCursores(c => c.slice(0, -1)) : undefined}
      siguiente={id => setCursores(c => [...c, id])} />
  </div>
}

function Pagina({ filtro, cursor, tamano, anterior, siguiente }: {
  filtro: FiltroKardex; cursor?: number; tamano: number; anterior?: () => void; siguiente: (id: number) => void
}) {
  const leer = useCallback((signal: AbortSignal) => consultarKardex(filtro, cursor, signal, tamano), [filtro, cursor, tamano])
  const consulta = useLecturaFinanciera(leer)
  const [ingreso, setIngreso] = useState<number>()
  const [vale, setVale] = useState<number>()
  const [operacion, setOperacion] = useState<number>()
  if (consulta.error) return <ErrorState message="No pudimos consultar el Kardex. Vuelve a intentarlo." onRetry={consulta.recargar} />
  if (!consulta.data) return <LoadingState label="Consultando Kardex…" />
  const datos = consulta.data
  return <>
    <Card className="space-y-2 p-5">
      <p className="text-sm font-semibold text-slate">Disponible operativo actual · {fecha(datos.fechaDisponibilidadActual)}</p>
      <p className="text-3xl font-extrabold tabular-nums text-navy">{datos.disponibleOperativoActual}</p>
      <p className="text-sm text-slate">Según producto y ubicación seleccionados, para todas las fechas. Los vencimientos reducen la disponibilidad sin generar un movimiento.</p>
    </Card>
    <Card className="flex flex-row flex-wrap items-end justify-between gap-x-8 gap-y-3 p-5">
      <p className="text-sm text-slate">Físico inicial del período <strong className="block text-xl font-semibold tabular-nums text-navy">{datos.saldoInicial}</strong></p>
      <p className="text-right text-sm font-semibold text-slate">Físico al cierre del período <strong className="block text-3xl font-extrabold tabular-nums tracking-tight text-navy sm:text-4xl">{datos.saldoCierre}</strong></p>
    </Card>
    <ListadoRegistros etiqueta="Movimientos de Kardex" total={datos.total}
      encabezados={['Código', 'Producto', 'Movimiento', 'Tipo']}
      vacio={<EmptyState title="No hay movimientos en este período." />}
      filas={datos.movimientos.map(x => ({
        id: x.id, codigo: x.codigo, titulo: x.producto, datos: <>
          <p>{fecha(x.fechaRecepcion)} · {x.bodega} · {x.estante}</p>
          <p>{x.tipoMovimiento === 'recuperacion' || x.tipoMovimiento === 'inverso_recuperacion' ? 'Cantidad' : x.tipoMovimiento === 'compensacion' || x.tipoMovimiento === 'salida_interna' || x.tipoMovimiento === 'descargo_venta' ? 'Salida' : 'Entrada'} <strong>{x.cantidad}</strong> · Saldo después del movimiento <strong>{x.saldo}</strong></p>
          <p>Costo unitario <strong>{formatMoney(x.costoUnitario)}</strong></p>
          {x.tipoMovimiento === 'reintegro_invalidacion' && <p>Reintegro {x.reintegroId} · Documento {x.documentoReintegradoId}</p>}
          {(x.tipoMovimiento === 'devolucion_cliente' || x.tipoMovimiento === 'reintegro_invalidacion') && <p>Condición: {x.condicion === 'apta' ? 'Apta' : x.condicion === 'danada' ? 'Dañada' : 'Vencida'}</p>}
          {(x.disponiblePorMovimientos ?? x.disponible) != null && <p>Disponible acumulado por movimientos {x.disponiblePorMovimientos ?? x.disponible}</p>}
          {x.pendienteDisposicion != null && <p>Pendiente de baja o recuperación {x.pendienteDisposicion}</p>}
          {x.lote && <p>Lote {x.lote}{x.caducidad && ' · Caducidad ' + fecha(x.caducidad)}</p>}
          {x.serie && <p>Serie {x.serie}</p>}
        </>,
        estado: x.operacionInventarioId ? <InsigniaEstado tono="neutro" icono={ArrowDownToLine}>{x.tipoMovimiento === 'recuperacion' ? 'Recuperación' : x.tipoMovimiento === 'inverso_recuperacion' ? 'Corrección de recuperación' : 'Ajuste de inventario'}</InsigniaEstado> : x.tipoMovimiento === 'reintegro_invalidacion' ? <InsigniaEstado tono="neutro" icono={ArrowDownToLine}>Reintegro por invalidación</InsigniaEstado> : x.tipoMovimiento === 'devolucion_cliente' ? <InsigniaEstado tono="neutro" icono={ArrowDownToLine}>Devolución de cliente</InsigniaEstado> : x.valeId || x.tipoMovimiento === 'compensacion' || x.tipoMovimiento === 'descargo_venta'
          ? <InsigniaEstado tono="atencion" icono={ArrowUpFromLine}>{x.tipoMovimiento === 'descargo_venta' ? 'Salida por venta' : x.valeId ? 'Salida por uso interno' : 'Salida por cambio de destino'}</InsigniaEstado>
          : <InsigniaEstado tono="neutro" icono={ArrowDownToLine}>Ingreso</InsigniaEstado>,
        acciones: x.operacionInventarioId ? <Button size="sm" variant="secondary" onClick={()=>setOperacion(x.operacionInventarioId??undefined)}>Ver operación</Button> : x.reintegroId || x.devolucionId ? null : x.valeId ? <Button size="sm" variant="secondary" onClick={() => { setIngreso(undefined); setVale(x.valeId ?? undefined) }}>Ver vale {x.valeId}</Button>
            : <Button size="sm" variant="secondary" onClick={() => { setVale(undefined); setIngreso(x.ingresoId) }}>Ver ingreso {x.ingresoId}</Button>,
      }))} />
    {vale !== undefined && <div className="space-y-2">
      <Button size="sm" variant="secondary" onClick={() => setVale(undefined)}>Cerrar vale</Button>
      <ValeSalidaGuardado key={vale} id={vale} />
    </div>}
    {operacion !== undefined && <OperacionKardex id={operacion} cerrar={()=>setOperacion(undefined)}/>}
    {ingreso !== undefined && <Card className="space-y-3 p-4">
      <h2 className="font-semibold">Detalle del ingreso {ingreso}</h2>
      <Button size="sm" variant="secondary" onClick={() => setIngreso(undefined)}>Cerrar detalle</Button>
      <IngresoGuardado key={ingreso} id={ingreso} />
    </Card>}
    {(anterior || datos.siguiente !== null) && <nav className="flex gap-2" aria-label="Páginas de Kardex">
      <Button variant="secondary" disabled={!anterior} onClick={anterior}>Anterior</Button>
      <Button variant="secondary" disabled={datos.siguiente === null} onClick={() => {
        if (datos.siguiente !== null) siguiente(datos.siguiente)
      }}>Siguiente</Button>
    </nav>}
  </>
}

function OperacionKardex({id,cerrar}:{id:number;cerrar:()=>void}) {
  const leer=useCallback((s:AbortSignal)=>detalleOperacion(id,s),[id])
  const consulta=useLecturaFinanciera(leer)
  return <Card className="space-y-3 p-4"><Button variant="secondary" onClick={cerrar}>Cerrar operación</Button>
    {consulta.error?<ErrorState message="No pudimos consultar la operación." onRetry={consulta.recargar}/>:!consulta.data?<LoadingState label="Consultando operación…"/>:<OperacionVista dato={consulta.data} actualizado={()=>{cerrar();consulta.recargar()}}/>}</Card>
}
