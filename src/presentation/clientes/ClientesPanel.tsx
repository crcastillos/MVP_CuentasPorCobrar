import { useCallback, useState } from 'react'
import { getMe } from '../../infrastructure/http/auth'
import { cambiarEstadoCliente, listarClientes, type Cliente } from '../../infrastructure/http/clientes'
import { Pagination } from '../documents/components/Pagination'
import { Button } from '../ui/Button'
import { Badge, Card, CardHeader } from '../ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { Field } from '../ui/Field'
import { PageHeader } from '../ui/Layout'
import { confirmarCambio, controlFinanciero, mensajeError, useLecturaFinanciera } from '../receivables/finanzasUi'
import { ClienteDialog } from './ClienteDialog'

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
    <PageHeader title="Clientes" description="Consulta y administra las fichas de clientes."
      actions={<Button onClick={() => setEditor('nuevo')}>Nuevo cliente</Button>} />
    <Card className="px-4 py-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Buscar" htmlFor="clientes-buscar">
          <input id="clientes-buscar" type="search" className={controlFinanciero} value={buscar}
            placeholder="Nombre, identificación o NRC" onChange={(e) => { setBuscar(e.target.value); setPage(1) }} />
        </Field>
        <Field label="Estado" htmlFor="clientes-estado">
          <select id="clientes-estado" className={controlFinanciero} value={activo}
            onChange={(e) => { setActivo(e.target.value); setPage(1) }}>
            <option value="">Todos</option><option value="true">Activos</option><option value="false">Inactivos</option>
          </select>
        </Field>
      </div>
      {error || consulta.error ? <ErrorState message={error || consulta.error || ''} className="mt-3" /> : null}
    </Card>
    {!datos && !consulta.error ? <LoadingState label="Cargando clientes…" /> : null}
    {datos ? <>
      {datos.items.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {datos.items.map((cliente) => <Card key={cliente.id} className="[&_h2]:break-words">
          <CardHeader title={cliente.datos.nombre ?? ''} description={cliente.datos.nombreComercial ?? undefined}
            action={<Badge tone={cliente.activo ? 'teal' : 'neutral'}>{cliente.activo ? 'Activo' : 'Inactivo'}</Badge>} />
          <div className="space-y-2 p-4">
            <p className="text-sm text-slate">Identificación {cliente.datos.numeroDocumento}{cliente.datos.nrc ? ` · NRC ${cliente.datos.nrc}` : ''}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => setEditor(cliente)}>Abrir ficha</Button>
              {admin ? <Button variant="secondary" size="sm" disabled={ocupado} onClick={() => void estado(cliente)}>
                {cliente.activo ? 'Desactivar' : 'Reactivar'}
              </Button> : null}
            </div>
          </div>
        </Card>)}
      </div> : (
        <EmptyState
          title={buscar || activo ? 'No se encontraron clientes.' : 'Todavía no hay clientes.'}
          description={buscar || activo ? 'Ajusta la búsqueda o el filtro de estado.' : 'Crea el primer cliente para asociarlo a tus ventas.'}
          action={buscar || activo ? undefined : <Button size="sm" onClick={() => setEditor('nuevo')}>Nuevo cliente</Button>}
        />
      )}
      <nav aria-label="Paginación inferior">{paginacion}</nav>
    </> : null}
    {editor ? <ClienteDialog key={editor === 'nuevo' ? 'nuevo' : editor.id} cliente={editor === 'nuevo' ? undefined : editor}
      cerrar={() => setEditor(null)} guardado={() => { setEditor(null); consulta.recargar() }} /> : null}
  </section>
}
