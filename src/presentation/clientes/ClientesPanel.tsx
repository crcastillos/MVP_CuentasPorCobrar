import { useCallback, useState } from 'react'
import { getMe } from '../../infrastructure/http/auth'
import { cambiarEstadoCliente, listarClientes, type Cliente } from '../../infrastructure/http/clientes'
import { Pagination } from '../documents/components/Pagination'
import { Button } from '../ui/Button'
import { CircleCheck, CircleSlash } from 'lucide-react'
import { InsigniaEstado } from '../ui/InsigniaEstado'
import { ListadoRegistros } from '../ui/ListadoRegistros'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { FiltrosListadoFichas } from '../ui/FiltrosListadoFichas'
import { EditIcon, PlusIcon } from '../ui/Icons'
import { PageHeader } from '../ui/Layout'
import { confirmarCambio, mensajeError, useLecturaFinanciera } from '../receivables/finanzasUi'
import { ClienteDialog } from './ClienteDialog'
import { iconos } from '../layout/navegacion'

const leerUsuario = () => getMe()

export function ClientesPanel({ carteraEmpresa = false }: { carteraEmpresa?: boolean }) {
  const [buscar, setBuscar] = useState('')
  const [activo, setActivo] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [editor, setEditor] = useState<Cliente | 'nuevo' | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const usuario = useLecturaFinanciera(leerUsuario)
  const leer = useCallback((signal: AbortSignal) => listarClientes(buscar, activo, page, pageSize, signal),
    [buscar, activo, page, pageSize])
  const consulta = useLecturaFinanciera(leer)
  const admin = carteraEmpresa || usuario.data?.roles.includes('Admin')
  const datos = consulta.data
  const paginacion = datos && <Pagination page={datos.page} pageSize={pageSize} total={datos.total} onPageChange={setPage}
    onPageSizeChange={(size) => { setPageSize(size); setPage(1) }} />

  async function estado(cliente: Cliente) {
    const accion = cliente.activo ? 'Desactivar' : 'Reactivar'
    if (!await confirmarCambio(`${accion} cliente`, cliente.datos.nombre ?? '', accion)) return
    setOcupado(true)
    setError('')
    try {
      await cambiarEstadoCliente(cliente.id, !cliente.activo)
      consulta.recargar()
    } catch (causa) {
      setError(mensajeError(causa))
    } finally {
      setOcupado(false)
    }
  }

  return <section className="space-y-4">
    <PageHeader eyebrow="Ventas" icon={iconos.clientes} title="Clientes" description="Consulta y administra las fichas de clientes."
      actions={<Button icon={PlusIcon} onClick={() => setEditor('nuevo')}>Crear cliente</Button>} />
    <div className="space-y-2">
      <FiltrosListadoFichas id="clientes" etiqueta="Buscar" placeholder="Nombre, identificación o NRC"
        buscar={buscar} estado={activo} alBuscar={valor => { setBuscar(valor); setPage(1) }}
        alFiltrar={valor => { setActivo(valor); setPage(1) }} />
      {error || consulta.error ? <ErrorState message={error || consulta.error || ''} className="mt-3"
        onRetry={error ? undefined : consulta.recargar} /> : null}
    </div>
    {!datos && !consulta.error ? <LoadingState label="Cargando clientes…" /> : null}
    {datos ? <>
      <ListadoRegistros etiqueta="Clientes" total={datos.total} actualizando={consulta.consultando}
        encabezados={['Identificación', 'Cliente', 'Datos', 'Estado']}
        filas={datos.items.map(cliente => ({
          id: cliente.id, codigo: cliente.datos.numeroDocumento ?? '—', titulo: cliente.datos.nombre ?? '',
          datos: [cliente.datos.nombreComercial, cliente.datos.nrc && `NRC ${cliente.datos.nrc}`].filter(Boolean).join(' · ') || '—',
          estado: <InsigniaEstado tono={cliente.activo ? 'correcto' : 'neutro'} icono={cliente.activo ? CircleCheck : CircleSlash}>
            {cliente.activo ? 'Activo' : 'Inactivo'}
          </InsigniaEstado>,
          abrir: () => setEditor(cliente),
          acciones: <>
              <Button variant="secondary" size="sm" icon={EditIcon} onClick={() => setEditor(cliente)}>Editar cliente</Button>
              {admin ? <Button variant={cliente.activo ? 'danger' : 'secondary'} size="sm" disabled={ocupado} onClick={() => void estado(cliente)}>
                {cliente.activo ? 'Desactivar' : 'Reactivar'}
              </Button> : null}
          </>,
        }))} vacio={
        <EmptyState
          title={buscar || activo ? 'No se encontraron clientes.' : 'Todavía no hay clientes.'}
          description={buscar || activo ? 'Ajusta la búsqueda o el filtro de estado.' : 'Crea el primer cliente para asociarlo a tus ventas.'}
        />
      } />
      <nav aria-label="Paginación inferior">{paginacion}</nav>
    </> : null}
    {editor ? <ClienteDialog key={editor === 'nuevo' ? 'nuevo' : editor.id} cliente={editor === 'nuevo' ? undefined : editor}
      cerrar={() => setEditor(null)} guardado={() => { setEditor(null); consulta.recargar() }} /> : null}
  </section>
}
