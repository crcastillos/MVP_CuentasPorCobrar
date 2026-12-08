import { useCallback, useId, useState, type FormEvent } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import {
  catalogosProveedores, confirmarProveedorJson, crearProveedor, listarProveedores, previsualizarProveedorJson,
  type AltaProveedor, type PrevisualizacionProveedorJson,
} from '../../infrastructure/http/proveedores'
import { controlFinanciero, mensajeError, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { PageHeader } from '../ui/Layout'
import { Select2 } from '../ui/Select2'
import { ErrorState, LoadingState } from '../ui/States'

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
  const [pagina, setPagina] = useState(1)
  const [modo, setModo] = useState<'manual' | 'json' | null>(null)
  const [mensaje, setMensaje] = useState('')
  const leer = useCallback((signal: AbortSignal) => listarProveedores(busqueda, pagina, signal), [busqueda, pagina])
  const lista = useLecturaFinanciera(leer)

  return <div className="space-y-4">
    <PageHeader title="Proveedores" actions={<>
      <Button onClick={() => { setMensaje(''); setModo('manual') }}>Nuevo proveedor</Button>
      <Button variant="secondary" onClick={() => { setMensaje(''); setModo('json') }}>Desde JSON</Button>
    </>} />
    {mensaje && <p role="status" className="rounded-lg bg-teal-soft p-3 text-sm">{mensaje}</p>}
    <Field label="Buscar proveedor" htmlFor="buscar-proveedor">
      <input id="buscar-proveedor" type="search" className={controlFinanciero} maxLength={250}
        value={busqueda} onChange={e => { setBusqueda(e.target.value); setPagina(1) }} />
    </Field>
    {lista.error ? <ErrorState message={lista.error} onRetry={lista.recargar} />
      : !lista.data ? <LoadingState label="Cargando proveedores…" />
      : <>
        {lista.data.items.length ? <ul className="divide-y divide-line rounded-lg border border-line bg-white">
          {lista.data.items.map(p => <li key={p.id} className="px-4 py-3">
            <p className="break-words font-semibold">{p.nombre}</p>
            <p className="text-sm text-slate">{[p.tipoPersona === '1' ? 'Natural' : 'Jurídica',
              p.nit && 'NIT ' + p.nit, p.dui && 'DUI ' + p.dui, 'NRC ' + p.nrc].filter(Boolean).join(' · ')}</p>
          </li>)}
        </ul> : <p className="text-sm text-slate">{busqueda ? 'No se encontraron proveedores.' : 'Todavía no hay proveedores.'}</p>}
        {lista.data.total > lista.data.pageSize && <nav aria-label="Páginas de proveedores" className="flex items-center gap-3">
          <Button size="sm" variant="secondary" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
          <span className="text-sm">Página {pagina}</span>
          <Button size="sm" variant="secondary" disabled={pagina * lista.data.pageSize >= lista.data.total}
            onClick={() => setPagina(pagina + 1)}>Siguiente</Button>
        </nav>}
      </>}
    {modo && <FlujoProveedor modo={modo} cerrar={() => setModo(null)} guardado={(nombre, creado) => {
      setModo(null)
      setBusqueda(nombre)
      setPagina(1)
      setMensaje(creado ? 'Se registró el proveedor.' : 'Se reutilizó la ficha existente.')
      lista.recargar()
    }} />}
  </div>
}

type Acciones = { cerrar: () => void; guardado: (nombre: string, creado: boolean) => void }

