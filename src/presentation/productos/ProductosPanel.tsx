import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { clasificacionesProductos, comprobarCodigoProducto, guardarProducto, listarProductos, unidadesProductos, type Producto, type TipoControl } from '../../infrastructure/http/productos'
import { Combobox, type OpcionCombobox } from '../ui/Combobox'
import { controlFinanciero, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { CircleAlert, Package } from 'lucide-react'
import { InsigniaEstado } from '../ui/InsigniaEstado'
import { ListadoLocal } from '../ui/ListadoRegistros'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { InfoNote, PageHeader } from '../ui/Layout'
import { EditIcon, PlusIcon } from '../ui/Icons'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { SelectInput } from '../ui/SelectInput'
import { Input } from '@/presentation/shadcn/ui/input'

const pendiente = 'Pendiente de configurar'
const controles: Record<TipoControl, string> = {
  NINGUNO: 'Por cantidad (Ninguno)', SERIE: 'Serie', LOTE: 'Lote', SERVICIO: 'Servicio', KIT: 'Kit',
}
const incompatibilidad = 'Elige un tipo de control compatible con la clasificación fiscal.'
const codigoDuplicado = 'Ya existe un producto con este código. Ingresa otro código.'

export function ProductosPanel() {
  const leer = useCallback((signal: AbortSignal) => listarProductos('', signal), [])
  const lista = useLecturaFinanciera(leer)
  const [editor, setEditor] = useState<Producto | 'nuevo' | null>(null)
  const [mensaje, setMensaje] = useState('')
  return <section className="space-y-4">
    <PageHeader title="Productos" description="Catálogo de bienes y servicios, con su control de inventario." actions={<Button icon={PlusIcon} onClick={() => { setMensaje(''); setEditor('nuevo') }}>Crear producto</Button>} />
    <div role="status" aria-atomic="true">{mensaje && <InfoNote tone="success">{mensaje}</InfoNote>}</div>
    {lista.error ? <ErrorState message="No pudimos cargar los productos." onRetry={lista.recargar} />
      : !lista.data ? <LoadingState label="Cargando productos…" />
      : <ListadoLocal etiqueta="Productos" placeholder="Código o nombre"
        encabezados={['Código', 'Producto', 'Clasificación fiscal', 'Control de inventario']}
        filtro={{ etiqueta: 'Clasificación fiscal', opciones: Array.from(new Map(lista.data.map(p => [p.tipoItemCodigo, p.tipoItemNombre])),
          ([valor, texto]) => ({ valor, texto })) }}
        vacio={<EmptyState title="Todavía no hay productos." />}
        filas={lista.data.map(p => ({
          id: p.id, codigo: p.codigo, titulo: p.nombre, texto: `${p.codigo} ${p.nombre} ${p.tipoItemNombre}`, filtro: p.tipoItemCodigo,
          datos: <span className="flex flex-wrap items-center gap-2">({p.tipoItemCodigo}) {p.tipoItemNombre}
            {!p.tipoItemActivo && <InsigniaEstado tono="atencion" icono={CircleAlert}>Inactiva</InsigniaEstado>}</span>,
          estado: <InsigniaEstado tono={p.tipoControlInventario ? 'neutro' : 'atencion'} icono={p.tipoControlInventario ? Package : CircleAlert}>
            {p.tipoControlInventario ? controles[p.tipoControlInventario] : pendiente}</InsigniaEstado>,
          abrir: () => { setMensaje(''); setEditor(p) },
          acciones: <Button variant="secondary" size="sm" icon={EditIcon} onClick={() => { setMensaje(''); setEditor(p) }}>Editar producto</Button>,
        }))} />}
    {editor && <ProductoDialog producto={editor === 'nuevo' ? undefined : editor} cerrar={() => setEditor(null)}
      guardado={() => { setEditor(null); setMensaje('Producto guardado.'); lista.recargar() }} />}
  </section>
}

function ProductoDialog({ producto, cerrar, guardado }: { producto?: Producto; cerrar: () => void; guardado: () => void }) {
  const id = useId()
  const [codigoProducto, setCodigoProducto] = useState(producto?.codigo ?? '')
  const [errorCodigo, setErrorCodigo] = useState('')
  const [avisoCodigo, setAvisoCodigo] = useState('')
  const consultaCodigo = useRef<AbortController | null>(null)
  useEffect(() => () => consultaCodigo.current?.abort(), [])
  const [nombre, setNombre] = useState(producto?.nombre ?? '')
  const [unidad, setUnidad] = useState<OpcionCombobox | null>(producto?.unidadCodigo ? { id: producto.unidadCodigo, text: `(${producto.unidadCodigo}) ${producto.unidadNombre ?? 'Unidad sin verificar'}${producto.unidadActiva ? '' : ' · Inactiva'}` } : null)
  const unidades = useLecturaFinanciera(unidadesProductos)
  const [codigo, setCodigo] = useState(producto?.tipoItemCodigo ?? '')
  const [control, setControl] = useState<TipoControl | null>(producto?.tipoControlInventario ?? null)
  const [controlEditado, setControlEditado] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const clasificaciones = useLecturaFinanciera(clasificacionesProductos)
  const opciones = clasificaciones.data
  const conservar = producto && opciones && !opciones.some(x => x.codigo === producto.tipoItemCodigo)
  const permitidos = (Object.keys(controles) as TipoControl[]).filter(tipo =>
    codigo === '2' ? tipo === 'SERVICIO' : codigo === '1' && tipo !== 'SERVICIO')
  const incompatible = control !== null && !permitidos.includes(control)

  async function comprobarCodigo() {
    consultaCodigo.current?.abort()
    const valor = codigoProducto.trim()
    if (producto || !valor) return
    const consulta = new AbortController()
    consultaCodigo.current = consulta
    setErrorCodigo('')
    setAvisoCodigo('')
    try {
      const { existe } = await comprobarCodigoProducto(valor, consulta.signal)
      if (!consulta.signal.aborted && existe) setErrorCodigo(codigoDuplicado)
    } catch {
      if (!consulta.signal.aborted) setAvisoCodigo('No pudimos verificar el código. Vuelve a intentarlo.')
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (guardando) return
    if (!codigo) { setError('Selecciona la clasificación fiscal del producto.'); return }
    if (!unidad && (!producto || producto.unidadEditable)) { setError('Selecciona la unidad de medida del producto.'); return }
    if (incompatible) { setError(incompatibilidad); return }
    consultaCodigo.current?.abort()
    setError('')
    setErrorCodigo('')
    setAvisoCodigo('')
    setGuardando(true)
    try {
      await guardarProducto({
        codigo: producto ? undefined : codigoProducto.trim(),
        nombre, tipoItemCodigo: codigo, unidadCodigo: unidad && (!producto || unidad.id !== producto.unidadCodigo) ? unidad.id : undefined, tipoControlInventario: controlEditado ? control : undefined,
      }, producto?.id)
      guardado()
    } catch (causa) {
      if (causa instanceof ApiError && causa.campo === 'codigo') setErrorCodigo(causa.message)
      else if (causa instanceof ApiError && causa.codigo === 'UNIDAD_PRODUCTO_FIJA') setError('La unidad está fija porque el producto ya se usó. Actualiza el producto antes de continuar.')
      else setError(causa instanceof ApiError && [400, 409].includes(causa.status) ? causa.message : 'No pudimos guardar el producto. Vuelve a intentarlo.')
      if (causa instanceof ApiError && causa.campo === 'tipoItemCodigo') clasificaciones.recargar()
    } finally { setGuardando(false) }
  }

  return <FormDialog open title={producto ? 'Editar producto' : 'Nuevo producto'} onClose={cerrar} saving={guardando}>
    <form className="space-y-4" onSubmit={e => void guardar(e)}>
      <Field label="Código del producto" htmlFor={id + 'codigo'} required={!producto}>
        <Input id={id + 'codigo'} className={controlFinanciero + ' w-full'} required={!producto} readOnly={!!producto}
          maxLength={100} disabled={guardando} value={codigoProducto}
          aria-invalid={!!errorCodigo || undefined} aria-describedby={errorCodigo || avisoCodigo ? id + 'estado-codigo' : undefined}
          onBlur={() => void comprobarCodigo()} onChange={e => {
            consultaCodigo.current?.abort()
            setCodigoProducto(e.target.value)
            setErrorCodigo('')
            setAvisoCodigo('')
          }} />
        {errorCodigo && <p id={id + 'estado-codigo'} role="alert" className="text-danger text-sm">{errorCodigo}</p>}
        {avisoCodigo && <p id={id + 'estado-codigo'} role="status" className="text-sm">{avisoCodigo}</p>}
      </Field>
      <Field label="Nombre" htmlFor={id + 'nombre'} required>
        <Input id={id + 'nombre'} className={controlFinanciero + ' w-full'} required maxLength={250}
          disabled={guardando} value={nombre} onChange={e => setNombre(e.target.value)} />
      </Field>
      <Field label="Unidad de medida" htmlFor={id + 'unidad'} required hint={producto && !producto.unidadEditable ? 'La unidad está fija porque el producto ya se usó.' : undefined}>
        <Combobox id={id + 'unidad'} etiqueta="Unidad de medida" placeholder="Selecciona una unidad" valor={unidad} disabled={guardando || !unidades.data || Boolean(producto && !producto.unidadEditable)}
          buscar={async texto => ({ results: (unidades.data ?? []).filter(x => `${x.codigo} ${x.nombre}`.toLowerCase().includes(texto.toLowerCase())).map(x => ({ id: x.codigo, text: `(${x.codigo}) ${x.nombre}` })) })} alCambiar={setUnidad} />
      </Field>
      {unidades.error && <ErrorState message="No pudimos cargar las unidades de medida." onRetry={unidades.recargar} />}
      <Field label="Clasificación fiscal" htmlFor={id + 'clasificacion'} required>
        <SelectInput id={id + 'clasificacion'} className={controlFinanciero + ' w-full'}
          disabled={guardando || !opciones || Boolean(clasificaciones.error)}
          value={codigo} onChange={e => { setCodigo(e.target.value); setError('') }}>
          <option value="">Selecciona una clasificación</option>
          {conservar && <option value={producto.tipoItemCodigo}>({producto.tipoItemCodigo}) {producto.tipoItemNombre} · Inactiva</option>}
          {opciones?.map(x => <option key={x.codigo} value={x.codigo}>({x.codigo}) {x.nombre}</option>)}
        </SelectInput>
      </Field>
      {clasificaciones.error ? <ErrorState message="No pudimos cargar las clasificaciones." onRetry={clasificaciones.recargar} />
        : !opciones ? <LoadingState label="Cargando clasificaciones…" />
        : opciones.length === 0 && !conservar ? <p role="status">No hay clasificaciones disponibles.</p> : null}
      <Field label="Tipo de control de inventario" htmlFor={id + 'control'}>
        <SelectInput id={id + 'control'} className={controlFinanciero + ' w-full'} value={control ?? ''}
          disabled={guardando || !codigo} aria-invalid={incompatible || undefined} aria-describedby={incompatible ? id + 'error' : undefined}
          onChange={e => { setControl(e.target.value ? e.target.value as TipoControl : null); setControlEditado(true); setError('') }}>
          <option value="">{control ? 'Dejar pendiente' : pendiente}</option>
          {incompatible && <option value={control} disabled>{controles[control]}</option>}
          {permitidos.map(tipo => <option key={tipo} value={tipo}>{controles[tipo]}</option>)}
        </SelectInput>
      </Field>
      {control === 'KIT' && !incompatible && <p className="text-slate text-sm">Los componentes se seleccionarán al usar el kit.</p>}
      {(error || incompatible) && <p id={id + 'error'} role="alert" className="text-danger text-sm">{error || incompatibilidad}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={guardando} onClick={cerrar}>Cancelar</Button>
        <Button type="submit" disabled={guardando || !opciones || Boolean(clasificaciones.error) || (opciones.length === 0 && !conservar)}>Guardar producto</Button>
      </div>
    </form>
  </FormDialog>
}
