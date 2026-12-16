import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import {
  buscarOpcionPresupuesto, detallePresupuesto, guardarPresupuesto, productoPresupuesto,
  type DetallePresupuesto, type ProductoPresupuesto, type TipoPresupuesto,
} from '../../infrastructure/http/presupuestos'
import { Button } from '../ui/Button'
import { ChevronLeftIcon, InfoIcon, MinusIcon, PlusIcon, SaveIcon, TrashIcon } from '../ui/Icons'
import { Combobox, type OpcionCombobox } from '../ui/Combobox'
import { Card } from '../ui/Card'
import { Field } from '../ui/Field'
import { PageHeader } from '../ui/Layout'
import { controlAreaClassName, controlClassName } from '../ui/controls'
import { EditorComentarios } from './EditorComentarios'
import { ResumenPresupuesto } from './ResumenPresupuesto'
import { estadosPresupuesto } from './estadosPresupuesto'
import { EstadoPresupuestoBadge } from './EstadoPresupuestoBadge'
import { SelectInput } from '../ui/SelectInput'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { Input } from '@/presentation/shadcn/ui/input'
import { Button as BotonBase } from '@/presentation/shadcn/ui/button'
import { DateInput } from '../ui/DateInput'

const tipos = { '01': 'Factura (DTE-01)', '03': 'Crédito fiscal (DTE-03)' }
const MAX_CANTIDAD = 99_999_999_999n * 100_000_000n
const normalizar = (texto: string) => texto.replace(/\r\n?/g, '\n').replaceAll('\0', '')
const longitud = (texto: string) => Array.from(normalizar(texto)).length

type BorradorLinea = {
  clave: string; informativa: boolean; producto?: ProductoPresupuesto; cantidad: string; precio: string; comentario: string
}

const nuevaLinea = (informativa = false): BorradorLinea =>
  ({ clave: crypto.randomUUID(), informativa, cantidad: informativa ? '' : '1', precio: '', comentario: '' })

