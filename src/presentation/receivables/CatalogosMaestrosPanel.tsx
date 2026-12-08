import { useCallback, useId, useRef, useState, type FormEvent } from 'react'
import {
  crearRegistroCatalogo, editarEncabezadoCatalogo, editarRegistroCatalogo, eliminarRegistroCatalogo,
  gestionCatalogoMaestro, listarCatalogosMaestros, type CatalogoMaestro, type RegistroCatalogo, type RegistroCatalogoGestion,
} from '../../infrastructure/http/catalogosMaestros'
import { Pagination } from '../documents/components/Pagination'
import { Button } from '../ui/Button'
import { Badge, Card, CardHeader } from '../ui/Card'
import { ErrorState, LoadingState } from '../ui/States'
import { Field } from '../ui/Field'
import { ChevronLeftIcon } from '../ui/Icons'
import { ImportarCatalogoForm, SelectDepartamento } from './ImportarCatalogoForm'
import { confirmarCambio, controlFinanciero, mensajeError, notificarFinanzas, useLecturaFinanciera } from './finanzasUi'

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

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {catalogosOrdenados.map((original) => {
        const item = cambios[original.codigo] ?? original
        return (
          <Card key={item.codigo} className={`[&_h2]:break-words ${editando === item.codigo ? 'sm:col-span-2' : ''}`}>
            <CardHeader title={item.titulo} description={item.descripcion}
              action={editando !== item.codigo ? (
                <Button size="sm" variant="secondary" disabled={ocupado}
                  aria-label={`Editar encabezado de ${item.titulo}`}
                  onClick={() => setEditando(item.codigo)}>Editar</Button>
              ) : undefined} />
            {editando === item.codigo ? (
              <EditarEncabezado key={item.codigo} catalogo={item} ocupado={ocupado} setOcupado={setOcupado}
                cancelar={() => setEditando(null)} guardado={(actualizado) => {
                  setCambios((actuales) => ({ ...actuales, [actualizado.codigo]: actualizado }))
                  setEditando(null)
                }} />
            ) : (
              <div className="px-4 py-3 sm:px-5">
                <Button size="sm" variant="ghost" disabled={ocupado}
                  aria-label={`Abrir ${item.titulo}`} onClick={() => { setEditando(null); setCatalogo(item) }}>
                  Abrir catálogo
                </Button>
              </div>
            )}
          </Card>
        )
      })}
    </div>
  )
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
        <input autoFocus id="maestro-titulo" className={controlFinanciero} required maxLength={150}
          value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      </Field>
      <Field label="Descripción" htmlFor="maestro-descripcion" required>
        <input id="maestro-descripcion" className={controlFinanciero} required maxLength={500}
          value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      </Field>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <AccionesFormulario ocupado={ocupado} cancelar={cancelar} />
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
              <Button size="sm" disabled={ocupado} onClick={() => { setMensaje(''); setModo('alta') }}>Agregar registro</Button>
              <Button size="sm" variant="secondary" disabled={ocupado} onClick={() => { setMensaje(''); setModo('importacion') }}>
                Importar Markdown
              </Button>
            </>
          ) : undefined} />
        <div className="space-y-3 px-4 py-3 sm:px-5">
          {mensaje ? <p role="status" className="rounded-lg bg-teal-soft p-3 text-sm text-ink">{mensaje}</p> : null}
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

function textoBusqueda(texto: string) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')
}

