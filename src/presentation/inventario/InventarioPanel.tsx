import { useCallback, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  consultarIngreso, detalleExistencias, existencias, opcionesIngreso, recibirInventario,
  type CapturaIngreso, type DetalleIngreso, type LineaIngreso, type OpcionesIngreso, type RevisionIngreso,
} from '../../infrastructure/http/inventario'
import { ApiError } from '../../infrastructure/http/client'
import { controlFinanciero, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { CircleAlert } from 'lucide-react'
import { BarraAcciones } from '../ui/BarraAcciones'
import { Card } from '../ui/Card'
import { InsigniaEstado } from '../ui/InsigniaEstado'
import { Field } from '../ui/Field'
import { ListadoLocal } from '../ui/ListadoRegistros'
import { InfoNote, PageHeader } from '../ui/Layout'
import { PlusIcon, SearchIcon } from '../ui/Icons'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { formatMoney } from '../../shared/format'
import { unidadCompra } from '../compras/formatCompra'
import { SelectInput } from '../ui/SelectInput'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { Input } from '@/presentation/shadcn/ui/input'
import { DateInput } from '../ui/DateInput'
import { DistribucionCantidades } from '../compras/DistribucionCantidades'
import { destinosAsignados, unidadesDistribucion, validarDistribucion } from '../compras/distribucion'
import type { DistribucionRecepcion } from '../../infrastructure/http/adquisiciones'
import { ListaIngresos } from './ListaIngresos'

const campo = controlFinanciero + ' w-full'
const fecha = (valor: string) => valor.split('-').reverse().join('/')
const textoBusqueda = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const hoy = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/El_Salvador' }).format(new Date())
const leerExistencias = (signal: AbortSignal) => existencias({ productoId: '', estanteId: '' }, signal)

export function InventarioPanel({ vista, cambiarVista, compraInicial, volverCompra, revisarCompra }: {
  vista: 'ingreso' | 'existencias'; cambiarVista: (vista: 'ingreso' | 'existencias') => void
  compraInicial?: number; volverCompra?: () => void
  revisarCompra?: (id: number) => void
}) {
  const [ingresoAbierto, setIngresoAbierto] = useState(Boolean(compraInicial))
  const [formularioMontado, setFormularioMontado] = useState(Boolean(compraInicial))
  const [finalizado, setFinalizado] = useState(false)
  const [actualizacion, setActualizacion] = useState(0)
  const consulta = useLecturaFinanciera(formularioMontado ? opcionesIngreso : null)
  const abrirIngreso = () => { setFormularioMontado(true); setIngresoAbierto(true) }
  const volverLista = () => {
    setIngresoAbierto(false)
    if (finalizado) { setFormularioMontado(false); setFinalizado(false) }
    setActualizacion(v => v + 1)
  }
  return <section className="space-y-4">
    <PageHeader title="Inventario" description={vista === 'ingreso'
      ? 'Consulta los ingresos y registra lo recibido en bodega.' : 'Consulta cuánto hay de cada producto y dónde está.'} actions={<>
      <Button variant={vista === 'ingreso' ? 'selected' : 'secondary'} aria-pressed={vista === 'ingreso'} icon={PlusIcon}
        onClick={() => cambiarVista('ingreso')}>Ingresos</Button>
      <Button variant={vista === 'existencias' ? 'selected' : 'secondary'} aria-pressed={vista === 'existencias'} icon={SearchIcon}
        onClick={() => cambiarVista('existencias')}>Consultar existencias</Button>
    </>} />
    <div hidden={vista !== 'ingreso' || ingresoAbierto}><ListaIngresos activa={vista === 'ingreso' && !ingresoAbierto} abrirIngreso={abrirIngreso} actualizacion={actualizacion} /></div>
    {formularioMontado && <div hidden={vista !== 'ingreso' || !ingresoAbierto}>
      {consulta.error ? <ErrorState message="No pudimos abrir el formulario de ingreso." onRetry={consulta.recargar} />
        : consulta.data ? <IngresoForm opciones={consulta.data} compraInicial={compraInicial} volverCompra={volverCompra}
          revisarCompra={revisarCompra} recargar={consulta.recargar} volverLista={volverLista}
          alGuardar={() => { setFinalizado(true); setActualizacion(v => v + 1) }} alNuevo={() => setFinalizado(false)} />
        : <LoadingState label="Cargando formulario de ingreso…" />}
    </div>}
    {vista === 'existencias' && <ExistenciasPanel />}
  </section>
}

type Borrador = {
  id: string; compraLineaId: string; productoId: string; estanteId: string; cantidad: string; costo: string
  unidad: string
  lote: string; caducidad: string; paisCodigo: string; series: string[]
  distribucion: Record<string, string>; destinoSeries: Record<string, string>
}
const nuevaLinea = (): Borrador => ({ id: crypto.randomUUID(), compraLineaId: '', productoId: '', estanteId: '', cantidad: '', costo: '', unidad: '',
  lote: '', caducidad: '', paisCodigo: '', series: [], distribucion: {}, destinoSeries: {} })

type LineaCompraIngreso = OpcionesIngreso['compras'][number]['lineas'][number]
function distribuirIngreso(linea: Borrador, origen: LineaCompraIngreso, control: ProductoIngresoControl): { datos?: DistribucionRecepcion[]; error?: string } {
  if (!origen.asignaciones?.length) return {}
  const destinos = destinosAsignados(origen)
  const valores = control === 'SERIE' ? Object.fromEntries(destinos.map(d => [d.id, String(linea.series.filter(s => linea.destinoSeries[s] === d.id).length)])) : linea.distribucion
  if (control === 'SERIE' && linea.series.some(s => !destinos.some(d => d.id === linea.destinoSeries[s])))
    return { error: 'Selecciona el destino de cada serie recibida.' }
  const error = validarDistribucion(linea.cantidad.trim(), destinos, valores, true)
  if (error) return { error }
  const datos = destinos.flatMap(d => {
    const valor = valores[d.id]?.trim()
    if (!valor || unidadesDistribucion(valor) === 0n) return []
    return [{ asignacionId: d.id === 'general' ? null : Number(d.id), cantidad: valor.replace(',', '.'),
      ...(control === 'SERIE' ? { series: linea.series.filter(s => linea.destinoSeries[s] === d.id) } : {}) }]
  })
  return { datos }
}
type ProductoIngresoControl = OpcionesIngreso['productos'][number]['control']

function IngresoForm({ opciones, compraInicial, volverCompra, recargar, revisarCompra, volverLista, alGuardar, alNuevo }: {
  opciones: OpcionesIngreso; compraInicial?: number; volverCompra?: () => void; recargar: () => void
  revisarCompra?: (id: number) => void
  volverLista: () => void; alGuardar: () => void; alNuevo: () => void
}) {
  const [clave, setClave] = useState(() => crypto.randomUUID())
  const [dia, setDia] = useState(hoy)
  const [compra, setCompra] = useState(compraInicial ? String(compraInicial) : '')
  const [proveedor, setProveedor] = useState('')
  const [tipoDocumento, setTipoDocumento] = useState('')
  const [numeroDocumento, setNumeroDocumento] = useState('')
  const [observacion, setObservacion] = useState('')
  const [lineas, setLineas] = useState(() => [nuevaLinea()])
  const [revision, setRevision] = useState<RevisionIngreso>()
  const [resultado, setResultado] = useState<number>()
  const [ver, setVer] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [incierto, setIncierto] = useState(false)
  const ultimoIntento = useRef<CapturaIngreso | null>(null)
  const [error, setError] = useState<{ mensaje: string; campo?: string; codigo?: string }>()
  const compraSeleccionada = opciones.compras.find(x => String(x.id) === compra)
  const ingresoPorRevisar = compraSeleccionada?.estadoRecepcion === 'requiere_revision'
  const sinSaldo = compraSeleccionada?.estadoRecepcion === 'recibida'
  const compraNoDisponible = Boolean(compra && !compraSeleccionada)
  const revisarRespaldo = () => {
    if (volverCompra) volverCompra()
    else if (compra) revisarCompra?.(Number(compra))
  }

  function limpiarRevision() { setRevision(undefined); setError(undefined) }
  function cambiar(i: number, datos: Partial<Borrador>) {
    limpiarRevision()
    setLineas(ls => ls.map((l, pos) => pos === i ? { ...l, ...datos } : l))
  }

  function preparar(): LineaIngreso[] | undefined {
    const series = new Set<string>()
    const detalle: LineaIngreso[] = []
    const cantidades = new Map<number, bigint>()
    const distribuidas = new Map<string, bigint>()
    for (const [i, l] of lineas.entries()) {
      const control = opciones.productos.find(p => p.id === Number(l.productoId))?.control
      const cantidad = unidadesDistribucion(l.cantidad.trim())
      const costo = l.costo.trim().replace(',', '.')
      const errorLinea = (mensaje: string, control = 'linea-compra') => {
        setError({ mensaje, campo: 'linea-' + (i + 1) })
        document.getElementById(l.id + control)?.focus()
        return undefined
      }
      const origen = compraSeleccionada?.lineas.find(item => String(item.id) === l.compraLineaId)
      if (compra && !origen)
        return errorLinea('Selecciona una línea de inventario de la compra.')
      if (!control || !l.estanteId) return errorLinea('Selecciona el producto y el estante.')
      if (cantidad === null || cantidad <= 0n)
        return errorLinea('Ingresa una cantidad mayor que cero, con hasta cuatro decimales.')
      if (!/^\d+(?:\.\d{1,8})?$/.test(costo) || !/[1-9]/.test(costo))
        return errorLinea('Ingresa un costo en dólares mayor que cero y con hasta ocho decimales.')
      if (origen?.unidad && l.unidad.trim() && l.unidad.trim().toLocaleLowerCase('es') !== origen.unidad.toLocaleLowerCase('es')
        && l.unidad.trim().toLocaleLowerCase('es') !== unidadCompra(origen.unidad).toLocaleLowerCase('es'))
        return errorLinea('Usa la misma unidad que figura en la factura.', 'unidad')
      if (origen?.pendiente != null) {
        const acumulada = (cantidades.get(origen.id) ?? 0n) + cantidad
        const pendiente = unidadesDistribucion(String(origen.pendiente))
        if (pendiente === null || acumulada > pendiente)
          return errorLinea('La cantidad supera lo pendiente de recibir. Revisa la línea.', 'cantidad')
        cantidades.set(origen.id, acumulada)
      }
      if (control === 'LOTE' && (!l.lote.trim() || !l.caducidad)) return errorLinea('Ingresa el código y la fecha de caducidad del lote.')
      if (control === 'SERIE') {
        if (BigInt(l.series.length) * 10000n !== cantidad || l.series.length === 0) return errorLinea('Captura un número de serie por cada unidad.')
        for (const numero of l.series) {
          const clave = l.productoId + ':' + numero.toUpperCase()
          if (series.has(clave)) return errorLinea(`La serie ${numero} ya aparece en este ingreso.`)
          series.add(clave)
        }
      }
      const distribucion = origen ? distribuirIngreso(l, origen, control) : {}
      if (distribucion.error) return errorLinea(distribucion.error, 'distribucion')
      if (origen && distribucion.datos) {
        for (const destino of distribucion.datos) {
          const asignacion = origen.asignaciones?.find(a => a.id === destino.asignacionId)
          if (asignacion && asignacion.productoId !== Number(l.productoId)) return errorLinea('El producto no coincide con el presupuesto vinculado.', 'producto')
          const claveDestino = `${origen.id}:${destino.asignacionId ?? 'general'}`
          const acumulada = (distribuidas.get(claveDestino) ?? 0n) + (unidadesDistribucion(destino.cantidad) ?? 0n)
          const limite = unidadesDistribucion(destino.asignacionId === null ? origen.general?.pendiente ?? '' : asignacion?.pendiente ?? '')
          if (limite === null || acumulada > limite) return errorLinea('Las cantidades de este ingreso superan lo pendiente para un destino.', 'distribucion')
          distribuidas.set(claveDestino, acumulada)
        }
      }
      detalle.push({ productoId: Number(l.productoId), estanteId: Number(l.estanteId), cantidad: l.cantidad.trim().replace(',', '.'), costoUnitario: costo, control,
        ...(compra && { compraLineaId: Number(l.compraLineaId) }),
        ...(origen?.unidad && { unidad: origen.unidad }),
        ...(control === 'LOTE' && { lote: l.lote.trim(), caducidad: l.caducidad }),
        ...(control === 'SERIE' && { series: l.series }), ...(control !== 'NINGUNO' && l.paisCodigo && { paisCodigo: l.paisCodigo }),
        ...(distribucion.datos && { distribucion: distribucion.datos }) })
    }
    return detalle
  }

  function prepararCaptura(aprobacion?: string): CapturaIngreso | undefined {
    const tipo = tipoDocumento.trim()
    const numero = numeroDocumento.trim()
    if (!compra && Boolean(tipo) !== Boolean(numero)) {
      setError({ campo: 'respaldo', mensaje: 'Completa el tipo y el número del documento de respaldo, o deja ambos campos vacíos.' })
      return
    }
    const detalle = preparar()
    if (!detalle) return
    return { clave, fechaRecepcion: dia, compraId: Number(compra) || undefined,
      proveedorId: compra ? undefined : Number(proveedor) || undefined, lineas: detalle, aprobacion,
      tipoDocumentoRespaldo: compra ? undefined : tipo || undefined,
      numeroDocumentoRespaldo: compra ? undefined : numero || undefined, observacion: observacion.trim() || undefined }
  }

  async function guardar(aprobacion?: string) {
    if (ocupado || lineas.length === 0) return
    if (!incierto && (ingresoPorRevisar || sinSaldo || compraNoDisponible)) return
    setError(undefined)
    const captura = incierto ? ultimoIntento.current : prepararCaptura(aprobacion)
    if (!captura) return
    ultimoIntento.current = captura
    setOcupado(true)
    try {
      const respuesta = await recibirInventario(captura)
      setIncierto(false)
      if ('revision' in respuesta) setRevision(respuesta)
      else { setResultado(respuesta.id); setRevision(undefined); alGuardar() }
    } catch (causa) {
      const conocido = causa instanceof ApiError && [400, 403, 409].includes(causa.status)
      setIncierto(!conocido)
      setError({ mensaje: conocido ? causa.message : 'No pudimos confirmar el guardado. Vuelve a intentarlo.',
        campo: causa instanceof ApiError ? causa.campo : undefined,
        codigo: causa instanceof ApiError ? causa.codigo : undefined })
    } finally { setOcupado(false) }
  }

  if (resultado !== undefined) return <Card className="space-y-3 p-4">
    <InfoNote tone="success" role="status">Ingreso registrado.</InfoNote>
    <div className="flex gap-2">
      <Button onClick={() => setVer(true)}>Ver ingreso</Button>
      <Button variant="secondary" onClick={volverLista}>Volver a ingresos</Button>
      {volverCompra && <Button variant="secondary" onClick={volverCompra}>Volver a la compra</Button>}
      <Button variant="secondary" onClick={() => {
        setClave(crypto.randomUUID()); setResultado(undefined); setVer(false); setCompra(''); setProveedor(''); setDia(hoy()); setLineas([nuevaLinea()])
        setTipoDocumento(''); setNumeroDocumento(''); setObservacion('')
        alNuevo()
      }}>Registrar otro ingreso</Button>
    </div>
    {ver && <IngresoGuardado id={resultado} />}
  </Card>

  return <form className="space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); if (!revision || incierto) void guardar() }}>
    <fieldset disabled={ocupado || incierto} className="space-y-4">
      <Card className="grid gap-3 p-4 sm:grid-cols-3">
        <h2 className="font-semibold sm:col-span-3">Datos de la recepción</h2>
        <Campo id="recepcion" etiqueta="Fecha de recepción"><DateInput id="recepcion" className={campo} required value={dia}
          onChange={e => { limpiarRevision(); setDia(e.target.value) }} /></Campo>
        <Campo id="compra-ref" etiqueta="Compra de referencia (opcional)"><SelectInput id="compra-ref" className={campo} value={compra}
          onChange={e => { limpiarRevision(); setCompra(e.target.value); setLineas(ls => ls.map(l => ({ ...l, compraLineaId: '', unidad: '', distribucion: {}, destinoSeries: {} }))) }}>
          <option value="">Sin compra de referencia</option>
          {compra && !compraSeleccionada && <option value={compra} disabled>Compra {compra} · Sin líneas disponibles</option>}
          {opciones.compras.map(x => <option key={x.id} value={x.id}>{x.numeroDocumento ?? x.numeroControl} · {x.proveedor}</option>)}
        </SelectInput><p className="text-xs text-slate">Solo se muestran compras con líneas de inventario.</p>
          {compra && !compraSeleccionada && <p role="alert" className="text-sm text-danger">La compra ya no tiene líneas disponibles para recibir. Revisa su estado.</p>}
        </Campo>
        {compraSeleccionada ? <div className="sm:col-span-3">
          <RespaldoIngreso tipo={compraSeleccionada.origen === 'manual' ? compraSeleccionada.tipo : `DTE-${compraSeleccionada.tipo}`}
            numero={compraSeleccionada.numeroDocumento ?? compraSeleccionada.numeroControl}
            proveedor={compraSeleccionada.proveedor} />
          {ingresoPorRevisar && <p className="mt-2 text-sm text-warn">Hay un ingreso por revisar antes de registrar otra recepción.</p>}
          {sinSaldo && <p className="mt-2 text-sm text-slate">La compra ya está recibida.</p>}
        </div> : <>
          <Campo id="proveedor-ingreso" etiqueta="Proveedor (opcional)"><SelectInput id="proveedor-ingreso" className={campo}
            value={proveedor} onChange={e => { limpiarRevision(); setProveedor(e.target.value) }}>
            <option value="">Sin proveedor indicado</option>
            {opciones.proveedores.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </SelectInput></Campo>
          <Campo id="tipo-documento-respaldo" etiqueta="Tipo de documento de respaldo (opcional)">
            <Input id="tipo-documento-respaldo" className={campo} maxLength={60} value={tipoDocumento} placeholder="Ej. Factura comercial"
              onChange={e => { limpiarRevision(); setTipoDocumento(e.target.value) }} />
          </Campo>
          <Campo id="numero-documento-respaldo" etiqueta="Número de documento (opcional)">
            <Input id="numero-documento-respaldo" className={campo} maxLength={100} value={numeroDocumento} placeholder="Ej. INV-00451"
              onChange={e => { limpiarRevision(); setNumeroDocumento(e.target.value) }} />
          </Campo>
          {error?.campo === 'respaldo' && <p role="alert" className="text-sm text-danger sm:col-span-3">{error.mensaje}</p>}
        </>}
        <div className="sm:col-span-3">
          <Campo id="observacion-ingreso" etiqueta="Observación (opcional)">
            <Input id="observacion-ingreso" className={campo} maxLength={250} value={observacion}
              onChange={e => { limpiarRevision(); setObservacion(e.target.value) }} />
          </Campo>
        </div>
      </Card>
      {lineas.map((l, i) => <IngresoLinea key={l.id} linea={l} numero={i + 1} opciones={opciones} compra={compraSeleccionada} cambiar={d => cambiar(i, d)}
        error={error?.campo === 'linea-' + (i + 1) ? error.mensaje : undefined}
        quitar={lineas.length > 1 ? () => { limpiarRevision(); setLineas(ls => ls.filter(x => x.id !== l.id)) } : undefined}
        otrasSeries={lineas.filter(x => x.id !== l.id && x.productoId === l.productoId).flatMap(x => x.series)} />)}
      <Button variant="secondary" onClick={() => { limpiarRevision(); setLineas(ls => [...ls, nuevaLinea()]) }}>Agregar línea</Button>
      {revision && <Card className="space-y-3 p-4">
        <p role="status">Revisa las fechas de caducidad antes de confirmar.</p>
        <ul className="list-disc pl-5 text-sm">{revision.diferencias.map(x => <li key={x.linea}>
          Línea {x.linea} · Lote {x.lote}. Fecha capturada {fecha(x.capturada)}. Otras fechas {x.registradas.map(fecha).join(', ')}.
        </li>)}</ul>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={limpiarRevision}>Revisar fechas</Button>
          <Button onClick={() => void guardar(revision.revision)}>Registrar ingreso con estas fechas</Button>
        </div>
      </Card>}
    </fieldset>
    {error && error.campo !== 'respaldo' && !error.campo?.startsWith('linea-') && <p role="alert" className="text-sm text-danger">{error.mensaje}</p>}
    {error?.codigo === 'COMPRA_SALDO_INSUFICIENTE' && <Button variant="secondary" onClick={recargar}>Revisar saldo</Button>}
    {(ingresoPorRevisar || error?.codigo === 'COMPRA_INGRESO_POR_REVISAR') && (volverCompra || revisarCompra) &&
      <Button variant="secondary" disabled={ocupado || incierto} onClick={revisarRespaldo}>Revisar ingreso existente</Button>}
    <div role="status">{ocupado && 'Guardando ingreso…'}</div>
    <BarraAcciones fija className="justify-end">
      <p className="mr-auto text-sm text-slate">{lineas.length === 1 ? '1 línea en este ingreso' : `${lineas.length} líneas en este ingreso`}</p>
      {volverCompra && <Button variant="secondary" disabled={ocupado} onClick={volverCompra}>Volver a la compra</Button>}
      <Button type="button" variant="secondary" disabled={ocupado || incierto} onClick={volverLista}>Volver a ingresos</Button>
      {(!revision || incierto) && <Button type="submit" disabled={ocupado || (!incierto && (compraNoDisponible || ingresoPorRevisar || sinSaldo))}>
        {incierto ? 'Volver a intentar' : 'Confirmar ingreso'}
      </Button>}
    </BarraAcciones>
  </form>
}

function Campo({ id, etiqueta, children }: { id: string; etiqueta: string; children: ReactNode }) {
  return <Field label={etiqueta} htmlFor={id}>{children}</Field>
}

function IngresoLinea({ linea: l, numero, opciones, compra, cambiar, quitar, error, otrasSeries }: {
  linea: Borrador; numero: number; opciones: OpcionesIngreso; compra?: OpcionesIngreso['compras'][number]; cambiar: (datos: Partial<Borrador>) => void
  quitar?: () => void; error?: string; otrasSeries: string[]
}) {
  const id = l.id
  const [buscar, setBuscar] = useState('')
  const [buscarPais, setBuscarPais] = useState('')
  const [individual, setIndividual] = useState('')
  const [pegadas, setPegadas] = useState('')
  const [aviso, setAviso] = useState('')
  const producto = opciones.productos.find(x => String(x.id) === l.productoId)
  const control = producto?.control
  const origen = compra?.lineas.find(x => String(x.id) === l.compraLineaId)
  function agregarSeries(texto: string, conservar: (texto: string) => void) {
    const existentes = new Set([...l.series, ...otrasSeries].map(x => x.toUpperCase()))
    const rechazadas: string[] = []
    const nuevas: string[] = []
    for (const serie of texto.split(/\r?\n/).map(s => s.trim()).filter(Boolean)) {
      const normal = serie.toUpperCase()
      if (existentes.has(normal) || serie.length > 100) rechazadas.push(serie)
      else { existentes.add(normal); nuevas.push(serie) }
    }
    setAviso(rechazadas.length ? `Revisa estas series repetidas o demasiado largas: ${rechazadas.join(', ')}.` : '')
    if (nuevas.length) cambiar({ series: [...l.series, ...nuevas] })
    conservar(rechazadas.join('\n'))
  }
  return <Card className="space-y-3 p-4">
    <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Línea {numero}</h2>
      {quitar && <Button size="sm" variant="secondary" onClick={quitar}>Quitar línea {numero}</Button>}</div>
    <div className="grid gap-3 sm:grid-cols-2">
      {compra && <div className="min-w-0 sm:col-span-2">
        <Campo id={id + 'linea-compra'} etiqueta="Línea de la compra">
          <SelectInput id={id + 'linea-compra'} className={campo + ' min-w-0'} required value={l.compraLineaId}
            onChange={e => cambiar({ compraLineaId: e.target.value, unidad: '', distribucion: {}, destinoSeries: {} })}>
            <option value="">Selecciona una línea de inventario</option>
            {compra.lineas.map(x => <option key={x.id} value={x.id} disabled={x.pendiente === 0}>
              Línea {x.numero} · {x.descripcion}{x.pendiente != null ? ' · Pendiente ' + x.pendiente : ''}
            </option>)}
          </SelectInput>
        </Campo>
        {origen?.pendiente != null && <p className="mt-2 text-sm text-slate">
          Comprada {origen.cantidad} · Ya recibida {origen.recibida ?? 0} · Pendiente {origen.pendiente} · {unidadCompra(origen.unidad)}
        </p>}
      </div>}
      <Campo id={id + 'buscar'} etiqueta="Buscar producto">
        <Input id={id + 'buscar'} type="search" className={campo} placeholder="Código o nombre"
          value={buscar} onChange={e => setBuscar(e.target.value)} />
      </Campo>
      <Campo id={id + 'producto'} etiqueta="Producto">
        <SelectInput id={id + 'producto'} className={campo} value={l.productoId} onChange={e => {
          cambiar({ productoId: e.target.value, lote: '', caducidad: '', paisCodigo: '', series: [], distribucion: {}, destinoSeries: {} })
          setIndividual(''); setPegadas(''); setAviso('')
        }}>
          <option value="">Selecciona un producto</option>
          {opciones.productos.filter(x => x.id === producto?.id || textoBusqueda(x.codigo + ' ' + x.nombre).includes(textoBusqueda(buscar)))
            .map(x => <option key={x.id} value={x.id}>{x.codigo} · {x.nombre}</option>)}
        </SelectInput>
      </Campo>
      {producto && <div className="text-sm text-slate sm:col-span-2">Unidad del producto: {producto.unidadCodigo ? `(${producto.unidadCodigo}) ${producto.unidadNombre ?? ''}` : 'Sin verificar'}
        {origen?.unidad && producto.unidadCodigo && origen.unidad !== producto.unidadCodigo && <p role="alert" className="text-danger">La unidad de la factura no coincide con la del producto. Revisa ambas antes de recibir.</p>}</div>}
      <Campo id={id + 'estante'} etiqueta="Estante"><SelectInput id={id + 'estante'} className={campo} value={l.estanteId}
        onChange={e => cambiar({ estanteId: e.target.value })}>
        <option value="">Selecciona un estante</option>
        {opciones.estantes.map(x => <option key={x.id} value={x.id}>{x.bodega} · {x.codigo}{x.nombre && ' · ' + x.nombre}</option>)}
      </SelectInput></Campo>
      <Campo id={id + 'cantidad'} etiqueta={control === 'SERIE' ? 'Cantidad esperada' : 'Cantidad'}>
        <Input id={id + 'cantidad'} className={campo} inputMode="decimal" value={l.cantidad} onChange={e => cambiar({ cantidad: e.target.value })} />
      </Campo>
      {origen?.unidad && <Field label="Unidad física recibida" htmlFor={id + 'unidad'} hint={'Unidad documentada: ' + unidadCompra(origen.unidad)}
        hintId={id + 'unidad-ayuda'}>
        <Input id={id + 'unidad'} className={campo} value={l.unidad} aria-describedby={id + 'unidad-ayuda'}
          onChange={e => cambiar({ unidad: e.target.value })} />
      </Field>}
      <Field htmlFor={id + 'costo'} label="Costo unitario en dólares" hint="Ingresa el costo en dólares que usarás para esta recepción."
        hintId={id + 'costo-ayuda'}>
        <Input id={id + 'costo'} className={campo} inputMode="decimal" value={l.costo} aria-describedby={id + 'costo-ayuda'}
          onChange={e => cambiar({ costo: e.target.value })} />
      </Field>
      {control === 'LOTE' && <>
        <Campo id={id + 'lote'} etiqueta="Código de lote"><Input id={id + 'lote'} className={campo} maxLength={100}
          value={l.lote} onChange={e => cambiar({ lote: e.target.value })} /></Campo>
        <Campo id={id + 'caducidad'} etiqueta="Fecha de caducidad"><DateInput id={id + 'caducidad'} className={campo}
          value={l.caducidad} onChange={e => cambiar({ caducidad: e.target.value })} /></Campo>
      </>}
      {(control === 'SERIE' || control === 'LOTE') && <>
        <Campo id={id + 'buscar-pais'} etiqueta="Buscar país"><Input id={id + 'buscar-pais'} type="search" className={campo}
          placeholder="Código o nombre" value={buscarPais} onChange={e => setBuscarPais(e.target.value)} /></Campo>
        <Campo id={id + 'pais'} etiqueta="País de origen (opcional)"><SelectInput id={id + 'pais'} className={campo}
          value={l.paisCodigo} onChange={e => cambiar({ paisCodigo: e.target.value })}>
          <option value="">Sin país indicado</option>
          {opciones.paises.filter(x => x.codigo === l.paisCodigo || textoBusqueda(x.codigo + ' ' + x.nombre).includes(textoBusqueda(buscarPais)))
            .map(x => <option key={x.codigo} value={x.codigo}>({x.codigo}) {x.nombre}</option>)}
        </SelectInput></Campo>
      </>}
    </div>
    {control === 'SERIE' && <div className="space-y-2">
      <p role="status">{l.series.length} de {l.cantidad || '0'} series capturadas</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2"><Campo id={id + 'serie'} etiqueta="Número de serie">
          <Input id={id + 'serie'} className={campo} value={individual} onChange={e => setIndividual(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); agregarSeries(individual, setIndividual) } }} />
        </Campo><Button variant="secondary" onClick={() => agregarSeries(individual, setIndividual)}>Agregar serie</Button></div>
        <div className="space-y-2"><Campo id={id + 'series'} etiqueta="Pegar una serie por línea">
          <Textarea id={id + 'series'} className={campo} rows={2} value={pegadas} onChange={e => setPegadas(e.target.value)} />
        </Campo><Button variant="secondary" onClick={() => agregarSeries(pegadas, setPegadas)}>Agregar series pegadas</Button></div>
      </div>
      {aviso && <p role="alert" className="text-sm text-danger [overflow-wrap:anywhere]">{aviso}</p>}
      <ul className="flex flex-wrap gap-2">{l.series.map(s => <li key={s} className="max-w-full [overflow-wrap:anywhere]">
        <Button size="sm" variant="secondary" onClick={() => cambiar({ series: l.series.filter(x => x !== s) })}>Quitar {s}</Button>
      </li>)}</ul>
    </div>}
    {origen?.asignaciones?.length ? <div id={id + 'distribucion'} tabIndex={-1} className="space-y-3 border-t border-line pt-3">
      {control === 'SERIE' ? <fieldset className="space-y-3"><legend className="font-semibold text-navy">Destino de cada serie recibida</legend>
        <p className="text-sm text-slate">Selecciona para cada serie su presupuesto o inventario general. No se asignan automáticamente.</p>
        {l.series.map((serie, indice) => <Field key={serie} label={`Destino de la serie ${serie}`} htmlFor={`${id}destino-serie-${indice}`}>
          <SelectInput id={`${id}destino-serie-${indice}`} className={campo} value={l.destinoSeries[serie] ?? ''}
            onChange={e => cambiar({ destinoSeries: { ...l.destinoSeries, [serie]: e.target.value } })}>
            <option value="">Selecciona un destino</option>
            {destinosAsignados(origen).map(d => <option key={d.id} value={d.id}>{d.nombre} · Pendiente {d.limite}</option>)}
          </SelectInput>
        </Field>)}
      </fieldset> : <DistribucionCantidades modo="recepcion" capacidad={l.cantidad} unidad={unidadCompra(origen.unidad)}
        destinos={destinosAsignados(origen)} valores={l.distribucion} cambiar={(destino, cantidad) => cambiar({ distribucion: { ...l.distribucion, [destino]: cantidad } })} />}
    </div> : null}
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
  </Card>
}

