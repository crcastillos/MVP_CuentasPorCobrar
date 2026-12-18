import { useCallback, useId, useState, type FormEvent } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import {
  cambiarEstadoProveedor, catalogosProveedores, confirmarProveedorJson, consultarProveedor, crearProveedor,
  crearProveedorExtranjero, editarProveedor, listarProveedores, paisesProveedores, previsualizarProveedorJson,
  type AltaProveedor, type PrevisualizacionProveedorJson, type Proveedor, type ProveedorDetalle,
} from '../../infrastructure/http/proveedores'
import { Pagination } from '../documents/components/Pagination'
import { confirmarCambio, controlFinanciero, mensajeError, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { CircleCheck, CircleSlash } from 'lucide-react'
import { BarraAcciones } from '../ui/BarraAcciones'
import { InsigniaEstado } from '../ui/InsigniaEstado'
import { Field } from '../ui/Field'
import { FiltrosListadoFichas } from '../ui/FiltrosListadoFichas'
import { ListadoRegistros } from '../ui/ListadoRegistros'
import { FormDialog } from '../ui/FormDialog'
import { InfoNote, PageHeader } from '../ui/Layout'
import { EditIcon, PlusIcon, UploadIcon } from '../ui/Icons'
import { Combobox } from '../ui/Combobox'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { SelectInput } from '../ui/SelectInput'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { Input } from '@/presentation/shadcn/ui/input'
import { CheckboxInput } from '../ui/CheckboxInput'

const inicial: AltaProveedor = {
  tipoPersona: '', nombre: '', nombreComercial: '', nit: '', dui: '', nrc: '', actividad: '',
  departamento: '', municipio: '', distrito: '', complemento: '', telefono: '', correo: '',
}
const etiquetas = {
  tipoPersona: 'Tipo de persona', actividad: 'Actividad económica',
  departamento: 'Departamento', municipio: 'Municipio', distrito: 'Distrito',
}
const buscarNormalizado = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')

export function ProveedoresPanel() {
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('')
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(20)
  const [modo, setModo] = useState<'manual' | 'json' | null>(null)
  const [abierto, setAbierto] = useState<number | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const leer = useCallback((signal: AbortSignal) => listarProveedores(busqueda, filtro, pagina, tamano, signal),
    [busqueda, filtro, pagina, tamano])
  const lista = useLecturaFinanciera(leer)
  const datos = lista.data

  async function estado(proveedor: Proveedor) {
    const accion = proveedor.activo ? 'Desactivar' : 'Reactivar'
    setOcupado(true)
    try {
      if (!await confirmarCambio(`${accion} proveedor`, proveedor.nombre, accion)) return
      setError('')
      setMensaje('')
      const actualizado = await cambiarEstadoProveedor(proveedor)
      setPagina(datos?.page ?? 1)
      lista.recargar()
      setMensaje(actualizado.activo ? 'Se reactivó el proveedor.' : 'Se desactivó el proveedor.')
    } catch (causa) {
      setError(mensajeError(causa))
      lista.recargar()
    } finally {
      setOcupado(false)
    }
  }

  return <div className="space-y-4">
    <PageHeader title="Proveedores" description="Fichas de quienes te venden bienes y servicios." actions={<>
      <Button icon={PlusIcon} onClick={() => { setMensaje(''); setModo('manual') }}>Registrar proveedor</Button>
      <Button variant="secondary" icon={UploadIcon} onClick={() => { setMensaje(''); setModo('json') }}>Cargar proveedor desde JSON</Button>
    </>} />
    {mensaje && <InfoNote tone="success" role="status">{mensaje}</InfoNote>}
    <FiltrosListadoFichas id="proveedores" etiqueta="Buscar proveedor" placeholder="Nombre, identificación o NRC" maxLength={250}
        buscar={busqueda} estado={filtro} alBuscar={valor => { setBusqueda(valor); setPagina(1) }}
        alFiltrar={valor => { setFiltro(valor); setPagina(1) }} />
    {error && <ErrorState message={error} />}
    {lista.error ? <ErrorState message={lista.error} onRetry={lista.recargar} />
      : !datos ? <LoadingState label="Cargando proveedores…" />
      : <>
        <ListadoRegistros etiqueta="Proveedores" total={datos.total} actualizando={lista.consultando}
          encabezados={['Identificación', 'Proveedor', 'Datos', 'Estado']}
          filas={datos.items.map(p => ({
            id: p.id, codigo: p.identificacionExtranjera ?? [p.nit && 'NIT ' + p.nit, p.dui && 'DUI ' + p.dui].filter(Boolean).join(' · '),
            titulo: p.nombre, datos: p.paisCodigo ? 'País: ' + p.paisCodigo
              : [p.nombreComercial, p.tipoPersona === '1' ? 'Natural' : 'Jurídica', 'NRC ' + p.nrc].filter(Boolean).join(' · '),
            estado: <EstadoProveedor activo={p.activo} />, abrir: () => setAbierto(p.id), acciones: <>
                <Button variant="secondary" size="sm" onClick={() => setAbierto(p.id)}>Abrir ficha</Button>
                <Button variant="ghost" size="sm" disabled={ocupado} onClick={() => void estado(p)}>
                  {p.activo ? 'Desactivar' : 'Reactivar'}
                </Button>
            </>,
          }))} vacio={<EmptyState title={busqueda || filtro ? 'No se encontraron proveedores.' : 'Todavía no hay proveedores.'}
          description={busqueda || filtro ? 'Ajusta la búsqueda o el filtro de estado.' : undefined} />} />
        {datos.total > 0 && <nav aria-label="Páginas de proveedores">
          <Pagination page={datos.page} pageSize={datos.pageSize} total={datos.total} onPageChange={setPagina}
            onPageSizeChange={valor => { setTamano(valor); setPagina(1) }} />
        </nav>}
      </>}
    {modo && <FlujoProveedor modo={modo} cerrar={() => setModo(null)} guardado={(nombre, creado) => {
      setModo(null)
      setBusqueda(nombre)
      setFiltro('')
      setPagina(1)
      setMensaje(creado ? 'Se registró el proveedor.' : 'Se reutilizó la ficha existente.')
      lista.recargar()
    }} />}
    {abierto !== null && <FichaAbierta id={abierto} cerrar={() => setAbierto(null)} guardado={() => {
      setAbierto(null)
      lista.recargar()
      setMensaje('Se guardaron los cambios en el proveedor.')
    }} />}
  </div>
}

function EstadoProveedor({ activo }: { activo: boolean }) {
  return <InsigniaEstado tono={activo ? 'correcto' : 'neutro'} icono={activo ? CircleCheck : CircleSlash}>{activo ? 'Activo' : 'Inactivo'}</InsigniaEstado>
}

function FichaAbierta({ id, cerrar, guardado }: { id: number; cerrar: () => void; guardado: () => void }) {
  const leer = useCallback((signal: AbortSignal) => consultarProveedor(id, signal), [id])
  const consulta = useLecturaFinanciera(leer)
  const [editar, setEditar] = useState(false)
  const detalle = consulta.data
  if (editar && detalle?.proveedor.paisCodigo) return <ProveedorExtranjero edicion={detalle}
    cerrar={() => setEditar(false)} guardado={guardado} />
  if (editar && detalle) return <ProveedorDialog vista={null} edicion={detalle} cerrar={() => setEditar(false)} guardado={guardado} />
  const p = detalle?.proveedor
  const f = detalle?.ficha
  return <FormDialog open title="Ficha del proveedor" size="lg" onClose={cerrar}>
    {consulta.error ? <ErrorState message={consulta.error} onRetry={consulta.recargar} />
      : detalle && p && f ? <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 font-semibold [overflow-wrap:anywhere]">{p.nombre}</h3>
          <EstadoProveedor activo={p.activo} />
        </div>
        <dl className="grid gap-3 text-sm [overflow-wrap:anywhere] sm:grid-cols-2">
          {(p.paisCodigo ? [['País', p.paisCodigo], ['Identificación extranjera', p.identificacionExtranjera]] : [
            ['Tipo de persona', p.tipoPersona === '1' ? 'Natural' : 'Jurídica'],
            ['Nombre comercial', p.nombreComercial], ['NIT', p.nit], ...(p.tipoPersona === '1' ? [['DUI', p.dui]] : []),
            ['NRC', p.nrc], ['Actividad económica', `(${f.actividad}) ${detalle.actividadNombre}`],
            ['Teléfono', f.telefono], ['Correo', f.correo],
            ['Departamento', `(${f.departamento}) ${detalle.departamentoNombre}`],
            ['Municipio', `(${f.municipio}) ${detalle.municipioNombre}`],
            ['Distrito', `(${f.distrito}) ${detalle.distritoNombre}`], ['Complemento de la dirección', f.complemento],
          ]).map(([label, valor]) => <div key={label}><dt className="font-medium">{label}</dt>
            <dd className="whitespace-pre-line text-slate">{valor || '—'}</dd></div>)}
        </dl>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={cerrar}>Cerrar</Button>
          <Button icon={EditIcon} onClick={() => setEditar(true)}>Editar proveedor</Button>
        </div>
      </div> : <LoadingState label="Cargando ficha…" />}
  </FormDialog>
}

type Acciones = { cerrar: () => void; guardado: (nombre: string, creado: boolean, proveedor: Proveedor) => void }

export function FlujoProveedor({ modo, cerrar, guardado, archivoInicial }: Acciones & {
  modo: 'manual' | 'json'; archivoInicial?: File
}) {
  const [archivo, setArchivo] = useState<File | null>(archivoInicial ?? null)
  const [vista, setVista] = useState<PrevisualizacionProveedorJson | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [extranjero, setExtranjero] = useState(false)

  async function continuar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setError('')
    setOcupado(true)
    try {
      if (vista?.existente) {
        const resultado = await confirmarProveedorJson(vista.comprobante, confirmar)
        guardado(resultado.proveedor.nombre, resultado.creado, resultado.proveedor)
      } else if (archivo) {
        if (archivo.size > 6 * 1024 * 1024) throw new Error('El archivo supera los 6 MB.')
        setVista(await previsualizarProveedorJson(archivo))
        setArchivo(null)
      }
    } catch (causa) {
      setError(mensajeError(causa))
    } finally {
      setOcupado(false)
    }
  }

  if (extranjero) return <ProveedorExtranjero cerrar={cerrar} guardado={guardado} volver={() => setExtranjero(false)} />
  if (modo === 'manual' || vista?.ficha) return <ProveedorDialog vista={vista} cerrar={cerrar} guardado={guardado}
    abrirExtranjero={modo === 'manual' ? () => setExtranjero(true) : undefined} />
  return <FormDialog open title="Proveedor desde JSON" onClose={cerrar} saving={ocupado}>
    <form className="space-y-4" onSubmit={e => void continuar(e)}>
      {vista?.existente ? <>
        <RevisionCompra vista={vista} confirmado={confirmar} cambiar={setConfirmar} />
        <p>Proveedor existente <strong>{vista.existente.nombre}</strong></p>
        {!vista.existente.activo && <p className="text-sm text-slate">La ficha está inactiva y conservará su estado.</p>}
      </> : archivoInicial ? <p className="text-sm">Archivo de la compra seleccionado.</p>
      : <Field label="Archivo JSON de compra" htmlFor="json-proveedor" required>
        <Input id="json-proveedor" type="file" accept=".json,application/json" required disabled={ocupado}
          onChange={e => { setArchivo(e.target.files?.[0] ?? null); setError('') }} />
      </Field>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={cerrar} disabled={ocupado}>Cancelar</Button>
        <Button type="submit" disabled={ocupado || (vista ? vista.requiereConfirmarReceptor && !confirmar : !archivo)}>
          {vista ? 'Reutilizar datos del proveedor' : 'Revisar JSON'}
        </Button>
      </div>
    </form>
  </FormDialog>
}

function RevisionCompra({ vista, confirmado, cambiar }: {
  vista: PrevisualizacionProveedorJson; confirmado: boolean; cambiar: (valor: boolean) => void
}) {
  return <div className="space-y-2 rounded-lg bg-mist p-3 text-sm">
    <p><strong>DTE-{vista.tipo} v{vista.version}</strong> · Estructura válida. Aceptación fiscal sin verificar.</p>
    <p>Empresa de la sesión <strong>{vista.empresa}</strong></p>
    <p>Identificador leído del emisor <strong>{vista.identificadorEmisor}</strong></p>
    {vista.requiereConfirmarReceptor ? <label className="flex items-start gap-2">
      <CheckboxInput checked={confirmado} onChange={e => cambiar(e.target.checked)} />
      Receptor no identificable. Confirmo que el archivo corresponde a la empresa indicada.
    </label> : <p>Receptor cotejado con la empresa.</p>}
    {vista.revisarTerritorio && <p>Selecciona la ubicación vigente del proveedor.</p>}
  </div>
}

function ProveedorDialog({ vista, edicion, cerrar, guardado, abrirExtranjero }: Acciones & {
  vista: PrevisualizacionProveedorJson | null
  edicion?: ProveedorDetalle
  abrirExtranjero?: () => void
}) {
  const id = useId()
  const [ficha, setFicha] = useState(() => {
    const datos = edicion ? { ...edicion.proveedor, ...edicion.ficha } : vista?.ficha
    if (!datos) return inicial
    const precargada = { ...inicial }
    for (const campo of Object.keys(precargada) as (keyof AltaProveedor)[]) precargada[campo] = datos[campo] ?? ''
    return precargada
  })
  const [confirmar, setConfirmar] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [campoError, setCampoError] = useState<string>()
  const catalogos = useLecturaFinanciera(catalogosProveedores)
  const datos = catalogos.data
  const natural = ficha.tipoPersona === '1'
  const juridica = ficha.tipoPersona === '2'
  const municipios = datos?.municipios.filter(x => x.departamento === ficha.departamento) ?? []
  const municipio = municipios.find(x => x.codigo === ficha.municipio)
  const distritos = datos?.distritos.filter(x => x.departamento === ficha.departamento && municipio?.distritos.includes(x.codigo)) ?? []
  const etiquetasGuardadas = edicion && {
    actividad: edicion.actividadNombre, departamento: edicion.departamentoNombre,
    municipio: edicion.municipioNombre, distrito: edicion.distritoNombre,
  }

  function cambiar(campo: keyof AltaProveedor, valor: string) {
    setError('')
    setCampoError(undefined)
    setFicha(anterior => ({
      ...anterior, [campo]: valor,
      ...(campo === 'departamento' ? { municipio: '', distrito: '' } : {}),
      ...(campo === 'municipio' ? { distrito: '' } : {}),
      ...(campo === 'tipoPersona' && valor !== '1' ? { dui: '' } : {}),
    }))
  }

  function texto(campo: keyof AltaProveedor, label: string, maxLength: number, required = true, tipo = 'text', minLength?: number) {
    const soloLectura = !!edicion && (campo === 'nit' || campo === 'dui' || campo === 'nrc')
    const props = { id: id + campo, className: `${controlFinanciero} w-full`, maxLength, required: required && !soloLectura, minLength,
      readOnly: soloLectura,
      value: ficha[campo], disabled: guardando, 'aria-invalid': campoError === campo || undefined,
      'aria-describedby': campoError === campo ? id + 'error' : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => cambiar(campo, e.target.value) }
    return <Field label={label} htmlFor={id + campo} required={required && !soloLectura}
      hint={campo === 'nit' && natural && !edicion ? 'Ingresa el NIT o el DUI.' : undefined}>
      {campo === 'complemento' ? <Textarea {...props} rows={3} /> : <Input {...props} type={tipo} />}
    </Field>
  }

  function selector(campo: keyof typeof etiquetas, opciones: { codigo: string; nombre: string }[], disabled = false) {
    const label = etiquetas[campo]
    const resultados = opciones.map(x => ({ id: x.codigo, text: `(${x.codigo}) ${x.nombre}` }))
    const guardado = campo !== 'tipoPersona' && edicion?.ficha[campo] === ficha[campo] && etiquetasGuardadas?.[campo]
    const seleccionado = resultados.find(x => x.id === ficha[campo])
      ?? (guardado ? { id: ficha[campo], text: `(${ficha[campo]}) ${guardado}` } : null)
    return <Field label={label} htmlFor={id + campo} required>
      <Combobox id={id + campo} etiqueta={label} placeholder="Selecciona una opción" requerido
        disabled={guardando || disabled} valor={seleccionado}
        errorId={campoError === campo ? id + 'error' : undefined}
        alCambiar={opcion => cambiar(campo, opcion?.id ?? '')} buscar={async termino => ({
          results: resultados.filter(x => buscarNormalizado(x.text).includes(buscarNormalizado(termino.trim()))),
        })} />
    </Field>
  }

  function mostrarError(mensaje: string, campo?: string) {
    setError(mensaje)
    setCampoError(campo)
    if (campo) {
      const input = document.getElementById(id + campo)
      const combo = input?.nextElementSibling?.querySelector<HTMLElement>('[role="combobox"]')
      const control = combo ?? input
      control?.focus()
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (guardando || !datos || catalogos.error) return
    for (const campo of Object.keys(etiquetas) as (keyof typeof etiquetas)[]) {
      if (!ficha[campo]) {
        mostrarError(`Selecciona una opción en ${etiquetas[campo].toLocaleLowerCase('es')}.`, campo)
        return
      }
    }
    if (!ficha.nit.trim() && !ficha.dui.trim()) {
      mostrarError(juridica ? 'Ingresa el NIT de la entidad.' : 'Ingresa el NIT o el DUI.', 'nit')
      return
    }
    const documentos = [
      { campo: 'nit', formato: /^(?:[0-9]{9}|[0-9]{14})$/, mensaje: 'El NIT debe tener 9 o 14 dígitos.' },
      { campo: 'dui', formato: /^[0-9]{9}$/, mensaje: 'El DUI debe tener 9 dígitos.' },
      { campo: 'nrc', formato: /^[0-9]{2,8}$/, mensaje: 'El NRC debe tener de 2 a 8 dígitos.' },
    ] as const
    for (const { campo, formato, mensaje } of documentos) {
      const valor = ficha[campo]
      if ((valor.trim() || campo === 'nrc') && (!/^[0-9 -]+$/.test(valor) || !formato.test(valor.replace(/[ -]/g, '')))) {
        mostrarError(mensaje, campo)
        return
      }
    }
    setGuardando(true)
    setError('')
    setCampoError(undefined)
    try {
      if (edicion) {
        const { nombre, nombreComercial, actividad, departamento, municipio, distrito, complemento, telefono, correo } = ficha
        const proveedor = await editarProveedor(edicion.proveedor, {
          nombre, nombreComercial, actividad, departamento, municipio, distrito, complemento, telefono, correo,
        })
        guardado(proveedor.nombre, false, proveedor)
      } else if (vista) {
        const resultado = await confirmarProveedorJson(vista.comprobante, confirmar, ficha)
        guardado(resultado.proveedor.nombre, resultado.creado, resultado.proveedor)
      } else {
        const proveedor = await crearProveedor(ficha)
        guardado(proveedor.nombre, true, proveedor)
      }
    } catch (causa) {
      setError(mensajeError(causa))
      if (causa instanceof ApiError) setCampoError(causa.campo)
    } finally {
      setGuardando(false)
    }
  }

  return <FormDialog open title={edicion ? 'Editar proveedor' : vista ? 'Nuevo proveedor desde JSON' : 'Nuevo proveedor'}
    size="lg" onClose={cerrar} saving={guardando}>
    {abrirExtranjero && <Button className="mb-4" variant="secondary" onClick={abrirExtranjero} disabled={guardando}>
      Registrar proveedor extranjero
    </Button>}
    {catalogos.error ? <ErrorState message={catalogos.error} onRetry={catalogos.recargar} />
      : !datos ? <LoadingState label="Cargando catálogos…" />
      : <form onSubmit={e => void guardar(e)} className="space-y-4">
        {vista && <RevisionCompra vista={vista} confirmado={confirmar} cambiar={setConfirmar} />}
        <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2">
          <legend className="mb-2 font-semibold">Datos del proveedor</legend>
          {edicion ? <Field label="Tipo de persona" htmlFor={id + 'tipoPersona'}>
            <Input id={id + 'tipoPersona'} className={`${controlFinanciero} w-full`} value={natural ? 'Natural' : 'Jurídica'} readOnly />
          </Field> : selector('tipoPersona', datos.tipos)}
          {texto('nombre', natural ? 'Nombre completo' : juridica ? 'Razón social' : 'Nombre completo o razón social', 250)}
          {texto('nombreComercial', 'Nombre comercial', 150, false)}
          {texto('nit', 'NIT', 32, juridica)}
          {natural && texto('dui', 'DUI', 32, false)}
          {texto('nrc', 'NRC', 32)}
          {selector('actividad', datos.actividades)}
          {texto('telefono', 'Teléfono', 30, true, 'tel', 8)}
          {texto('correo', 'Correo', 100, true, 'email', 6)}
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="py-2 font-semibold">Dirección fiscal</legend>
          <div className="grid min-w-0 gap-3 sm:grid-cols-3">
            {selector('departamento', datos.departamentos)}
            {selector('municipio', municipios, !ficha.departamento)}
            {selector('distrito', distritos, !ficha.municipio)}
          </div>
          {texto('complemento', 'Complemento de la dirección', 200)}
        </fieldset>
        {error && <p id={id + 'error'} role="alert" className="text-sm text-danger">{error}</p>}
        <BarraAcciones fija className="justify-end">
          <Button variant="secondary" onClick={cerrar} disabled={guardando}>Cancelar</Button>
          <Button type="submit" disabled={guardando || (vista?.requiereConfirmarReceptor && !confirmar)}>
            {edicion ? 'Guardar cambios' : 'Registrar proveedor'}
          </Button>
        </BarraAcciones>
      </form>}
  </FormDialog>
}

function ProveedorExtranjero({ cerrar, guardado, volver, edicion }: Acciones & { volver?: () => void; edicion?: ProveedorDetalle }) {
  const catalogo = useLecturaFinanciera(edicion ? null : paisesProveedores)
  const [paisCodigo, setPais] = useState(edicion?.proveedor.paisCodigo ?? '')
  const [nombreLegal, setNombre] = useState(edicion?.proveedor.nombre ?? '')
  const [identificacionExtranjera, setIdentificacion] = useState(edicion?.proveedor.identificacionExtranjera ?? '')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [campo, setCampo] = useState<string>()

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setError('')
    setCampo(undefined)
    setOcupado(true)
    try {
      const nombre = nombreLegal.trim()
      const ficha = edicion ? await editarProveedor(edicion.proveedor, { nombre })
        : await crearProveedorExtranjero({ paisCodigo, nombreLegal: nombre, identificacionExtranjera: identificacionExtranjera.trim() || undefined })
      guardado(ficha.nombre, !edicion, ficha)
    } catch (causa) {
      setError(causa instanceof ApiError && causa.status === 403 ? 'Tu cuenta no puede registrar proveedores en esta empresa.' : mensajeError(causa))
      if (causa instanceof ApiError && causa.codigo === 'PROVEEDOR_IDENTIFICACION_DUPLICADA') {
        setCampo('identificacion')
        requestAnimationFrame(() => document.getElementById('extranjero-identificacion')?.focus())
      }
    } finally { setOcupado(false) }
  }

  return <FormDialog open title={edicion ? 'Editar proveedor extranjero' : 'Nuevo proveedor extranjero'} onClose={cerrar} saving={ocupado}>
    {catalogo.error ? <ErrorState message={catalogo.error} onRetry={catalogo.recargar} /> : !edicion && !catalogo.data
      ? <LoadingState label="Cargando países…" /> : <form className="space-y-4" onSubmit={e => void guardar(e)}>
        <fieldset disabled={ocupado} className="space-y-3">
          <Field label="País" htmlFor="extranjero-pais" required>
            {edicion ? <Input id="extranjero-pais" className={controlFinanciero + ' w-full'} readOnly value={paisCodigo} />
              : <SelectInput id="extranjero-pais" className={controlFinanciero + ' w-full'} required value={paisCodigo}
              onChange={e => { setPais(e.target.value); setError(''); setCampo(undefined) }}>
              <option value="">Selecciona un país</option>
              {catalogo.data?.map(p => <option key={p.codigo} value={p.codigo}>{p.nombre}</option>)}
            </SelectInput>}
          </Field>
          <Field label="Nombre legal" htmlFor="extranjero-nombre" required>
            <Input id="extranjero-nombre" className={controlFinanciero + ' w-full'} required maxLength={250}
              value={nombreLegal} onChange={e => setNombre(e.target.value)} />
          </Field>
          <Field label="Identificación extranjera (opcional)" htmlFor="extranjero-identificacion"
            error={campo === 'identificacion' ? error : undefined} errorId="extranjero-identificacion-error">
            <Input id="extranjero-identificacion" className={controlFinanciero + ' w-full'} maxLength={100}
              readOnly={Boolean(edicion)}
              aria-invalid={campo === 'identificacion'} aria-describedby={campo === 'identificacion' ? 'extranjero-identificacion-error' : undefined}
              value={identificacionExtranjera} onChange={e => { setIdentificacion(e.target.value); setError(''); setCampo(undefined) }} />
          </Field>
        </fieldset>
        {error && !campo && <ErrorState message={error} />}
        <div className="flex flex-wrap justify-end gap-2">
          {volver && <Button variant="secondary" onClick={volver} disabled={ocupado}>Proveedor local</Button>}
          <Button variant="secondary" onClick={cerrar} disabled={ocupado}>Cancelar</Button>
          <Button type="submit" disabled={ocupado}>{edicion ? 'Guardar cambios' : 'Registrar proveedor'}</Button>
        </div>
      </form>}
  </FormDialog>
}