function FlujoProveedor({ modo, cerrar, guardado }: Acciones & { modo: 'manual' | 'json' }) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [vista, setVista] = useState<PrevisualizacionProveedorJson | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  async function continuar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setError('')
    setOcupado(true)
    try {
      if (vista?.existente) {
        const resultado = await confirmarProveedorJson(vista.comprobante, confirmar)
        guardado(resultado.proveedor.nombre, resultado.creado)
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

  if (modo === 'manual' || vista?.ficha) return <ProveedorDialog vista={vista} cerrar={cerrar} guardado={guardado} />
  return <FormDialog open title="Proveedor desde JSON" onClose={cerrar} saving={ocupado}>
    <form className="space-y-4" onSubmit={e => void continuar(e)}>
      {vista?.existente ? <>
        <RevisionCompra vista={vista} confirmado={confirmar} cambiar={setConfirmar} />
        <p>Proveedor existente <strong>{vista.existente.nombre}</strong></p>
      </> : <Field label="Archivo JSON de compra" htmlFor="json-proveedor" required>
        <input id="json-proveedor" type="file" accept=".json,application/json" required disabled={ocupado}
          onChange={e => { setArchivo(e.target.files?.[0] ?? null); setError('') }} />
      </Field>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={ocupado || (vista ? vista.requiereConfirmarReceptor && !confirmar : !archivo)}>
          {vista ? 'Confirmar reutilización' : 'Previsualizar'}
        </Button>
        <Button variant="secondary" onClick={cerrar} disabled={ocupado}>Cancelar</Button>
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
      <input type="checkbox" checked={confirmado} onChange={e => cambiar(e.target.checked)} />
      Receptor no identificable. Confirmo que el archivo corresponde a la empresa indicada.
    </label> : <p>Receptor cotejado con la empresa.</p>}
    {vista.revisarTerritorio && <p>Selecciona la ubicación vigente del proveedor.</p>}
  </div>
}

function ProveedorDialog({ vista, cerrar, guardado }: Acciones & { vista: PrevisualizacionProveedorJson | null }) {
  const id = useId()
  const [ficha, setFicha] = useState(() => {
    const datos = vista?.ficha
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
    const props = { id: id + campo, className: `${controlFinanciero} w-full`, maxLength, required, minLength,
      value: ficha[campo], disabled: guardando, 'aria-invalid': campoError === campo || undefined,
      'aria-describedby': campoError === campo ? id + 'error' : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => cambiar(campo, e.target.value) }
    return <Field label={label} htmlFor={id + campo} required={required}
      hint={campo === 'nit' && natural ? 'Ingresa el NIT o el DUI.' : undefined}>
      {campo === 'complemento' ? <textarea {...props} rows={3} /> : <input {...props} type={tipo} />}
    </Field>
  }

  function selector(campo: keyof typeof etiquetas, opciones: { codigo: string; nombre: string }[], disabled = false) {
    const label = etiquetas[campo]
    const resultados = opciones.map(x => ({ id: x.codigo, text: `(${x.codigo}) ${x.nombre}` }))
    return <Field label={label} htmlFor={id + campo} required>
      <Select2 id={id + campo} etiqueta={label} placeholder="Selecciona una opción" requerido
        disabled={guardando || disabled} valor={resultados.find(x => x.id === ficha[campo]) ?? null}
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
      if (vista) {
        const resultado = await confirmarProveedorJson(vista.comprobante, confirmar, ficha)
        guardado(resultado.proveedor.nombre, resultado.creado)
      } else {
        const proveedor = await crearProveedor(ficha)
        guardado(proveedor.nombre, true)
      }
    } catch (causa) {
      setError(mensajeError(causa))
      if (causa instanceof ApiError) setCampoError(causa.campo)
    } finally {
      setGuardando(false)
    }
  }

  return <FormDialog open title={vista ? 'Nuevo proveedor desde JSON' : 'Nuevo proveedor'} size="lg" onClose={cerrar} saving={guardando}>
    {catalogos.error ? <ErrorState message={catalogos.error} onRetry={catalogos.recargar} />
      : !datos ? <LoadingState label="Cargando catálogos…" />
      : <form onSubmit={e => void guardar(e)} className="space-y-4">
        {vista && <RevisionCompra vista={vista} confirmado={confirmar} cambiar={setConfirmar} />}
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {selector('tipoPersona', datos.tipos)}
          {texto('nombre', natural ? 'Nombre completo' : juridica ? 'Razón social' : 'Nombre completo o razón social', 250)}
          {texto('nombreComercial', 'Nombre comercial', 150, false)}
          {texto('nit', 'NIT', 32, juridica)}
          {natural && texto('dui', 'DUI', 32, false)}
          {texto('nrc', 'NRC', 32)}
          {selector('actividad', datos.actividades)}
          {texto('telefono', 'Teléfono', 30, true, 'tel', 8)}
          {texto('correo', 'Correo', 100, true, 'email', 6)}
        </div>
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
        <div className="flex gap-2">
          <Button type="submit" disabled={guardando || (vista?.requiereConfirmarReceptor && !confirmar)}>Registrar proveedor</Button>
          <Button variant="secondary" onClick={cerrar} disabled={guardando}>Cancelar</Button>
        </div>
      </form>}
  </FormDialog>
}
