import { useCallback, useState } from 'react'
import { pendientesConteo } from '../../infrastructure/http/conteos'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Pagination } from '../documents/components/Pagination'
import { ListadoRegistros } from '../ui/ListadoRegistros'
import { Field } from '../ui/Field'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Card'
import { PageHeader } from '../ui/Layout'
import { ErrorState, LoadingState } from '../ui/States'
import { ayudaDisposicion, etiquetaDisposicion } from './disposicionTexto'
import { BajaPendiente } from './BajaPendiente'
import type { PendienteConteo } from '../../infrastructure/http/conteos'

export function PendientesConteo() {
  const [pagina, setPagina] = useState(1), [tamano, setTamano] = useState(20)
  const [estante, setEstante] = useState(''), [condicion, setCondicion] = useState('')
  const [origen, setOrigen] = useState(''), [buscar, setBuscar] = useState(''), [desde, setDesde] = useState(''), [hasta, setHasta] = useState('')
  const [baja, setBaja] = useState<PendienteConteo>()
  const leer = useCallback((s: AbortSignal) => pendientesConteo(pagina, tamano, {estanteId:estante,condicion,origen,buscar,fechaDesde:desde,fechaHasta:hasta}, s), [pagina, tamano, estante, condicion, origen, buscar, desde, hasta])
  const consulta = useLecturaFinanciera(leer)
  return <section className="space-y-4">
    <PageHeader title="Pendientes de baja o recuperación" description={ayudaDisposicion} actions={<Button variant="secondary" onClick={consulta.recargar}>Actualizar</Button>} />
    <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
      <Field label="Buscar producto, serie o lote" htmlFor="pendiente-buscar"><input id="pendiente-buscar" className="rounded-lg border border-line p-2" value={buscar} onChange={e=>{setBuscar(e.target.value);setPagina(1)}} /></Field>
      <Field label="Origen" htmlFor="pendiente-origen"><select id="pendiente-origen" className="rounded-lg border border-line p-2" value={origen} onChange={e=>{setOrigen(e.target.value);setPagina(1)}}><option value="">Todos</option><option value="devolucion">Devolución</option><option value="reintegro">Reintegro</option></select></Field>
      <Field label="Desde" htmlFor="pendiente-desde"><input type="date" id="pendiente-desde" value={desde} onChange={e=>{setDesde(e.target.value);setPagina(1)}} /></Field>
      <Field label="Hasta" htmlFor="pendiente-hasta"><input type="date" id="pendiente-hasta" value={hasta} onChange={e=>{setHasta(e.target.value);setPagina(1)}} /></Field>
      <Field label="Estante (ID)" htmlFor="pendiente-estante"><input className="rounded-lg border border-line p-2" id="pendiente-estante" inputMode="numeric" value={estante} onChange={e => { setEstante(e.target.value.replace(/\D/g, '')); setPagina(1) }} /></Field>
      <Field label="Condición" htmlFor="pendiente-condicion"><select className="rounded-lg border border-line p-2" id="pendiente-condicion" value={condicion} onChange={e => { setCondicion(e.target.value); setPagina(1) }}><option value="">Todas</option><option value="danada">Dañada</option><option value="vencida">Vencida</option></select></Field>
      <Button variant="secondary" onClick={() => { setEstante(''); setCondicion(''); setOrigen('');setBuscar('');setDesde('');setHasta(''); setPagina(1) }}>Limpiar filtros</Button>
    </div>
    {consulta.error ? <ErrorState message="No pudimos consultar los pendientes." onRetry={consulta.recargar} /> : !consulta.data ? <LoadingState label="Consultando pendientes…" /> : <>
      <ListadoRegistros etiqueta="Pendientes" total={consulta.data.total} encabezados={['Origen', 'Producto', 'Cantidad y ubicación', 'Estado']}
        filas={consulta.data.items.map(x => ({ id: x.ingresoLineaId, codigo: `${x.origen === 'devolucion' ? 'Devolución' : 'Reintegro'} ${x.origenId}`, titulo: `Producto ${x.productoId}`,
          datos: <><p>{x.pendiente} · Unidad {x.unidad}</p><p>Estante {x.estanteId}</p>{x.serie && <p>Serie {x.serie}</p>}{x.lote && <p>Lote {x.lote}</p>}<div className="mt-2 md:hidden"><Badge tone="warn">{etiquetaDisposicion}</Badge><p>{x.condicion === 'danada' ? 'Dañada' : 'Vencida'}</p></div></>,
          estado: <div className="hidden md:block"><Badge tone="warn">{etiquetaDisposicion}</Badge><p>{x.condicion === 'danada' ? 'Dañada' : 'Vencida'}</p></div>,
          acciones: <Button variant="secondary" onClick={() => setBaja(x)}>Resolver pendiente</Button> }))} />
      <Pagination page={consulta.data.pagina} pageSize={consulta.data.tamano} total={consulta.data.total} onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />
    </>}
    {baja && <BajaPendiente origen={baja} cerrado={() => setBaja(undefined)} guardado={() => { setBaja(undefined); consulta.recargar() }} />}
  </section>
}
