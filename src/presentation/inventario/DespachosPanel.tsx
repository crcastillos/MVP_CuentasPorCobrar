import { ReintegroVenta } from './ReintegroVenta'
import { useCallback, useRef, useState } from 'react'
import { consultarDespacho, listarDespachos, registrarDespacho, type EstadoEntrega } from '../../infrastructure/http/despachos'
import { ApiError } from '../../infrastructure/http/client'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Pagination } from '../documents/components/Pagination'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Card'
import { BarraListado, ListadoRegistros } from '../ui/ListadoRegistros'
import { PageHeader } from '../ui/Layout'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { FormDialog } from '../ui/FormDialog'
import { Field } from '../ui/Field'
import { Input } from '@/presentation/shadcn/ui/input'

const estados: Record<EstadoEntrega, { texto: string; tono: 'warn' | 'sky' | 'success' | 'neutral' }> = {
  pendiente: { texto: 'Por despachar', tono: 'warn' }, parcial: { texto: 'Entrega parcial', tono: 'sky' },
  completo: { texto: 'Entrega completa', tono: 'success' }, sin_verificar: { texto: 'Sin verificar', tono: 'neutral' },
}
const fecha = (s: string) => s.slice(0, 10).split('-').reverse().join('/')
const cantidad = (s: string) => /^\d+(?:\.\d{1,4})?$/.test(s) ? BigInt(s.split('.')[0]) * 10000n + BigInt((s.split('.')[1] ?? '').padEnd(4, '0')) : null
function Estado({ valor }: { valor: EstadoEntrega }) {
  return <Badge tone={estados[valor].tono} className={valor === 'parcial' ? 'border-[#b3c7ef] bg-[#eaf0ff] text-[#1d4ed8]' : ''}>{estados[valor].texto}</Badge>
}
export function DespachosPanel({ devolver }: { devolver?: (id: number) => void }) {
  const [buscar, setBuscar] = useState(''), [estado, setEstado] = useState('')
  const [pagina, setPagina] = useState(1), [tamano, setTamano] = useState(20)
  const [venta, setVenta] = useState<number>()
  const leer = useCallback((signal: AbortSignal) => listarDespachos(pagina, tamano, buscar, estado, signal), [pagina, tamano, buscar, estado])
  const lista = useLecturaFinanciera(leer)
  if (venta !== undefined) return <DetalleDespacho id={venta} devolver={devolver} volver={() => { setVenta(undefined); lista.recargar() }} />
  return <section className="space-y-4">
    <PageHeader title="Despachos" description="Consulta y registra las entregas físicas de ventas." actions={<Button variant="secondary" onClick={lista.recargar}>Actualizar</Button>} />
    <BarraListado etiqueta="Buscar venta" buscar={buscar} alBuscar={v => { setBuscar(v); setPagina(1) }} placeholder="Presupuesto o número de control"
      activo={Boolean(estado)} limpiar={() => { setBuscar(''); setEstado(''); setPagina(1) }}
      filtros={<Field label="Estado de entrega" htmlFor="despachos-estado"><select id="despachos-estado" className="w-full rounded-lg border border-line p-2" value={estado} onChange={e => { setEstado(e.target.value); setPagina(1) }}>
        <option value="">Todos</option>{Object.entries(estados).map(([k, v]) => <option key={k} value={k}>{v.texto}</option>)}
      </select></Field>} />
    {lista.error ? <ErrorState message="No pudimos consultar los despachos." onRetry={lista.recargar} /> : !lista.data ? <LoadingState label="Cargando despachos…" /> : <>
      <ListadoRegistros etiqueta="Ventas y entregas" total={lista.data.total} actualizando={lista.consultando} encabezados={['Referencia', 'Documento', 'Fecha y estado fiscal', 'Entrega']}
        vacio={<EmptyState title="No hay ventas para mostrar." />}
        filas={lista.data.items.map(v => ({ id: v.ventaId, codigo: v.referencia, titulo: v.numeroControl ?? 'Sin número de control',
          datos: <><p>{fecha(v.fechaVenta)}</p><Badge tone={v.estadoFiscal === 'pendiente' ? 'warn' : 'success'}>{v.estadoFiscal === 'pendiente' ? 'Datos fiscales pendientes' : 'Datos fiscales registrados'}</Badge></>, estado: <Estado valor={v.estadoEntrega} />, acciones: <Button variant="secondary" size="sm" onClick={() => setVenta(v.ventaId)}>Ver entrega</Button> }))} />
      {lista.data.total > 0 && <Pagination page={lista.data.pagina} pageSize={lista.data.tamano} total={lista.data.total} onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />}
    </>}
  </section>
}
export function DetalleDespacho({ id, volver, devolver, soloConsulta = false }: { id: number; volver: () => void; devolver?: (id: number) => void; soloConsulta?: boolean }) {
  const leer = useCallback((signal: AbortSignal) => consultarDespacho(id, signal), [id])
  const consulta = useLecturaFinanciera(leer)
  const [reintegro, setReintegro] = useState(false)
  const [abierto, setAbierto] = useState(false), [revision, setRevision] = useState(false)
  const [valores, setValores] = useState<Record<number, string>>({}), [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false), [incierto, setIncierto] = useState(false), [conflicto, setConflicto] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const intento = useRef<{ huella: string; clave: string } | null>(null)
  const d = consulta.data
  const lineas = Object.entries(valores).filter(([, v]) => v !== '').map(([k, cantidad]) => ({ descargoId: Number(k), cantidad }))
  function revisar() {
    if (!d || !lineas.length) return setError('Indica al menos una cantidad para entregar.')
    for (const l of lineas) {
      const o = d.lineas.flatMap(x => x.origenes).find(x => x.descargoId === l.descargoId)
      const n = cantidad(l.cantidad), limite = cantidad(o?.pendiente ?? '')
      if (!o?.puedeDespachar || n === null || n <= 0n || limite === null || n > limite || (o.serie && n !== 10000n)) return setError('Revisa las cantidades. Deben ser positivas, no superar el pendiente y las series se entregan completas.')
    }
    setError(''); setRevision(true)
  }
  async function guardar() {
    if (!d || ocupado || conflicto) return
    const huella = JSON.stringify({ revision: d.revision, lineas })
    if (intento.current?.huella !== huella) intento.current = { huella, clave: crypto.randomUUID() }
    setOcupado(true); setError('')
    try {
      await registrarDespacho(id, { clave: intento.current.clave, revision: d.revision, lineas })
      setAbierto(false); setRevision(false); setValores({}); intento.current = null; setIncierto(false); setMensaje('Entrega registrada.'); consulta.recargar()
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) { setConflicto(true); setError('La entrega cambió o ya no está disponible. Actualiza la venta y revisa tu captura.') }
      else if (e instanceof ApiError && e.status < 500) { setRevision(false); setError(e.message) }
      else { setIncierto(true); setError('No pudimos confirmar la entrega. Reintenta con los mismos datos.') }
    } finally { setOcupado(false) }
  }
  return <section className="space-y-4">
    {!soloConsulta && <Button variant="secondary" onClick={volver}>Volver a despachos</Button>}
    {!soloConsulta && devolver && <Button variant="secondary" onClick={() => devolver(id)}>Registrar devolución</Button>}
    {consulta.error ? <ErrorState message="No pudimos consultar la entrega." onRetry={consulta.recargar} /> : !d ? <LoadingState label="Consultando entrega…" /> : <>
      <PageHeader title={`Entrega · ${d.referencia}`} description={`Versión ${d.numeroVersion} · Venta del ${fecha(d.fechaVenta)}`}
        actions={!soloConsulta && d.estadoEntrega !== 'completo' ? <Button disabled={d.dteInvalidado || !d.puedeDespachar || d.estadoFiscal !== 'registrado' || d.estadoEntrega === 'sin_verificar'} className="disabled:opacity-50" onClick={() => { setAbierto(true); setError(''); setMensaje('') }}>Registrar entrega</Button> : undefined} />
      <div className="flex flex-wrap gap-2"><Estado valor={d.estadoEntrega} /><Badge tone={d.estadoFiscal === 'pendiente' ? 'warn' : 'success'}>{d.estadoFiscal === 'pendiente' ? 'Datos fiscales pendientes' : 'Datos fiscales registrados'}</Badge></div>
      {d.estadoEntrega !== 'completo' && (d.dteInvalidado || !d.puedeDespachar || d.estadoFiscal !== 'registrado' || d.estadoEntrega === 'sin_verificar') &&
        <p className="text-sm text-slate">{d.motivo ?? (d.estadoFiscal === 'pendiente' ? 'Completa los datos fiscales antes de registrar la entrega.' : 'Esta entrega no está disponible para registro.')}</p>}
      {!soloConsulta && d.dteInvalidado && <Button variant="secondary" onClick={() => setReintegro(true)}>Reintegrar mercancía no entregada</Button>}
      {reintegro && <ReintegroVenta ventaId={id} cerrar={() => setReintegro(false)} guardado={() => { setReintegro(false); setMensaje("Reintegro registrado."); consulta.recargar() }} />}
      {d.dteInvalidado && <p role="status" className="rounded-lg bg-warning-soft p-3 text-sm text-warning">DTE invalidado. No se pueden registrar nuevas entregas. Puedes consultar el historial y registrar devoluciones de bienes entregados.</p>}
      {mensaje && <p role="status" className="text-success">{mensaje}</p>}
      <ListadoRegistros etiqueta="Productos de la venta" encabezados={['Código', 'Producto', 'Cantidades', 'Origen']}
        filas={d.lineas.map(l => ({ id: l.lineaId, codigo: l.codigo ?? '—', titulo: l.nombre,
          datos: <><p>Unidad: {l.unidad ?? 'Sin verificar'}</p><p>Facturado: {l.facturada}</p><p>Despachado: {l.despachada ?? 'Sin verificar'}</p><p>Pendiente: {l.pendiente ?? 'Sin verificar'}</p><p>Devuelta: {l.devuelta ?? 'Sin verificar'}</p><p>Reintegrada: {l.reintegrada ?? 'Sin verificar'}</p><p>No entregada bloqueada: {l.noEntregadaBloqueada ?? 'Sin verificar'}</p></>,
          estado: <div className="space-y-2">{l.origenes.map(o => <div key={o.descargoId}><p>{o.bodega} · {o.estante}{o.lote && ` · Lote ${o.lote}`}{o.serie && ` · Serie ${o.serie}`}{o.caducidad && ` · Vence ${fecha(o.caducidad)}`}{o.motivo && ` · ${o.motivo}`}</p><p className="text-xs text-slate">Devuelta: {o.devuelta ?? 'Sin verificar'} · Reintegrada: {o.reintegrada ?? 'Sin verificar'} · No entregada bloqueada: {o.noEntregadaBloqueada ?? 'Sin verificar'}</p></div>)}</div> }))} />
      <h2 className="text-lg font-semibold">Historial de entregas</h2>
      {!d.historial.length && <p className="text-sm text-slate">No hay entregas registradas.</p>}
      {d.historial.map(h => <div key={h.id} className="border-l-2 border-line pl-4"><p className="font-semibold">{fecha(h.fecha)} · {h.confirmadoPor}</p>{h.lineas.map(l => <p key={l.descargoId} className="text-sm">{l.nombre} · {l.cantidad}{l.lote && ` · Lote ${l.lote}`}{l.serie && ` · Serie ${l.serie}`}</p>)}</div>)}
      {abierto && <FormDialog open title={revision ? 'Revisar entrega' : 'Registrar entrega'} onClose={() => { if (!ocupado && !incierto) { setAbierto(false); setRevision(false) } }} saving={ocupado} size="lg"
        footer={revision ? <><Button variant="secondary" disabled={ocupado || incierto} onClick={() => setRevision(false)}>Volver a editar</Button><Button disabled={ocupado || conflicto} onClick={() => void guardar()}>{incierto ? 'Reintentar entrega' : 'Confirmar entrega'}</Button></> : <><Button variant="secondary" onClick={() => setAbierto(false)}>Cancelar</Button><Button onClick={revisar}>Revisar entrega</Button></>}>
        {revision ? <div className="space-y-2"><p>Confirma las cantidades que se entregarán.</p>{lineas.map(l => <p key={l.descargoId}>{d.lineas.find(x => x.origenes.some(o => o.descargoId === l.descargoId))?.nombre} · {l.cantidad}</p>)}</div>
          : <div className="space-y-4">{d.lineas.map(l => <div key={l.lineaId}><h3 className="font-semibold">{l.nombre} · {l.unidad}</h3>{l.origenes.map(o => <Field key={o.descargoId} label={`${o.bodega} · ${o.estante}${o.lote ? ` · Lote ${o.lote}` : ''}${o.serie ? ` · Serie ${o.serie}` : ''} · Pendiente ${o.pendiente ?? 'sin verificar'}${o.caducidad ? ` · Vence ${fecha(o.caducidad)}` : ''}`} htmlFor={`entrega-${o.descargoId}`}>
            <Input id={`entrega-${o.descargoId}`} inputMode="decimal" disabled={!o.puedeDespachar} value={valores[o.descargoId] ?? ''} onChange={e => setValores(v => ({ ...v, [o.descargoId]: e.target.value }))} />{o.motivo && <p className="text-sm text-slate">{o.motivo}</p>}
          </Field>)}</div>)}</div>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {conflicto && <Button variant="secondary" onClick={() => { consulta.recargar(); setConflicto(false); setRevision(false); setError('Revisa la captura con los datos actualizados.') }}>Actualizar venta</Button>}
      </FormDialog>}
    </>}
  </section>
}
