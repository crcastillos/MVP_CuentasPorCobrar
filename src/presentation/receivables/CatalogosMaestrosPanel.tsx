import { useCallback, useState, type FormEvent } from 'react'
import {
  crearRegistroCatalogo, editarEncabezadoCatalogo, editarRegistroCatalogo, eliminarRegistroCatalogo,
  gestionCatalogoMaestro, listarCatalogosMaestros, type CatalogoMaestro, type RegistroCatalogo, type RegistroCatalogoGestion,
} from '../../infrastructure/http/catalogosMaestros'
import { ListadoLocal } from '../ui/ListadoRegistros'
import { filtroActivos } from '../ui/listadoOpciones'
import { Button } from '../ui/Button'
import { CircleCheck, CircleSlash } from 'lucide-react'
import { Card, CardHeader } from '../ui/Card'
import { InsigniaEstado } from '../ui/InsigniaEstado'
import { ErrorState, LoadingState } from '../ui/States'
import { Field } from '../ui/Field'
import { ChevronLeftIcon, EditIcon, PlusIcon, TrashIcon } from '../ui/Icons'
import { InfoNote } from '../ui/Layout'
import { ImportarCatalogoForm, SelectDepartamento } from './ImportarCatalogoForm'
import { confirmarCambio, controlFinanciero, mensajeError, notificarFinanzas, useLecturaFinanciera } from './finanzasUi'
import { SelectInput } from '../ui/SelectInput'
import { Input } from '@/presentation/shadcn/ui/input'

interface EstadoGuardado {
  ocupado: boolean
  setOcupado: (ocupado: boolean) => void
}

export function CatalogosMaestrosPanel({ ocupado, setOcupado }: EstadoGuardado) {
  const [catalogo, setCatalogo] = useState<CatalogoMaestro | null>(null)
  const [editando, setEditando] = useState<string | null>(null)
  const [cambios, setCambios] = useState<Record<string, CatalogoMaestro>>({})
  const consulta = useLecturaFinanciera(listarCatalogosMaestros)

  if (!consulta.data) return <EstadoLectura error={consulta.error} reintentar={consulta.recargar} />
  const catalogosOrdenados = [...consulta.data].sort((a, b) =>
    a.codigo.localeCompare(b.codigo, 'es', { numeric: true }),
  )

  if (catalogo) {
    return <CatalogoDetalle key={catalogo.codigo} catalogo={catalogo}
      ocupado={ocupado} setOcupado={setOcupado} volver={() => setCatalogo(null)} />
  }

  const elementos = catalogosOrdenados.map(original => cambios[original.codigo] ?? original)
  const encabezado = elementos.find(item => item.codigo === editando)
  return <div className="space-y-3">
    {encabezado && <Card>
      <CardHeader title={encabezado.titulo} description={encabezado.descripcion} />
      <EditarEncabezado key={encabezado.codigo} catalogo={encabezado} ocupado={ocupado} setOcupado={setOcupado}
        cancelar={() => setEditando(null)} guardado={actualizado => {
          setCambios(actuales => ({ ...actuales, [actualizado.codigo]: actualizado }))
          setEditando(null)
        }} />
    </Card>}
    <ListadoLocal etiqueta="Catálogos maestros" placeholder="Código o título"
      encabezados={['Código', 'Catálogo', 'Descripción', 'Estado']}
      filas={elementos.map(item => ({
        id: item.codigo, codigo: item.codigo, titulo: item.titulo, datos: item.descripcion,
        texto: [item.codigo, item.titulo, item.descripcion].join(' '),
        abrir: ocupado ? undefined : () => { setEditando(null); setCatalogo(item) },
        acciones: <>
          <Button size="sm" variant="secondary" disabled={ocupado} aria-label={`Editar encabezado de ${item.titulo}`}
            onClick={() => setEditando(item.codigo)}>Editar</Button>
          <Button size="sm" variant="ghost" disabled={ocupado} aria-label={`Abrir ${item.titulo}`}
            onClick={() => { setEditando(null); setCatalogo(item) }}>Abrir catálogo</Button>
        </>,
      }))} />
  </div>
}

function EstadoLectura({ error, reintentar }: { error?: string; reintentar: () => void }) {
  return error
    ? <ErrorState message={error} onRetry={reintentar} />
    : <LoadingState label="Cargando catálogos…" />
}

