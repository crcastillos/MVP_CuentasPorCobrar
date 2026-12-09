import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { clasificacionesProductos, comprobarCodigoProducto, guardarProducto, listarProductos, type Producto, type TipoControl } from '../../infrastructure/http/productos'
import { controlFinanciero, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Card, CardHeader } from '../ui/Card'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { PageHeader } from '../ui/Layout'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'

const pendiente = 'Pendiente de configurar'
const controles: Record<TipoControl, string> = {
  NINGUNO: 'Por cantidad (Ninguno)', SERIE: 'Serie', LOTE: 'Lote', SERVICIO: 'Servicio', KIT: 'Kit',
}
const incompatibilidad = 'Elige un tipo de control compatible con la clasificación fiscal.'
const codigoDuplicado = 'Ya existe un producto con este código. Ingresa otro código.'

export function ProductosPanel() {
  const [buscar, setBuscar] = useState('')
  const leer = useCallback((signal: AbortSignal) => listarProductos(buscar, signal), [buscar])
  const lista = useLecturaFinanciera(leer)
  const [editor, setEditor] = useState<Producto | 'nuevo' | null>(null)
  const [mensaje, setMensaje] = useState('')
  return <section className="space-y-4">
    <PageHeader title="Productos" actions={<Button onClick={() => { setMensaje(''); setEditor('nuevo') }}>Nuevo producto</Button>} />
    <Field label="Buscar por código" htmlFor="buscar-codigo-producto">
      <input id="buscar-codigo-producto" type="search" className={controlFinanciero + ' w-full sm:w-72'}
        maxLength={100} value={buscar} onChange={e => setBuscar(e.target.value)} />
    </Field>
    <div role="status" aria-atomic="true">{mensaje}</div>
    {lista.error ? <ErrorState message="No pudimos cargar los productos." onRetry={lista.recargar} />
      : !lista.data ? <LoadingState label="Cargando productos…" />
      : lista.data.length === 0 ? <EmptyState title={buscar.trim() ? 'No se encontraron productos con ese código.' : 'Todavía no hay productos.'} />
      : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {lista.data.map(p => <Card key={p.id} className="min-w-0 [overflow-wrap:anywhere]">
          <CardHeader title={p.nombre} />
          <div className="space-y-3 p-4">
            <dl className="space-y-2 text-sm">
              <div><dt className="font-semibold">Código</dt><dd>{p.codigo}</dd></div>
              <div><dt className="font-semibold">Clasificación fiscal</dt>
                <dd>({p.tipoItemCodigo}) {p.tipoItemNombre}{!p.tipoItemActivo && ' · Inactiva'}</dd></div>
              <div><dt className="font-semibold">Tipo de control de inventario</dt>
                <dd>{p.tipoControlInventario ? controles[p.tipoControlInventario] : pendiente}</dd></div>
            </dl>
            <Button variant="secondary" size="sm" onClick={() => { setMensaje(''); setEditor(p) }}>Editar producto</Button>
          </div>
        </Card>)}
      </div>}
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
    if (incompatible) { setError(incompatibilidad); return }
    consultaCodigo.current?.abort()
    setError('')
    setErrorCodigo('')
    setAvisoCodigo('')
    setGuardando(true)
    try {
      await guardarProducto({
        codigo: producto ? undefined : codigoProducto.trim(),
        nombre, tipoItemCodigo: codigo, tipoControlInventario: controlEditado ? control : undefined,
      }, producto?.id)
      guardado()
    } catch (causa) {
      if (causa instanceof ApiError && causa.campo === 'codigo') setErrorCodigo(causa.message)
      else setError(causa instanceof ApiError && [400, 409].includes(causa.status) ? causa.message : 'No pudimos guardar el producto. Vuelve a intentarlo.')
      if (causa instanceof ApiError && causa.campo === 'tipoItemCodigo') clasificaciones.recargar()
    } finally { setGuardando(false) }
  }

  return <FormDialog open title={producto ? 'Editar producto' : 'Nuevo producto'} onClose={cerrar} saving={guardando}>
    <form className="space-y-4" onSubmit={e => void guardar(e)}>
      <Field label="Código del producto" htmlFor={id + 'codigo'} required={!producto}>
        <input id={id + 'codigo'} className={controlFinanciero + ' w-full'} required={!producto} readOnly={!!producto}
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
        <input id={id + 'nombre'} className={controlFinanciero + ' w-full'} required maxLength={250}
          disabled={guardando} value={nombre} onChange={e => setNombre(e.target.value)} />
      </Field>
      <Field label="Clasificación fiscal" htmlFor={id + 'clasificacion'} required>
        <select id={id + 'clasificacion'} className={controlFinanciero + ' w-full'}
          disabled={guardando || !opciones || Boolean(clasificaciones.error)}
          value={codigo} onChange={e => { setCodigo(e.target.value); setError('') }}>
          <option value="">Selecciona una clasificación</option>
          {conservar && <option value={producto.tipoItemCodigo}>({producto.tipoItemCodigo}) {producto.tipoItemNombre} · Inactiva</option>}
          {opciones?.map(x => <option key={x.codigo} value={x.codigo}>({x.codigo}) {x.nombre}</option>)}
        </select>
      </Field>
      {clasificaciones.error ? <ErrorState message="No pudimos cargar las clasificaciones." onRetry={clasificaciones.recargar} />
        : !opciones ? <LoadingState label="Cargando clasificaciones…" />
        : opciones.length === 0 && !conservar ? <p role="status">No hay clasificaciones disponibles.</p> : null}
      <Field label="Tipo de control de inventario" htmlFor={id + 'control'}>
        <select id={id + 'control'} className={controlFinanciero + ' w-full'} value={control ?? ''}
          disabled={guardando || !codigo} aria-invalid={incompatible || undefined} aria-describedby={incompatible ? id + 'error' : undefined}
          onChange={e => { setControl(e.target.value ? e.target.value as TipoControl : null); setControlEditado(true); setError('') }}>
          <option value="">{control ? 'Dejar pendiente' : pendiente}</option>
          {incompatible && <option value={control} disabled>{controles[control]}</option>}
          {permitidos.map(tipo => <option key={tipo} value={tipo}>{controles[tipo]}</option>)}
        </select>
      </Field>
      {control === 'KIT' && !incompatible && <p className="text-slate text-sm">Los componentes se seleccionarán al usar el kit.</p>}
      {(error || incompatible) && <p id={id + 'error'} role="alert" className="text-danger text-sm">{error || incompatibilidad}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={guardando || !opciones || Boolean(clasificaciones.error) || (opciones.length === 0 && !conservar)}>Guardar producto</Button>
        <Button variant="secondary" disabled={guardando} onClick={cerrar}>Cancelar</Button>
      </div>
    </form>
  </FormDialog>
}