export function IngresoGuardado({ id }: { id: number }) {
  const leer = useCallback((signal: AbortSignal) => consultarIngreso(id, signal), [id])
  const info = useLecturaFinanciera(leer)
  if (info.error) return <ErrorState message="No pudimos abrir el ingreso." onRetry={info.recargar} />
  if (!info.data) return <LoadingState label="Cargando ingreso…" />
  const ingreso = info.data
  return <div className="space-y-2">
    <RespaldoIngreso tipo={ingreso.tipoDte ? `DTE-${ingreso.tipoDte}` : ingreso.tipoDocumentoRespaldo}
      numero={ingreso.numeroDocumentoRespaldo} proveedor={ingreso.proveedor} />
    {ingreso.observacion && <p className="text-sm [overflow-wrap:anywhere]">Observación: {ingreso.observacion}</p>}
    <Detalle lineas={ingreso.lineas} />
    {Boolean(ingreso.distribucion?.length) && <section className="space-y-2 border-t border-line pt-3">
      <h3 className="font-semibold">Destino de las unidades recibidas</h3>
      <ul className="space-y-1 text-sm">{ingreso.distribucion?.map((d, i) => <li key={`${d.ingresoLineaId}-${d.asignacionId ?? 'general'}-${i}`} className="wrap-anywhere">
        {ingreso.lineas.find(l => l.id === d.ingresoLineaId)?.producto ?? 'Línea recibida'} · {d.referencia ? `Presupuesto ${d.referencia} · Versión ${d.numeroVersion}` : 'Inventario general'} · {d.cantidad}
        {Boolean(d.series?.length) && <> · Series: {d.series?.join(', ')}</>}
      </li>)}</ul>
    </section>}
  </div>
}

