import { useId, useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import {
  buscarOpcionPresupuesto, detallePresupuesto, guardarPresupuesto, listarPresupuestos, productoPresupuesto,
  type DetallePresupuesto, type ProductoPresupuesto, type TipoPresupuesto,
} from '../../infrastructure/http/presupuestos'
import { controlFinanciero, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Field } from '../ui/Field'
import { PageHeader } from '../ui/Layout'
import { BarraListado, ListadoRegistros } from '../ui/ListadoRegistros'
import { campoListado } from '../ui/listadoOpciones'
import { Pagination } from '../documents/components/Pagination'
import { Badge } from '../ui/Card'
import { Select2, type OpcionSelect2 } from '../ui/Select2'
import { EditorComentarios } from './EditorComentarios'
import { RevisionPresupuesto } from './RevisionPresupuesto'
import { estadosPresupuesto } from './estadosPresupuesto'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { ResumenPresupuesto } from './ResumenPresupuesto'

const campo = controlFinanciero + ' w-full min-w-0'
const tipos = { '01': 'Factura (DTE-01)', '03': 'Crédito fiscal (DTE-03)' }
const fecha = (valor: string) => valor.slice(0, 10).split('-').reverse().join('/')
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

export function PresupuestosPanel({ soloRevision = false }: { soloRevision?: boolean }) {
  const [editor, setEditor] = useState<number | 'nuevo'>()
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(10)
  const [buscar, setBuscar] = useState('')
  const [estado, setEstado] = useState('')
  const filtroId = useId()
  const leer = useCallback((signal: AbortSignal) => listarPresupuestos(pagina, tamano, buscar, estado, signal), [pagina, tamano, buscar, estado])
  const listado = useLecturaFinanciera(editor === undefined ? leer : null)
  if (editor !== undefined) return <AbrirEditor key={editor} seleccion={editor} volver={() => setEditor(undefined)} />
  const filtrado = Boolean(buscar.trim() || estado)
  const vacio = listado.data?.total === 0 && !filtrado
  return <section className="space-y-4">
    <PageHeader title="Presupuestos" actions={!soloRevision && !vacio && <Button onClick={() => setEditor('nuevo')}>Crear presupuesto</Button>} />
    <BarraListado buscar={buscar} placeholder="Referencia o cliente" alBuscar={v => { setBuscar(v); setPagina(1) }}
      activo={Boolean(estado)} limpiar={() => { setBuscar(''); setEstado(''); setPagina(1) }}
      filtros={<Field label="Estado" htmlFor={filtroId}><select id={filtroId} value={estado} className={campoListado + ' sm:max-w-xs'}
        onChange={e => { setEstado(e.target.value); setPagina(1) }}>
        <option value="">Todos</option>
        {Object.entries(estadosPresupuesto).filter(([k]) => !soloRevision || k !== 'borrador').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select></Field>} />
    {listado.error ? <ErrorState message="No pudimos cargar los presupuestos. Inténtalo de nuevo." onRetry={listado.recargar} />
      : !listado.data ? <LoadingState label="Cargando presupuestos…" />
      : <>
        <ListadoRegistros etiqueta="Presupuestos" encabezados={['Referencia', 'Cliente', 'Documento y monto', 'Estado']} total={listado.data.total}
          actualizando={listado.consultando}
          vacio={<Card>{filtrado
            ? <EmptyState title="Sin resultados" description="Prueba otra búsqueda o limpia los filtros." />
            : <EmptyState title="Aún no hay presupuestos." description={soloRevision ? 'Los presupuestos disponibles para revisión aparecerán aquí.' : 'Crea uno para comenzar.'}
              action={!soloRevision && <Button onClick={() => setEditor('nuevo')}>Crear presupuesto</Button>} />}</Card>}
          filas={listado.data.items.map(p => ({
            id: p.id, codigo: `P-${p.referencia}`, titulo: p.cliente,
            estado: <div className="flex flex-wrap items-center gap-1"><Badge tone="sky">{estadosPresupuesto[p.estado]}</Badge>
              <span>Versión {p.numeroVersion}</span>{p.vencido && <span>Vencido</span>}</div>,
            datos: <><p>{p.tipo && tipos[p.tipo]} <strong className="tabular-nums">· USD {p.total}</strong></p>
              <p className="text-xs text-slate">Actualizado {fecha(p.actualizadoEn)}{p.validoHasta && ` · Válido hasta ${fecha(p.validoHasta)}`}</p></>,
            acciones: <Button size="sm" variant="secondary" onClick={() => setEditor(p.id)}>Ver presupuesto</Button>,
          }))} />
        {listado.data.total > 0 && <Pagination page={listado.data.pagina} pageSize={listado.data.tamano} total={listado.data.total}
          onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />}
      </>}
  </section>
}

function AbrirEditor({ seleccion, volver }: { seleccion: number | 'nuevo'; volver: () => void }) {
  const [id, setId] = useState(seleccion === 'nuevo' ? undefined : seleccion)
  const [editar, setEditar] = useState(seleccion === 'nuevo')
  const [aviso, setAviso] = useState('')
  const leer = useCallback((signal: AbortSignal) => detallePresupuesto(id!, signal), [id])
  const consulta = useLecturaFinanciera(id === undefined ? null : leer)
  return <>
    <p role="status" aria-atomic="true" className={aviso ? 'mb-3 text-sm' : 'sr-only'}>{aviso}</p>
    {consulta.error && !consulta.consultando && (editar || consulta.data?.id !== id)
      ? <ErrorState message="No pudimos abrir el borrador." onRetry={consulta.recargar} />
      : consulta.data && !editar
        ? <RevisionPresupuesto datos={consulta.data} volver={volver} editar={() => setEditar(true)}
          cargando={consulta.data.id !== id} anunciar={setAviso}
          actualizarHistorial={consulta.recargar} actualizandoHistorial={consulta.consultando}
          errorHistorial={Boolean(consulta.error)}
          abrir={(nuevo, editando = false) => { setEditar(editando); setId(nuevo); consulta.recargar() }} />
        : id !== undefined && consulta.data?.id !== id ? <LoadingState label="Cargando presupuesto…" />
        : <Editor key={consulta.data?.revision ?? 'nuevo'} datos={consulta.data} volver={consulta.data ? () => setEditar(false) : volver}
          guardado={nuevo => { setEditar(false); setId(nuevo); consulta.recargar() }} />}
  </>
}

function Editor({ datos, volver, guardado }: {
  datos?: DetallePresupuesto; volver: () => void; guardado: (id: number) => void
}) {
  const [clave] = useState(() => datos?.claveCreacion ?? crypto.randomUUID())
  const [tipo, setTipo] = useState<TipoPresupuesto>(datos?.tipo ?? '')
  const [cliente, setCliente] = useState<OpcionSelect2 | null>(datos ? { id: String(datos.cliente.id), text: datos.cliente.nombre } : null)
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
    if (!tipo) campos['presupuesto-tipo'] = 'Selecciona Factura o Crédito fiscal.'
    if (!cliente) campos['presupuesto-cliente'] = 'Selecciona un cliente.'
    if ((formulario.current?.elements.namedItem('presupuesto-vigencia') as HTMLInputElement | null)?.validity.badInput)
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

  return <section className="space-y-4">
    <PageHeader title="Presupuesto" eyebrow={datos ? 'Borrador' : 'Nuevo'}
      description={datos ? `P-${datos.flujo.referencia} · Versión ${datos.flujo.numeroVersion}` : undefined}
      actions={<Button variant="secondary" onClick={volver}>{datos ? 'Volver al presupuesto' : 'Volver a Presupuestos'}</Button>} />
    <form ref={formulario} noValidate onSubmit={e => { e.preventDefault(); void guardar() }} className="space-y-4">
      <fieldset disabled={ocupado} className="min-w-0 space-y-4">
        <Card className="grid gap-3 p-4 sm:grid-cols-3">
          <h2 className="font-semibold sm:col-span-3">Datos del presupuesto</h2>
          <Field label="Tipo de documento" htmlFor="presupuesto-tipo" labelStyle="plain" required error={errores['presupuesto-tipo']} errorId="presupuesto-tipo-error">
            <select id="presupuesto-tipo" className={campo} value={tipo} required {...atributosError('presupuesto-tipo', errores['presupuesto-tipo'])}
              onChange={e => { setTipo(e.target.value as TipoPresupuesto); limpiarError('presupuesto-tipo') }}>
              <option value="">Selecciona el tipo</option>
              <option value="01">{tipos['01']}</option><option value="03">{tipos['03']}</option>
            </select>
          </Field>
          <Field label="Cliente" labelStyle="plain" required error={errores['presupuesto-cliente']} errorId="presupuesto-cliente-error">
            <Select2 id="presupuesto-cliente" etiqueta="Cliente" placeholder="Busca un cliente" valor={cliente}
              alCambiar={valor => { setCliente(valor); limpiarError('presupuesto-cliente') }} buscar={buscarClientes} disabled={ocupado} requerido
              errorId={idError('presupuesto-cliente', errores['presupuesto-cliente'])} />
          </Field>
          <Field label="Válido hasta" htmlFor="presupuesto-vigencia" labelStyle="plain" error={errores['presupuesto-vigencia']} errorId="presupuesto-vigencia-error">
            <input id="presupuesto-vigencia" type="date" className={campo} value={vigencia} {...atributosError('presupuesto-vigencia', errores['presupuesto-vigencia'])}
              onChange={e => { setVigencia(e.target.value); limpiarError('presupuesto-vigencia') }} />
          </Field>
        </Card>
        <section className="space-y-3" aria-labelledby="presupuesto-lineas">
          <h2 id="presupuesto-lineas" className="font-semibold">Líneas del presupuesto</h2>
          {lineas.map((linea, i) => <EditorLinea key={linea.clave} linea={linea} numero={i + 1} ocupado={ocupado} errores={errores}
            limpiarError={limpiarError} solicitado={linea.producto ? solicitado.get(linea.producto.id) ?? 0n : 0n}
            cambiar={datos => setLineas(ls => ls.map(l => l.clave === linea.clave ? { ...l, ...datos } : l))}
            quitar={() => {
              setLineas(ls => ls.filter(l => l.clave !== linea.clave))
              limpiarError(...['linea', 'producto', 'cantidad', 'precio', 'texto'].map(c => `${c}-${linea.clave}`))
            }} />)}
          <div className="flex flex-wrap gap-2">
            <Button id="agregar-producto" variant="secondary" aria-describedby={idError('agregar-producto', errores['agregar-producto'])}
              onClick={() => { setLineas(ls => [...ls, nuevaLinea()]); limpiarError('agregar-producto') }}
              disabled={lineas.length >= 200}>Agregar producto o servicio</Button>
            <Button variant="secondary" onClick={() => setLineas(ls => [...ls, nuevaLinea(true)])} disabled={lineas.length >= 200}>Agregar línea de comentario</Button>
          </div>
          {errores['agregar-producto'] && <p id="agregar-producto-error" role="alert" className="text-xs text-danger">{errores['agregar-producto']}</p>}
        </section>
        <EditorComentarios bloques={comentarios} cambiar={valor => { setComentarios(valor); limpiarError('presupuesto-comentarios') }}
          contador={generales} ocupado={ocupado} error={errores['presupuesto-comentarios']} />
        {tipo && <ResumenPresupuesto conIva={tipo === '01'}
          subtotal={usd(totales.base + (tipo === '01' ? totales.iva : 0n))} iva={usd(totales.iva)} total={usd(totales.base + totales.iva)} />}
      </fieldset>
      {mensaje && <p role="alert" className="text-sm text-danger">{mensaje}</p>}
      {conflicto && datos && <Button variant="secondary" onClick={() => {
        void detallePresupuesto(datos.id, AbortSignal.timeout(10000)).then(actual => {
          setEstadoActual(`Versión ${actual.flujo.numeroVersion} · ${estadosPresupuesto[actual.flujo.estado]}. Tu captura sigue en pantalla.`)
        }).catch(() => setEstadoActual('No pudimos consultar el estado actual. Inténtalo de nuevo.'))
      }}>Revisar estado actual</Button>}
      {estadoActual && <p role="status">{estadoActual}</p>}
      <p className="text-sm text-slate">Guarda el presupuesto antes de abrir la vista previa.</p>
      <Button type="submit" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar borrador'}</Button>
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
  const seleccionar = (opcion: OpcionSelect2 | null) => {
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
  return <Card className="space-y-3 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 id={filaId} tabIndex={-1} aria-describedby={idError(filaId, errores[filaId])}
        className="font-semibold">{linea.informativa ? 'Línea de comentario' : 'Línea'} {numero}</h3>
      <Button size="sm" variant="secondary" onClick={quitar}>Quitar línea {numero}</Button>
    </div>
    {errores[filaId] && <p id={`${filaId}-error`} role="alert" className="text-xs text-danger">{errores[filaId]}</p>}
    {!linea.informativa && <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Producto o servicio" labelStyle="plain" required error={errorProducto} errorId={`${productoId}-error`}>
          <Select2 id={productoId} etiqueta={`Producto o servicio de la línea ${numero}`} placeholder="Busca por código o nombre"
            valor={producto ? { id: String(producto.id), text: `${producto.codigo} · ${producto.nombre}` } : null}
            alCambiar={seleccionar} buscar={buscarProductos} disabled={ocupado} requerido errorId={idError(productoId, errorProducto)} />
        </Field>
        <Field label="Cantidad" htmlFor={cantidadId} labelStyle="plain" required error={errores[cantidadId]} errorId={`${cantidadId}-error`}>
          <input id={cantidadId} inputMode="decimal" className={campo} value={linea.cantidad} required {...atributosError(cantidadId, errores[cantidadId])}
            onChange={e => { cambiar({ cantidad: e.target.value.replace(',', '.') }); limpiarError(cantidadId, filaId) }} />
        </Field>
        <Field label="Precio unitario sin IVA" htmlFor={precioId} labelStyle="plain" required error={errores[precioId]} errorId={`${precioId}-error`}>
          <input id={precioId} inputMode="decimal" className={campo} value={linea.precio} required {...atributosError(precioId, errores[precioId])}
            onChange={e => { cambiar({ precio: e.target.value.replace(',', '.') }); limpiarError(precioId, filaId) }} />
        </Field>
      </div>
      {producto && producto.tipoItemCodigo !== '2' && <p role="status" className="text-sm">
        {producto.saldo === null ? 'Existencia no disponible para consulta.' : solicitado > (decimalEscalado(producto.saldo) ?? 0n)
          ? `Hay ${producto.saldo} unidades disponibles y solicitaste ${cantidadTexto(solicitado)}. Puedes guardar el borrador.`
          : `Existencia disponible: ${producto.saldo}.`}
      </p>}
    </>}
    <Field label={linea.informativa ? 'Texto de la línea' : 'Comentario de la línea'} htmlFor={textoId}
      labelStyle="plain" required={linea.informativa} error={errores[textoId]} errorId={`${textoId}-error`}>
      <textarea id={textoId} className={campo} rows={2} value={linea.comentario} required={linea.informativa}
        {...atributosError(textoId, errores[textoId], contadorId)}
        onChange={e => { cambiar({ comentario: e.target.value }); limpiarError(textoId, filaId) }} />
      <span id={contadorId} className={caracteres > 550 ? 'text-xs text-danger' : 'text-xs text-slate'}>
        {caracteres} de 550 caracteres
      </span>
    </Field>
    <p className="text-sm">{linea.informativa ? 'Importe' : 'Importe sin IVA'} <strong>{usd(monto.base)}</strong></p>
  </Card>
}