function EditarEncabezado({ catalogo, ocupado, setOcupado, cancelar, guardado }: EstadoGuardado & {
  catalogo: CatalogoMaestro
  cancelar: () => void
  guardado: (catalogo: CatalogoMaestro) => void
}) {
  const [titulo, setTitulo] = useState(catalogo.titulo)
  const [descripcion, setDescripcion] = useState(catalogo.descripcion)
  const [error, setError] = useState<string>()

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (ocupado) return
    setOcupado(true)
    setError(undefined)
    try {
      guardado(await editarEncabezadoCatalogo(catalogo.codigo, titulo, descripcion))
    } catch (causa) {
      setError(mensajeError(causa))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <form onSubmit={(e) => void guardar(e)} className="space-y-3 px-4 py-3 sm:px-5">
      <Field label="Título" htmlFor="maestro-titulo" required>
        <Input autoFocus id="maestro-titulo" className={controlFinanciero} required maxLength={150}
          value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      </Field>
      <Field label="Descripción" htmlFor="maestro-descripcion" required>
        <Input id="maestro-descripcion" className={controlFinanciero} required maxLength={500}
          value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      </Field>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <AccionesFormulario ocupado={ocupado} cancelar={cancelar} guardar="Guardar encabezado" />
    </form>
  )
}

