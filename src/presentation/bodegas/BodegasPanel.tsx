import { useCallback, useId, useState, type FormEvent } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { estadoUbicacion, guardarUbicacion, listarBodegas, listarEstantes, type Bodega, type Estante } from '../../infrastructure/http/bodegas'
import { confirmarCambio, controlFinanciero, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { CircleCheck, CircleSlash } from 'lucide-react'
import { InsigniaEstado } from '../ui/InsigniaEstado'
import { ListadoLocal } from '../ui/ListadoRegistros'
import { filtroActivos } from '../ui/listadoOpciones'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { InfoNote, PageHeader } from '../ui/Layout'
import { EditIcon, PlusIcon } from '../ui/Icons'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { Input } from '@/presentation/shadcn/ui/input'

type Ubicacion = Bodega | Estante

const errorAmigable = (causa: unknown, respaldo: string) =>
  causa instanceof ApiError && (causa.status === 400 || causa.status === 409) ? causa.message : respaldo

export function BodegasPanel() {
  const lista = useLecturaFinanciera(listarBodegas)
  const [seleccion, setSeleccion] = useState<number>()
  const bodega = lista.data?.find(x => x.id === seleccion)
  return bodega ? <EstantesPanel key={bodega.id} bodega={bodega} volver={() => { setSeleccion(undefined); lista.recargar() }} />
    : <ListadoUbicaciones consulta={lista} abrir={setSeleccion} />
}

function EstantesPanel({ bodega, volver }: { bodega: Bodega; volver: () => void }) {
  const leer = useCallback((signal: AbortSignal) => listarEstantes(bodega.id, signal), [bodega.id])
  return <ListadoUbicaciones consulta={useLecturaFinanciera(leer)} bodega={bodega} volver={volver} />
}

function ListadoUbicaciones({ consulta, bodega, abrir, volver }: {
  consulta: { data?: Ubicacion[]; error?: string; recargar: () => void }
  bodega?: Bodega
  abrir?: (id: number) => void
  volver?: () => void
}) {
  const [editor, setEditor] = useState<Ubicacion | 'nuevo' | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const tipo = bodega ? 'estante' : 'bodega'
  const plural = bodega ? 'estantes' : 'bodegas'
  const nuevo = bodega ? 'Crear estante' : 'Crear bodega'

  async function estado(item: Ubicacion) {
    if (ocupado) return
    setOcupado(true)
    const accion = item.activo ? 'Desactivar' : 'Reactivar'
    try {
      const detalle = !bodega && item.activo ? 'Sus estantes dejarán de estar disponibles.' : item.nombre ?? item.codigo
      if (!await confirmarCambio(`${accion} ${tipo}`, detalle, accion)) return
      setError('')
      setMensaje('')
      await estadoUbicacion(bodega?.id, item.id, !item.activo)
      setMensaje(bodega
        ? item.activo ? 'Estante desactivado.' : 'Estante reactivado.'
        : item.activo ? 'Bodega desactivada.' : 'Bodega reactivada.')
    } catch (causa) {
      setError(errorAmigable(causa, 'No pudimos cambiar el estado. Vuelve a intentarlo.'))
    } finally {
      setOcupado(false)
      consulta.recargar()
    }
  }

  return <section className="space-y-4">
    <PageHeader title={bodega ? 'Estantes' : 'Bodegas'} description={bodega ? `${bodega.codigo} · ${bodega.nombre}` : 'Lugares donde guardas existencias y sus estantes.'}
      actions={<>{volver && <Button variant="secondary" onClick={volver}>Volver a bodegas</Button>}
        <Button icon={PlusIcon} disabled={bodega?.activo === false} onClick={() => setEditor('nuevo')}>{nuevo}</Button></>} />
    {bodega?.activo === false && <InfoNote tone="warning">La bodega está inactiva. Actívala para agregar o reactivar estantes.</InfoNote>}
    <div role="status" aria-atomic="true">{mensaje && <InfoNote tone="success">{mensaje}</InfoNote>}</div>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    {consulta.error ? <ErrorState message={`No pudimos cargar los datos de ${plural}.`} onRetry={consulta.recargar} />
      : !consulta.data ? <LoadingState label={`Cargando ${plural}…`} />
      : <ListadoLocal etiqueta={bodega ? 'Estantes' : 'Bodegas'} placeholder="Código o nombre" filtro={filtroActivos}
        encabezados={['Código', 'Nombre', 'Disponibilidad', 'Estado']} vacio={<EmptyState title={`Todavía no hay ${plural}.`} />}
        filas={consulta.data.map(item => ({
          id: item.id, codigo: item.codigo, titulo: item.nombre || item.codigo, texto: `${item.codigo} ${item.nombre ?? ''}`,
          filtro: String(item.activo), estado: <InsigniaEstado tono={item.activo ? 'correcto' : 'atencion'} icono={item.activo ? CircleCheck : CircleSlash}>{bodega
              ? item.activo ? 'Activo' : 'Inactivo'
              : item.activo ? 'Activa' : 'Inactiva'}</InsigniaEstado>,
          abrir: () => { if (abrir) abrir(item.id); else setEditor(item) },
          datos: 'operativo' in item && item.activo && !item.operativo ? 'Estante no disponible porque la bodega está inactiva.' : undefined,
          acciones: <>
              {abrir && <Button variant="secondary" size="sm" onClick={() => abrir(item.id)}>Ver estantes</Button>}
              <Button variant="secondary" size="sm" icon={EditIcon} onClick={() => setEditor(item)}>{`Editar ${tipo}`}</Button>
              <Button variant="ghost" size="sm" disabled={ocupado || (!item.activo && bodega?.activo === false)}
                onClick={() => void estado(item)}>{item.activo ? 'Desactivar' : 'Reactivar'}</Button>
          </>,
        }))} />}
    {editor && <UbicacionDialog item={editor === 'nuevo' ? undefined : editor} bodega={bodega}
      cerrar={() => setEditor(null)} guardado={() => {
        setEditor(null)
        setMensaje(bodega ? 'Estante guardado.' : 'Bodega guardada.')
        consulta.recargar()
      }} />}
  </section>
}

function UbicacionDialog({ item, bodega, cerrar, guardado }: { item?: Ubicacion; bodega?: Bodega; cerrar: () => void; guardado: () => void }) {
  const id = useId()
  const [codigo, setCodigo] = useState(item?.codigo ?? '')
  const [nombre, setNombre] = useState(item?.nombre ?? '')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<{ mensaje: string; campo?: string }>()
  const tipo = bodega ? 'estante' : 'bodega'

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setOcupado(true)
    setError(undefined)
    try {
      await guardarUbicacion(bodega?.id, item?.id, nombre, codigo)
      guardado()
    } catch (causa) {
      setError({ mensaje: errorAmigable(causa, 'No pudimos guardar los datos. Vuelve a intentarlo.'),
        campo: causa instanceof ApiError ? causa.campo : undefined })
    } finally { setOcupado(false) }
  }

  return <FormDialog open title={item ? `Editar ${tipo}` : bodega ? 'Nuevo estante' : 'Nueva bodega'} onClose={cerrar} saving={ocupado}>
    <form className="space-y-4" onSubmit={e => void guardar(e)}>
      {bodega && <p className="text-sm">Bodega <strong>{bodega.codigo} · {bodega.nombre}</strong></p>}
      <Field label={`Código de ${bodega ? 'estante' : 'bodega'}`} htmlFor={id + 'codigo'} required={!item}>
        <Input id={id + 'codigo'} className={controlFinanciero + ' w-full'} maxLength={100}
          required={!item} readOnly={!!item} disabled={ocupado} value={codigo} onChange={e => setCodigo(e.target.value)}
          aria-invalid={error?.campo === 'codigo' || undefined} aria-describedby={error?.campo === 'codigo' ? id + 'error' : undefined} />
        {error?.campo === 'codigo' && <p id={id + 'error'} role="alert" className="text-sm text-danger">{error.mensaje}</p>}
      </Field>
      <Field label="Nombre" htmlFor={id + 'nombre'} required={!bodega}>
        <Input id={id + 'nombre'} className={controlFinanciero + ' w-full'} maxLength={200}
          required={!bodega} disabled={ocupado} value={nombre} onChange={e => setNombre(e.target.value)}
          aria-invalid={error?.campo === 'nombre' || undefined} aria-describedby={error?.campo === 'nombre' ? id + 'error' : undefined} />
        {error?.campo === 'nombre' && <p id={id + 'error'} role="alert" className="text-sm text-danger">{error.mensaje}</p>}
      </Field>
      {error && error.campo !== 'codigo' && error.campo !== 'nombre' && <p role="alert" className="text-sm text-danger">{error.mensaje}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={cerrar} disabled={ocupado}>Cancelar</Button>
        <Button type="submit" disabled={ocupado}>{`Guardar ${tipo}`}</Button>
      </div>
    </form>
  </FormDialog>
}