function TablaRegistros({ catalogo, registros, departamentos, ocupado, editar, eliminar }: {
  catalogo: CatalogoMaestro
  registros: RegistroCatalogoGestion[]
  departamentos: RegistroCatalogo[]
  editar: (registro: RegistroCatalogo) => void
  eliminar: (registro: RegistroCatalogoGestion) => void
  ocupado: boolean
}) {
  const [busqueda, setBusqueda] = useState('')
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(20)
  const idBusqueda = useId()
  const tabla = useRef<HTMLDivElement>(null)
  const nombres = new Map(departamentos.map((item) => [item.codigo, item.nombre]))
  const consulta = textoBusqueda(busqueda.trim())
  const filtrados = consulta ? registros.filter((registro) => {
    const departamento = registro.departamento ?? ''
    return [registro.codigo, registro.nombre, departamento, nombres.get(departamento) ?? '']
      .some((campo) => textoBusqueda(campo).includes(consulta))
  }) : registros
  const actual = Math.min(pagina, Math.max(1, Math.ceil(filtrados.length / tamano)))
  const visibles = filtrados.slice((actual - 1) * tamano, actual * tamano)

  function cambiarPagina(numero: number) {
    setPagina(numero)
    if (tabla.current) tabla.current.scrollTop = 0
  }

  const paginacion = (
    <Pagination page={actual} pageSize={tamano} total={filtrados.length}
      onPageChange={cambiarPagina} onPageSizeChange={(tamanoNuevo) => {
        setTamano(tamanoNuevo)
        cambiarPagina(1)
      }} />
  )

  return (
    <div className="space-y-3">
      <div className="max-w-sm">
        <Field label="Buscar" htmlFor={idBusqueda}>
          <input id={idBusqueda} type="search" value={busqueda} className={controlFinanciero}
            placeholder={catalogo.territorial ? 'Código, valor o departamento' : 'Código o valor'}
            onChange={(evento) => {
              setBusqueda(evento.target.value)
              cambiarPagina(1)
            }} />
        </Field>
      </div>
      <div className="overflow-hidden rounded-lg border border-line">
        <nav aria-label="Paginación superior" className="border-b border-line [&>div]:border-t-0">{paginacion}</nav>
        <div ref={tabla} className="max-h-[min(52vh,36rem)] overflow-auto overscroll-contain"
          tabIndex={0} role="region" aria-label="Registros del catálogo">
          <table className={`w-full text-left text-sm ${catalogo.territorial ? 'min-w-[32rem]' : 'min-w-[18rem]'}`}>
            <thead className="sticky top-0 z-10 bg-mist text-navy">
              <tr>
                <th scope="col" className="px-3 py-2">Código</th>
                <th scope="col" className="px-3 py-2">Valor</th>
                {catalogo.territorial ? <th scope="col" className="px-3 py-2">Departamento</th> : null}
                <th scope="col" className="px-3 py-2">Estado</th>
                <th scope="col" className="px-3 py-2">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visibles.length === 0 ? (
                <tr>
                  <td colSpan={catalogo.territorial ? 5 : 4} className="px-3 py-5 text-slate">
                    <span role="status">{registros.length ? 'No se encontraron registros.' : 'Todavía no hay registros.'}</span>
                  </td>
                </tr>
              ) : null}
              {visibles.map((registro) => (
                <tr key={`${registro.departamento ?? ''}:${registro.codigo}`}>
                  <td className="px-3 py-2 font-mono">{registro.codigo}</td>
                  <td className="px-3 py-2 break-words">{registro.nombre}</td>
                  {catalogo.territorial ? <td className="px-3 py-2">{nombres.get(registro.departamento ?? '') ?? registro.departamento}</td> : null}
                  <td className="px-3 py-2"><Badge tone={registro.activo ? 'teal' : 'neutral'}>{registro.activo ? 'Activo' : 'Inactivo'}</Badge></td>
                  <td className="px-3 py-2">
                    <Button size="sm" variant="ghost" disabled={ocupado} onClick={() => editar(registro)}
                      aria-label={`Editar registro ${registro.codigo}${registro.departamento ? ` del departamento ${registro.departamento}` : ''}`}>
                      Editar
                    </Button>
                    {registro.motivoBloqueo ? (
                      <p className="mt-1 max-w-48 text-xs text-slate">{registro.motivoBloqueo}</p>
                    ) : (
                      <Button size="sm" variant="danger" disabled={ocupado} onClick={() => eliminar(registro)}
                        aria-label={`Eliminar registro ${registro.codigo}`}>
                        Eliminar
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <nav aria-label="Paginación inferior">{paginacion}</nav>
      </div>
    </div>
  )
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
          <input autoFocus id="maestro-codigo" className={controlFinanciero} required maxLength={20} pattern="[A-Za-z0-9]+"
            value={codigo} onChange={(e) => setCodigo(e.target.value)} />
        </Field>
      )}
      <Field label="Valor" htmlFor="maestro-nombre" required>
        <input autoFocus={!!registro} id="maestro-nombre" className={controlFinanciero} required maxLength={250}
          value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </Field>
      {registro ? (
        <Field label="Estado" htmlFor="maestro-estado" required>
          <select id="maestro-estado" className={controlFinanciero} disabled={ocupado}
            value={activo ? 'activo' : 'inactivo'} onChange={(e) => setActivo(e.target.value === 'activo')}>
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
          </select>
        </Field>
      ) : null}
      {catalogo.territorial && !registro ? (
        <Field label="Departamento" htmlFor="maestro-departamento" required>
          <SelectDepartamento id="maestro-departamento" departamentos={departamentos}
            valor={departamento} cambiar={setDepartamento} ocupado={ocupado} />
        </Field>
      ) : null}
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <AccionesFormulario ocupado={ocupado} cancelar={cancelar} />
    </form>
  )
}

function AccionesFormulario({ ocupado, cancelar }: { ocupado: boolean; cancelar: () => void }) {
  return (
    <div className="flex gap-2">
      <Button type="submit" size="sm" disabled={ocupado}>Guardar</Button>
      <Button type="button" size="sm" variant="secondary" disabled={ocupado} onClick={cancelar}>Cancelar</Button>
    </div>
  )
}