function CatalogoDetalle({ catalogo, ocupado, setOcupado, volver }: EstadoGuardado & {
  catalogo: CatalogoMaestro
  volver: () => void
}) {
  const leer = useCallback((signal: AbortSignal) => gestionCatalogoMaestro(catalogo.codigo, signal), [catalogo.codigo])
  const consulta = useLecturaFinanciera(leer)
  const [modo, setModo] = useState<'alta' | 'importacion' | RegistroCatalogo | null>(null)
  const [mensaje, setMensaje] = useState('')
  const datos = consulta.data
  const registroEdicion = typeof modo === 'object' ? modo : null

  function guardado(texto: string) {
    setMensaje(texto)
    setModo(null)
    consulta.recargar()
  }

  async function eliminar(registro: RegistroCatalogoGestion) {
    if (ocupado || registro.motivoBloqueo) return
    setOcupado(true)
    try {
      if (!await confirmarCambio('Eliminar registro del catálogo', `${registro.codigo} · ${registro.nombre}`, 'Eliminar', true)) return
      await eliminarRegistroCatalogo(catalogo.codigo, registro)
      guardado('Se eliminó el registro.')
    } catch (causa) {
      notificarFinanzas(mensajeError(causa), 'error')
      consulta.recargar()
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="space-y-3">
      <Button variant="secondary" disabled={ocupado} onClick={volver}>
        <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
        Volver a los catálogos
      </Button>
      <Card className="[&_h2]:break-words">
        <CardHeader title={catalogo.titulo} description={catalogo.descripcion}
          action={datos && !modo ? (
            <>
              <Button size="sm" icon={PlusIcon} disabled={ocupado} onClick={() => { setMensaje(''); setModo('alta') }}>Agregar registro</Button>
              <Button size="sm" variant="secondary" disabled={ocupado} onClick={() => { setMensaje(''); setModo('importacion') }}>
                Importar Markdown
              </Button>
            </>
          ) : undefined} />
        <div className="space-y-3 px-4 py-3 sm:px-5">
          {mensaje ? <InfoNote role="status" tone="success">{mensaje}</InfoNote> : null}
          {consulta.error || !datos ? <EstadoLectura error={consulta.error} reintentar={consulta.recargar} /> : null}
          {datos && (modo === 'alta' || registroEdicion) ? (
            <RegistroCatalogoForm catalogo={catalogo} departamentos={datos.departamentos} ocupado={ocupado}
              registro={registroEdicion} setOcupado={setOcupado} cancelar={() => setModo(null)}
              guardado={() => guardado(registroEdicion ? 'Se actualizó el registro.' : 'Se agregó el registro.')} />
          ) : null}
          {datos && modo === 'importacion' ? (
            <ImportarCatalogoForm catalogo={catalogo} departamentos={datos.departamentos} ocupado={ocupado}
              setOcupado={setOcupado} cancelar={() => setModo(null)} guardado={guardado} />
          ) : null}
          {datos && !modo ? <TablaRegistros catalogo={catalogo} registros={datos.registros}
            departamentos={datos.departamentos} ocupado={ocupado} eliminar={(registro) => void eliminar(registro)}
            editar={(registro) => { setMensaje(''); setModo(registro) }} /> : null}
        </div>
      </Card>
    </div>
  )
}

function TablaRegistros({ catalogo, registros, departamentos, ocupado, editar, eliminar }: {
  catalogo: CatalogoMaestro
  registros: RegistroCatalogoGestion[]
  departamentos: RegistroCatalogo[]
  editar: (registro: RegistroCatalogo) => void
  eliminar: (registro: RegistroCatalogoGestion) => void
  ocupado: boolean
}) {
  const nombres = new Map(departamentos.map(item => [item.codigo, item.nombre]))
  return <ListadoLocal etiqueta="Registros del catálogo" filtro={filtroActivos}
    placeholder={catalogo.territorial ? 'Código, valor o departamento' : 'Código o valor'}
    encabezados={['Código', 'Valor', 'Departamento', 'Estado']}
    filas={registros.map(registro => {
      const departamento = registro.departamento ?? ''
      const nombreDepartamento = nombres.get(departamento) ?? departamento
      return {
        id: departamento + ':' + registro.codigo, codigo: registro.codigo, titulo: registro.nombre,
        datos: catalogo.territorial ? nombreDepartamento : undefined,
        texto: [registro.codigo, registro.nombre, departamento, nombreDepartamento].join(' '),
        filtro: String(registro.activo),
        estado: <InsigniaEstado tono={registro.activo ? 'correcto' : 'neutro'} icono={registro.activo ? CircleCheck : CircleSlash}>{registro.activo ? 'Activo' : 'Inactivo'}</InsigniaEstado>,
        abrir: ocupado ? undefined : () => editar(registro),
        acciones: <>
          <Button size="sm" variant="secondary" icon={EditIcon} disabled={ocupado} onClick={() => editar(registro)}
            aria-label={'Editar registro ' + registro.codigo + (departamento ? ' del departamento ' + departamento : '')}>Editar</Button>
          {registro.motivoBloqueo ? <p className="text-xs text-slate">{registro.motivoBloqueo}</p> :
            <Button size="sm" variant="danger" icon={TrashIcon} disabled={ocupado} onClick={() => eliminar(registro)}
              aria-label={'Eliminar registro ' + registro.codigo}>Eliminar</Button>}
        </>,
      }
    })} />
}

function RegistroCatalogoForm({ catalogo, departamentos, registro, ocupado, setOcupado, cancelar, guardado }: EstadoGuardado & {
  catalogo: CatalogoMaestro
  departamentos: RegistroCatalogo[]
  registro: RegistroCatalogo | null
  cancelar: () => void
  guardado: () => void
}) {
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState(registro?.nombre ?? '')
  const [activo, setActivo] = useState(registro?.activo ?? true)
  const [departamento, setDepartamento] = useState('')
  const [error, setError] = useState<string>()

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (ocupado) return
    setOcupado(true)
    setError(undefined)
    try {
      if (registro) await editarRegistroCatalogo(catalogo.codigo, registro, nombre, activo)
      else await crearRegistroCatalogo(catalogo.codigo, codigo, nombre, catalogo.territorial ? departamento : null)
      guardado()
    } catch (causa) {
      setError(mensajeError(causa))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <form onSubmit={(e) => void guardar(e)} className="space-y-3">
      {registro ? (
        <>
          <p className="text-sm text-slate">Código <span className="font-mono">{registro.codigo}</span></p>
          {registro.departamento ? <p className="text-sm text-slate">Departamento {
            departamentos.find((item) => item.codigo === registro.departamento)?.nombre ?? registro.departamento
          }</p> : null}
        </>
      ) : (
        <Field label="Código" htmlFor="maestro-codigo" required>
          <Input autoFocus id="maestro-codigo" className={controlFinanciero} required maxLength={20} pattern="[A-Za-z0-9]+"
            value={codigo} onChange={(e) => setCodigo(e.target.value)} />
        </Field>
      )}
      <Field label="Valor" htmlFor="maestro-nombre" required>
        <Input autoFocus={!!registro} id="maestro-nombre" className={controlFinanciero} required maxLength={250}
          value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </Field>
      {registro ? (
        <Field label="Estado" htmlFor="maestro-estado" required>
          <SelectInput id="maestro-estado" className={controlFinanciero} disabled={ocupado}
            value={activo ? 'activo' : 'inactivo'} onChange={(e) => setActivo(e.target.value === 'activo')}>
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
          </SelectInput>
        </Field>
      ) : null}
      {catalogo.territorial && !registro ? (
        <Field label="Departamento" htmlFor="maestro-departamento" required>
          <SelectDepartamento id="maestro-departamento" departamentos={departamentos}
            valor={departamento} cambiar={setDepartamento} ocupado={ocupado} />
        </Field>
      ) : null}
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <AccionesFormulario ocupado={ocupado} cancelar={cancelar} guardar={registro ? 'Guardar cambios' : 'Guardar registro'} />
    </form>
  )
}

function AccionesFormulario({ ocupado, cancelar, guardar }: { ocupado: boolean; cancelar: () => void; guardar: string }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" size="sm" variant="secondary" disabled={ocupado} onClick={cancelar}>Cancelar</Button>
      <Button type="submit" size="sm" disabled={ocupado}>{guardar}</Button>
    </div>
  )
}