function RespaldoIngreso({ tipo, numero, proveedor }: { tipo: string | null; numero: string | null; proveedor: string | null }) {
  return <div className="text-sm [overflow-wrap:anywhere]">
    <p>Documento de respaldo: {tipo && numero ? `${tipo} · ${numero}` : 'Sin documento indicado'}</p>
    {proveedor && <p>Proveedor: {proveedor}</p>}
  </div>
}

function ExistenciasPanel() {
  const [productoId, setProducto] = useState('')
  const [estanteId, setEstante] = useState('')
  const [detalle, setDetalle] = useState<{ productoId: number; estanteId: number }>()
  const [ingresoId, setIngresoId] = useState<number>()
  const leerDetalle = useCallback((signal: AbortSignal) => detalleExistencias(detalle!.productoId, detalle!.estanteId, signal), [detalle])
  const todas = useLecturaFinanciera(leerExistencias)
  const lineas = useLecturaFinanciera(detalle ? leerDetalle : null)
  const productos = new Map(todas.data?.map(x => [x.productoId, x.codigo + ' · ' + x.producto]))
  const estantes = new Map(todas.data?.map(x => [x.estanteId, x.bodega + ' · ' + x.estante]))
  return <div className="space-y-4">
    {todas.error ? <ErrorState message="No pudimos consultar las existencias." onRetry={todas.recargar} />
      : !todas.data ? <LoadingState label="Consultando existencias…" />
      : <ListadoLocal etiqueta="Existencias" placeholder="Producto, código, bodega o estante"
        encabezados={['Código', 'Producto', 'Ubicación y saldo', 'Estado']}
        vacio={<EmptyState title="No hay existencias para esta selección." />}
        claveFiltro={productoId || estanteId ? productoId + ':' + estanteId : ''}
        limpiarExtra={() => { setProducto(''); setEstante(''); setDetalle(undefined); setIngresoId(undefined) }}
        filtrosExtra={<div className="grid gap-3 sm:grid-cols-2">
      <Campo id="stock-producto" etiqueta="Producto"><SelectInput id="stock-producto" className={campo} value={productoId}
        onChange={e => { setProducto(e.target.value); setDetalle(undefined); setIngresoId(undefined) }}><option value="">Todos los productos</option>
        {[...productos].map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
      </SelectInput></Campo>
      <Campo id="stock-estante" etiqueta="Estante"><SelectInput id="stock-estante" className={campo} value={estanteId}
        onChange={e => { setEstante(e.target.value); setDetalle(undefined); setIngresoId(undefined) }}><option value="">Todos los estantes</option>
        {[...estantes].map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
      </SelectInput></Campo>
    </div>} filas={todas.data.filter(x => (!productoId || String(x.productoId) === productoId)
      && (!estanteId || String(x.estanteId) === estanteId)).map(x => ({
      id: x.productoId + ':' + x.estanteId, codigo: x.codigo, titulo: x.producto,
      texto: `${x.codigo} ${x.producto} ${x.bodega} ${x.estante}`,
      datos: <><p>{x.bodega} · {x.estante}</p><p>Disponible operativo <strong>{x.cantidad}</strong></p>
        {x.fisico != null && <p>Físico <strong>{x.fisico}</strong></p>}
        {x.vencido != null && <p>Vencido <strong>{x.vencido}</strong></p>}
        {x.pendienteDisposicion != null && <p>Pendiente de baja o recuperación <strong>{x.pendienteDisposicion}</strong></p>}</>,
      acciones: <Button size="sm" variant="secondary" onClick={() => { setDetalle(x); setIngresoId(undefined) }}>Ver detalle</Button>,
    }))} />}
    {detalle && <Card className="space-y-3 p-4">
      {ingresoId === undefined ? <>
        <h2 className="font-semibold">Detalle de existencias</h2>
        <Button size="sm" variant="secondary" onClick={() => setDetalle(undefined)}>Cerrar detalle</Button>
        {lineas.error ? <ErrorState message="No pudimos cargar el detalle." onRetry={lineas.recargar} />
          : !lineas.data ? <LoadingState label="Cargando detalle…" /> : <Detalle lineas={lineas.data} verIngreso={setIngresoId} />}
      </> : <>
        <h2 className="font-semibold">Detalle del ingreso {ingresoId}</h2>
        <Button size="sm" variant="secondary" onClick={() => setIngresoId(undefined)}>Volver al detalle de existencias</Button>
        <IngresoGuardado id={ingresoId} />
      </>}
    </Card>}
  </div>
}

function Detalle({ lineas, verIngreso }: { lineas: DetalleIngreso[]; verIngreso?: (id: number) => void }) {
  return <ListadoLocal etiqueta="Líneas del ingreso" placeholder="Producto, ubicación, lote o serie"
    encabezados={['Código', 'Producto', 'Detalle del ingreso', 'Estado']}
    filas={lineas.map(l => ({
      id: l.id, codigo: l.codigo, titulo: l.producto,
      texto: [l.codigo, l.producto, l.bodega, l.estante, l.lote, l.serie, l.pais].join(' '),
      datos: <>
        <p>{l.bodega} · {l.estante} · Cantidad {l.cantidad} · Costo unitario {formatMoney(l.costoUnitario)}</p>
        <p>Ingreso {l.ingresoId} · {fecha(l.fechaRecepcion)}{l.compraId && ' · Compra ' + l.compraId}{l.compraLineaNumero != null && ' · Línea ' + l.compraLineaNumero}</p>
        {l.lote && <p>Lote {l.lote} · Caducidad {l.caducidad && fecha(l.caducidad)}</p>}
        {l.serie && <p>Serie {l.serie}</p>}
        {(l.lote || l.serie) && <p>País de origen {l.pais ?? 'Sin indicar'}</p>}
      </>,
      estado: l.compensada ? <InsigniaEstado tono="atencion" icono={CircleAlert}>Retirada por cambio de destino</InsigniaEstado> : undefined,
      acciones: verIngreso && <Button size="sm" variant="secondary" onClick={() => verIngreso(l.ingresoId)}>Ver ingreso {l.ingresoId}</Button>,
    }))} />
}