function atributosError(id: string, error?: string, ayuda?: string) {
  return {
    'aria-invalid': error ? true : undefined,
    'aria-describedby': [ayuda, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
  }
}

function idError(id: string, error?: string) {
  return error ? `${id}-error` : undefined
}

function decimalEscalado(valor: string) {
  if (!/^\d{1,11}(?:\.\d{1,8})?$/.test(valor)) return undefined
  const [entero, fraccion = ''] = valor.split('.')
  return BigInt(entero + fraccion.padEnd(8, '0'))
}

function importes(linea: BorradorLinea) {
  const cantidad = decimalEscalado(linea.cantidad) ?? 0n
  const precio = decimalEscalado(linea.precio) ?? 0n
  const base = linea.producto ? (cantidad * precio + 50000000000000n) / 100000000000000n : 0n
  return { base, iva: (base * 13n + 50n) / 100n }
}

function usd(centavos: bigint) {
  return '$' + (centavos / 100n).toLocaleString('en-US') + '.' + String(centavos % 100n).padStart(2, '0')
}

function cantidadTexto(cantidad: bigint) {
  const parte = String(cantidad % 100000000n).padStart(8, '0').replace(/0+$/, '')
  return parte ? `${cantidad / 100000000n}.${parte}` : String(cantidad / 100000000n)
}

function ChipTipoItem({ codigo }: { codigo?: string | null }) {
  if (!codigo) return null
  const esServicio = codigo === '2'
  const esMixto = codigo === '3'
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md px-2.5 py-1 text-xs font-semibold ${
        esServicio || esMixto ? 'bg-teal-soft text-teal-deep' : 'bg-sky-soft/60 text-sky-deep'
      }`}
    >
      {esServicio ? 'Servicio' : esMixto ? 'Producto y servicio' : 'Producto'}
    </span>
  )
}

export function EditorPresupuesto({ datos, volver, guardado }: {
  datos?: DetallePresupuesto; volver: () => void; guardado: (id: number) => void
}) {
  const [clave] = useState(() => datos?.claveCreacion ?? crypto.randomUUID())
  const [tipo, setTipo] = useState<TipoPresupuesto>(datos?.tipo ?? '')
  const [cliente, setCliente] = useState<OpcionCombobox | null>(datos ? { id: String(datos.cliente.id), text: datos.cliente.nombre } : null)
  const [vigencia, setVigencia] = useState(datos?.validoHasta ?? '')
  const [lineas, setLineas] = useState<BorradorLinea[]>(() => datos?.lineas.map(x => ({
    clave: crypto.randomUUID(), informativa: x.productoId === null, cantidad: x.cantidad ?? '', precio: x.precioUnitario ?? '',
    comentario: x.comentario, producto: x.productoId === null ? undefined : {
      id: x.productoId, codigo: x.codigo ?? '', nombre: x.nombre ?? '', tipoItemCodigo: x.tipoItemCodigo ?? '', saldo: x.saldo,
    },
  })) ?? [nuevaLinea()])
  const [comentarios, setComentarios] = useState(datos?.comentarios ?? [])
  const [ocupado, setOcupado] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [conflicto, setConflicto] = useState(false)
  const [estadoActual, setEstadoActual] = useState('')
  const [errores, setErrores] = useState<Record<string, string>>({})
  const formulario = useRef<HTMLFormElement>(null)
  const primerError = useRef<string>(null)

  useEffect(() => {
    if (!primerError.current) return
    const control = document.getElementById(primerError.current)
    const selector = control?.nextElementSibling?.querySelector<HTMLElement>('[role="combobox"]')
    const objetivo = selector ?? control
    objetivo?.focus()
    primerError.current = null
  }, [errores])

  const textoGeneral = comentarios.map(b => b.segmentos.map(s => s.texto).join('')).join('\n')
  const generales = longitud(textoGeneral)
  const totales = lineas.reduce((acc, l) => {
    const t = importes(l)
    return { base: acc.base + t.base, iva: acc.iva + t.iva }
  }, { base: 0n, iva: 0n })
  const solicitado = new Map<number, bigint>()
  for (const l of lineas) if (l.producto) solicitado.set(l.producto.id,
    (solicitado.get(l.producto.id) ?? 0n) + (decimalEscalado(l.cantidad) ?? 0n))

  function limpiarError(...ids: string[]) {
    setErrores(previos => {
      if (!ids.some(id => previos[id])) return previos
      const siguientes = { ...previos }
      for (const id of ids) delete siguientes[id]
      return siguientes
    })
  }

  function mostrarErrores(campos: Record<string, string>) {
    primerError.current = Object.keys(campos)[0]
    setErrores(campos)
  }

  async function guardar() {
    if (ocupado) return
    setMensaje('')
    setConflicto(false)
    setEstadoActual('')
    const campos: Record<string, string> = {}
    if (!cliente) campos['presupuesto-cliente'] = 'Selecciona un cliente.'
    if (!tipo) campos['presupuesto-tipo'] = 'Selecciona Factura o Crédito fiscal.'
    if ((formulario.current?.elements.namedItem('presupuesto-vigencia') as HTMLInputElement | null)?.validity.customError)
      campos['presupuesto-vigencia'] = 'Ingresa una fecha válida.'
    for (const l of lineas) {
      if (!l.informativa) {
        if (!l.producto) campos[`producto-${l.clave}`] = 'Selecciona un producto o servicio.'
        if ((decimalEscalado(l.cantidad) ?? 0n) <= 0n)
          campos[`cantidad-${l.clave}`] = 'Ingresa una cantidad mayor que cero, con hasta 8 decimales.'
        if (decimalEscalado(l.precio) === undefined)
          campos[`precio-${l.clave}`] = 'Ingresa un precio válido, con hasta 8 decimales.'
      }
      if (longitud(l.comentario.trim()) > 550) campos[`texto-${l.clave}`] = 'Usa hasta 550 caracteres.'
      if (l.informativa && !l.comentario.trim()) campos[`texto-${l.clave}`] = 'Escribe el texto de la línea.'
    }
    if (!lineas.some(l => !l.informativa)) campos['agregar-producto'] = 'Agrega al menos un producto o servicio.'
    if (generales > 150) campos['presupuesto-comentarios'] = 'Usa hasta 150 caracteres.'
    mostrarErrores(campos)
    if (!tipo || !cliente || Object.keys(campos).length) return
    setOcupado(true)
    try {
      const resultado = await guardarPresupuesto(datos?.id, {
        claveCreacion: clave, revision: datos?.revision, tipo, clienteId: Number(cliente.id), validoHasta: vigencia || null,
        comentarios: textoGeneral ? comentarios : [],
        lineas: lineas.map(l => ({ productoId: l.producto?.id ?? null, cantidad: l.informativa ? null : l.cantidad,
          precioUnitario: l.informativa ? null : l.precio, comentario: l.comentario })),
      })
      guardado(resultado.id)
    } catch (error) {
      if (error instanceof ApiError && error.status < 500) {
        const camposApi: Record<string, string> = {
          tipo: 'presupuesto-tipo', cliente: 'presupuesto-cliente', validoHasta: 'presupuesto-vigencia',
          comentarios: 'presupuesto-comentarios', lineas: 'agregar-producto',
        }
        const linea = /^linea-(\d+)$/.exec(error.campo ?? '')
        const fila = linea && lineas[Number(linea[1]) - 1]
        const id = fila ? `linea-${fila.clave}` : camposApi[error.campo ?? '']
        if (id) mostrarErrores({ [id]: error.message })
        else if (error.status === 409) {
          setConflicto(Boolean(datos))
          setMensaje(datos ? 'La versión cambió. Tu captura sigue aquí. Revisa el estado actual antes de continuar.'
            : 'Ya existe un borrador con otros datos. Tu captura sigue aquí. Conserva lo que necesites antes de volver al listado.')
        } else setMensaje(error.message)
      } else setMensaje('No pudimos confirmar el guardado. Tu captura sigue aquí. Reintenta con los mismos datos para comprobarlo.')
    } finally { setOcupado(false) }
  }

  return <section className="space-y-6">
    <PageHeader
      badge={datos ? <EstadoPresupuestoBadge estado={datos.flujo.estado} /> : undefined}
      title={datos ? 'Presupuesto' : 'Nuevo presupuesto'}
      description={datos
        ? `P-${datos.flujo.referencia} · Versión ${datos.flujo.numeroVersion}`
        : 'Completa los datos del cliente y agrega los productos o servicios a cotizar.'}
      actions={<Button variant="secondary" size="md" onClick={volver}>
        <ChevronLeftIcon className="h-[18px] w-[18px]" />
        {datos ? 'Volver al presupuesto' : 'Volver a Presupuestos'}
      </Button>} />
    <form ref={formulario} noValidate onSubmit={e => { e.preventDefault(); void guardar() }} className="space-y-6">
      <fieldset disabled={ocupado} className="min-w-0 space-y-6">
        <Card className="p-5 sm:p-6">
          <div className="grid gap-5 lg:grid-cols-3">
            <Field label="Cliente" required error={errores['presupuesto-cliente']} errorId="presupuesto-cliente-error">
              <Combobox id="presupuesto-cliente" etiqueta="Cliente" placeholder="Busca un cliente" valor={cliente}
                alCambiar={valor => { setCliente(valor); limpiarError('presupuesto-cliente') }} buscar={buscarClientes}
                disabled={ocupado} requerido errorId={idError('presupuesto-cliente', errores['presupuesto-cliente'])} />
            </Field>
            <Field label="Tipo de documento" htmlFor="presupuesto-tipo" required
              error={errores['presupuesto-tipo']} errorId="presupuesto-tipo-error">
              <SelectInput id="presupuesto-tipo" className={controlClassName} value={tipo} required
                {...atributosError('presupuesto-tipo', errores['presupuesto-tipo'])}
                onChange={e => { setTipo(e.target.value as TipoPresupuesto); limpiarError('presupuesto-tipo') }}>
                <option value="">Selecciona el tipo</option>
                <option value="01">{tipos['01']}</option>
                <option value="03">{tipos['03']}</option>
              </SelectInput>
            </Field>
            <Field label="Válido hasta" htmlFor="presupuesto-vigencia"
              error={errores['presupuesto-vigencia']} errorId="presupuesto-vigencia-error">
              <DateInput id="presupuesto-vigencia" className={controlClassName} value={vigencia}
                {...atributosError('presupuesto-vigencia', errores['presupuesto-vigencia'])}
                onChange={e => { setVigencia(e.target.value); limpiarError('presupuesto-vigencia') }} />
            </Field>
          </div>
        </Card>
        <Card ariaLabelledby="presupuesto-lineas" className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <h2 id="presupuesto-lineas" className="text-base font-semibold text-navy">Ítems del presupuesto</h2>
              <span className="inline-flex items-center rounded-full bg-surface-soft px-2.5 py-1 text-xs font-medium tabular-nums text-slate">
                {lineas.length} {lineas.length === 1 ? 'ítem agregado' : 'ítems agregados'}
              </span>
            </div>
            <Button id="agregar-producto" variant="secondary" size="md"
              aria-describedby={idError('agregar-producto', errores['agregar-producto'])}
              onClick={() => { setLineas(ls => [...ls, nuevaLinea()]); limpiarError('agregar-producto') }}
              disabled={lineas.length >= 200}>
              <PlusIcon className="h-[18px] w-[18px]" />
              Agregar producto o servicio
            </Button>
          </div>
          {errores['agregar-producto'] && <p id="agregar-producto-error" role="alert" className="text-xs text-danger">
            {errores['agregar-producto']}
          </p>}
          <div className="space-y-3">
            {lineas.map((linea, i) => <EditorLinea key={linea.clave} linea={linea} numero={i + 1} ocupado={ocupado} errores={errores}
              limpiarError={limpiarError} solicitado={linea.producto ? solicitado.get(linea.producto.id) ?? 0n : 0n}
              cambiar={datos => setLineas(ls => ls.map(l => l.clave === linea.clave ? { ...l, ...datos } : l))}
              quitar={() => {
                setLineas(ls => ls.filter(l => l.clave !== linea.clave))
                limpiarError(...['linea', 'producto', 'cantidad', 'precio', 'texto'].map(c => `${c}-${linea.clave}`))
              }} />)}
          </div>
          <div className="flex flex-col gap-3 border-t border-line pt-4">
            {lineas.length > 0 && <BotonBase unstyled type="button" disabled={lineas.length >= 200}
              onClick={() => { setLineas(ls => [...ls, nuevaLinea()]); limpiarError('agregar-producto') }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong bg-surface-soft/60 px-4 py-3 text-sm font-medium text-slate transition-colors hover:border-teal/50 hover:bg-surface-soft hover:text-navy disabled:cursor-not-allowed disabled:opacity-50">
              <PlusIcon className="h-[18px] w-[18px]" />
              Agregar otro producto o servicio
            </BotonBase>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-xl text-xs leading-4 text-slate">
                Cada línea conserva su comentario y se incluye en la vista previa del PDF.
              </p>
              <Button variant="secondary" size="md"
                onClick={() => setLineas(ls => [...ls, nuevaLinea(true)])} disabled={lineas.length >= 200}>
                <PlusIcon className="h-[18px] w-[18px]" />
                Agregar línea de comentario
              </Button>
            </div>
          </div>
        </Card>
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <EditorComentarios bloques={comentarios} cambiar={valor => { setComentarios(valor); limpiarError('presupuesto-comentarios') }}
              contador={generales} ocupado={ocupado} error={errores['presupuesto-comentarios']} />
          </div>
          <div className="lg:col-span-5">
            {tipo ? <ResumenPresupuesto conIva={tipo === '01'}
              subtotal={usd(totales.base + (tipo === '01' ? totales.iva : 0n))}
              iva={usd(totales.iva)} total={usd(totales.base + totales.iva)} />
              : <Card className="p-5">
                <h2 className="text-base font-semibold text-navy">Resumen financiero</h2>
                <p className="mt-2 text-sm text-slate">Selecciona el tipo de documento para ver el resumen de importes.</p>
              </Card>}
          </div>
        </div>
      </fieldset>
      {mensaje && <p role="alert" className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">{mensaje}</p>}
      {conflicto && datos && <Button variant="secondary" size="md" onClick={() => {
        void detallePresupuesto(datos.id, AbortSignal.timeout(10000)).then(actual => {
          setEstadoActual(`Versión ${actual.flujo.numeroVersion} · ${estadosPresupuesto[actual.flujo.estado]}. Tu captura sigue en pantalla.`)
        }).catch(() => setEstadoActual('No pudimos consultar el estado actual. Inténtalo de nuevo.'))
      }}>Revisar estado actual</Button>}
      {estadoActual && <p role="status" className="text-sm text-slate">{estadoActual}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" size="md" disabled={ocupado}>
          <SaveIcon className="h-[18px] w-[18px]" />
          {ocupado ? 'Guardando…' : 'Guardar borrador'}
        </Button>
        <p className="text-sm text-slate">Guarda el presupuesto antes de abrir la vista previa.</p>
      </div>
    </form>
  </section>
}

async function buscar(recurso: 'clientes' | 'productos', texto: string, signal: AbortSignal) {
  const resultados = await buscarOpcionPresupuesto(recurso, texto, signal)
  return { results: resultados.map(x => ({ id: String(x.id), text: x.codigo ? `${x.codigo} · ${x.nombre}` : x.nombre })) }
}

const buscarClientes = (texto: string, _pagina: number, signal: AbortSignal) => buscar('clientes', texto, signal)
const buscarProductos = (texto: string, _pagina: number, signal: AbortSignal) => buscar('productos', texto, signal)

function EditorLinea({ linea, numero, ocupado, solicitado, errores, limpiarError, cambiar, quitar }: {
  linea: BorradorLinea; numero: number; ocupado: boolean; solicitado: bigint
  errores: Record<string, string>; limpiarError: (...ids: string[]) => void
  cambiar: (datos: Partial<BorradorLinea>) => void; quitar: () => void
}) {
  const pendiente = useRef<AbortController | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => () => pendiente.current?.abort(), [])
  const filaId = `linea-${linea.clave}`
  const productoId = `producto-${linea.clave}`
  const cantidadId = `cantidad-${linea.clave}`
  const precioId = `precio-${linea.clave}`
  const textoId = `texto-${linea.clave}`
  const contadorId = `${textoId}-contador`
  const caracteres = longitud(linea.comentario.trim())
  const errorProducto = error ? 'No pudimos consultar el producto. Vuelve a seleccionarlo.' : errores[productoId]
  const cantidadActual = decimalEscalado(linea.cantidad)
  const puedeDisminuir = !ocupado && cantidadActual !== undefined && cantidadActual > 100_000_000n
  const puedeAumentar = !ocupado && (cantidadActual === undefined || cantidadActual + 100_000_000n <= MAX_CANTIDAD)

  function ajustarCantidad(delta: 1 | -1) {
    if (ocupado) return
    if (cantidadActual === undefined) {
      if (delta > 0) {
        cambiar({ cantidad: '1' })
        limpiarError(cantidadId, filaId)
      }
      return
    }
    const siguiente = cantidadActual + BigInt(delta) * 100_000_000n
    if (siguiente < 0n || siguiente > MAX_CANTIDAD) return
    cambiar({ cantidad: cantidadTexto(siguiente) })
    limpiarError(cantidadId, filaId)
  }

  const seleccionar = (opcion: OpcionCombobox | null) => {
    pendiente.current?.abort()
    setError(false)
    limpiarError(productoId, filaId)
    cambiar({ producto: undefined })
    if (!opcion) return
    const controller = new AbortController()
    pendiente.current = controller
    void productoPresupuesto(opcion.id, controller.signal).then(producto => {
      if (!controller.signal.aborted) cambiar({ producto })
    }).catch(() => { if (!controller.signal.aborted) setError(true) })
  }
  const producto = linea.producto
  const monto = importes(linea)

  return <div className="rounded-xl border border-line bg-white p-4 transition-colors hover:border-line-strong focus-within:border-teal/40">
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-soft text-xs font-semibold tabular-nums text-slate">
        {numero}
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id={filaId} tabIndex={-1} aria-describedby={idError(filaId, errores[filaId])}
            className="text-sm font-semibold text-navy">
            {linea.informativa ? 'Línea de comentario' : 'Línea'} {numero}
          </h3>
          <BotonBase unstyled type="button" onClick={quitar}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-slate transition-colors hover:bg-danger-soft hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:cursor-not-allowed disabled:opacity-50">
            <TrashIcon className="h-4 w-4" />
            Quitar línea {numero}
          </BotonBase>
        </div>
        {errores[filaId] && <p id={`${filaId}-error`} role="alert" className="text-xs text-danger">{errores[filaId]}</p>}
        {!linea.informativa && <>
          <div className="grid gap-3 md:grid-cols-12">
            <Field label="Producto o servicio" required error={errorProducto} errorId={`${productoId}-error`} className="min-w-0 md:col-span-5">
              <div className="flex min-w-0 items-start gap-2">
                <Combobox id={productoId} etiqueta={`Producto o servicio de la línea ${numero}`} placeholder="Busca por código o nombre"
                  valor={producto ? { id: String(producto.id), text: `${producto.codigo} · ${producto.nombre}` } : null}
                  alCambiar={seleccionar} buscar={buscarProductos} disabled={ocupado} requerido
                  errorId={idError(productoId, errorProducto)} className="min-w-0 flex-1" />
                <ChipTipoItem codigo={producto?.tipoItemCodigo} />
              </div>
            </Field>
            <Field label="Cantidad" htmlFor={cantidadId} required error={errores[cantidadId]}
              errorId={`${cantidadId}-error`} className="md:col-span-2">
              <div className={`flex min-h-10 overflow-hidden rounded-lg border bg-white focus-within:border-teal focus-within:ring-2 focus-within:ring-teal/15 ${
                errores[cantidadId] ? 'border-danger' : 'border-line-strong'}`}>
                <BotonBase unstyled type="button" aria-label={`Disminuir cantidad de la línea ${numero}`} onClick={() => ajustarCantidad(-1)}
                  disabled={!puedeDisminuir}
                  className="flex w-9 shrink-0 items-center justify-center text-slate transition-colors hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-40">
                  <MinusIcon className="h-4 w-4" />
                </BotonBase>
                <Input id={cantidadId} inputMode="decimal" required disabled={ocupado}
                  className="w-full min-w-0 border-0 bg-transparent px-1 text-center text-sm text-ink tabular-nums focus:outline-none"
                  value={linea.cantidad} {...atributosError(cantidadId, errores[cantidadId])}
                  onChange={e => { cambiar({ cantidad: e.target.value.replace(',', '.') }); limpiarError(cantidadId, filaId) }} />
                <BotonBase unstyled type="button" aria-label={`Aumentar cantidad de la línea ${numero}`} onClick={() => ajustarCantidad(1)}
                  disabled={!puedeAumentar}
                  className="flex w-9 shrink-0 items-center justify-center text-slate transition-colors hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-40">
                  <PlusIcon className="h-4 w-4" />
                </BotonBase>
              </div>
            </Field>
            <Field label="Precio unitario sin IVA" htmlFor={precioId} required error={errores[precioId]}
              errorId={`${precioId}-error`} className="md:col-span-3">
              <div className="relative">
                <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate">$</span>
                <Input id={precioId} inputMode="decimal" className={`${controlClassName} pl-7 text-right tabular-nums`}
                  value={linea.precio} required {...atributosError(precioId, errores[precioId])}
                  onChange={e => { cambiar({ precio: e.target.value.replace(',', '.') }); limpiarError(precioId, filaId) }} />
              </div>
            </Field>
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <span className="text-xs font-semibold text-slate">Importe sin IVA</span>
              <p className="flex min-h-10 items-center justify-end rounded-lg bg-surface-soft px-3 text-sm font-semibold tabular-nums text-navy">
                {usd(monto.base)}
              </p>
            </div>
          </div>
          {producto && producto.tipoItemCodigo !== '2' && <div role="status"
            className="flex items-start gap-2 rounded-lg border border-line bg-surface-soft px-3 py-2 text-xs leading-4 text-slate">
            <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
            <p>{producto.saldo === null ? 'Existencia no disponible para consulta.' : solicitado > (decimalEscalado(producto.saldo) ?? 0n)
              ? `Hay ${producto.saldo} unidades disponibles y solicitaste ${cantidadTexto(solicitado)}. Puedes guardar el borrador.`
              : `Existencia disponible: ${producto.saldo}.`}</p>
          </div>}
        </>}
        <Field label={linea.informativa ? 'Texto de la línea' : 'Comentario de la línea'} htmlFor={textoId}
          required={linea.informativa} error={errores[textoId]} errorId={`${textoId}-error`}>
          <Textarea id={textoId} className={controlAreaClassName} rows={2} value={linea.comentario} required={linea.informativa}
            {...atributosError(textoId, errores[textoId], contadorId)}
            onChange={e => { cambiar({ comentario: e.target.value }); limpiarError(textoId, filaId) }} />
          <span id={contadorId} className={caracteres > 550 ? 'text-xs text-danger' : 'text-xs text-slate'}>
            {caracteres} de 550 caracteres
          </span>
        </Field>
        {linea.informativa && <p className="text-sm text-slate">
          Importe <strong className="tabular-nums text-ink">{usd(monto.base)}</strong>
        </p>}
      </div>
    </div>
  </div>
}
