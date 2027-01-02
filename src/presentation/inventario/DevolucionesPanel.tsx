import { useCallback, useRef, useState } from 'react'
import { detalleDevolucion, listarDevoluciones, listarVentasDevolucion, pendientesDevolucion, registrarDevolucion, ventaDevolucion, type CapturaDevolucion, type VentaDetalle } from '../../infrastructure/http/devoluciones'
import { ApiError } from '../../infrastructure/http/client'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Pagination } from '../documents/components/Pagination'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Card'
import { BarraListado, ListadoRegistros } from '../ui/ListadoRegistros'
import { PageHeader } from '../ui/Layout'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { Field } from '../ui/Field'
import { Combobox } from '../ui/Combobox'
import { DateInput } from '../ui/DateInput'
import { Input } from '@/presentation/shadcn/ui/input'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { RespaldoFiscalDialog, RespaldoFiscalResumen } from './RespaldoFiscalDialog'
import type { Respaldo } from '../../infrastructure/http/respaldoFiscal'
import { listarReintegrosPendientes } from '../../infrastructure/http/reintegros'
import { EntregaContextual } from './EntregaContextual'
import { ayudaDisposicion, etiquetaDisposicion } from './disposicionTexto'
import { PendientesConteo } from './PendientesConteo'
import { FormDialog } from '../ui/FormDialog'

const etiquetas = { apta: 'Disponible', pendiente_disposicion: etiquetaDisposicion, mixta: 'Mixta' } as const
const fecha = (s: string) => s.slice(0, 10).split('-').reverse().join('/')
const unidades = (s: string) => /^\d+(?:\.\d{1,4})?$/.test(s) ? BigInt(s.split('.')[0]) * 10000n + BigInt((s.split('.')[1] ?? '').padEnd(4, '0')) : null
function Estado({ valor }: { valor: keyof typeof etiquetas }) {
  return <Badge tone={valor === 'apta' ? 'success' : 'warn'}>{etiquetas[valor]}</Badge>
}
export function DevolucionesPanel({ ventaInicial }: { ventaInicial?: number }) {
  const [verPendientesConteo, setVerPendientesConteo] = useState(false)
  const [buscar, setBuscar] = useState(''), [estado, setEstado] = useState(''), [desde, setDesde] = useState(''), [hasta, setHasta] = useState('')
  const [pagina, setPagina] = useState(1), [tamano, setTamano] = useState(20)
  const [condicion, setCondicion] = useState(''), [bodegaId, setBodega] = useState(''), [estanteId, setEstante] = useState('')
  const [vista, setVista] = useState<'lista' | 'ventas' | 'pendientes' | 'reintegros' | 'detalle' | 'captura'>(ventaInicial ? 'captura' : 'lista')
  const [id, setId] = useState(ventaInicial ?? 0), [mensaje, setMensaje] = useState('')
  const [vincular, setVincular] = useState(false)
  const [correccion, setCorreccion] = useState<Respaldo>()
  const leer = useCallback((s: AbortSignal) => listarDevoluciones(pagina, tamano, buscar, estado, desde, hasta, s), [pagina, tamano, buscar, estado, desde, hasta])
  const lista = useLecturaFinanciera(vista === 'lista' ? leer : null)
  const leerVentas = useCallback((s: AbortSignal) => listarVentasDevolucion(pagina, tamano, buscar, s), [pagina, tamano, buscar])
  const ventas = useLecturaFinanciera(vista === 'ventas' ? leerVentas : null)
  const leerPendientes = useCallback((s: AbortSignal) => pendientesDevolucion(pagina, tamano, buscar, { condicion, bodegaId, estanteId, fechaDesde: desde, fechaHasta: hasta }, s), [pagina, tamano, buscar, condicion, bodegaId, estanteId, desde, hasta])
  const pendientes = useLecturaFinanciera(vista === 'pendientes' ? leerPendientes : null)
  const leerReintegros = useCallback((s: AbortSignal) => listarReintegrosPendientes(pagina, tamano, s), [pagina, tamano])
  const reintegros = useLecturaFinanciera(vista === 'reintegros' ? leerReintegros : null)
  const leerDetalle = useCallback((s: AbortSignal) => detalleDevolucion(id, s), [id])
  const detalle = useLecturaFinanciera(vista === 'detalle' ? leerDetalle : null)
  function cambiar(v: typeof vista) { setVista(v); setPagina(1); setBuscar(''); setEstado(''); setDesde(''); setHasta(''); setCondicion(''); setBodega(''); setEstante('') }
  if (vista === 'reintegros') return <section className="space-y-4">
    <PageHeader title="Reintegros pendientes de baja o recuperación" description={ayudaDisposicion}
      actions={<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setVerPendientesConteo(true)}>Ver pendientes de baja o recuperación</Button><Button variant="secondary" onClick={() => cambiar('pendientes')}>Volver a pendientes</Button><Button variant="secondary" onClick={reintegros.recargar}>Actualizar</Button></div>} />
    {verPendientesConteo && <FormDialog open title="Conteos y ajustes" size="xl" onClose={() => setVerPendientesConteo(false)} footer={<Button variant="secondary" onClick={() => setVerPendientesConteo(false)}>Volver</Button>}><PendientesConteo /></FormDialog>}
    {reintegros.error ? <ErrorState message="No pudimos consultar los reintegros." onRetry={reintegros.recargar} /> : !reintegros.data ? <LoadingState label="Consultando reintegros…" /> : <>
      <ListadoRegistros etiqueta="Reintegros por invalidación" total={reintegros.data.total} encabezados={['Reintegro', 'Producto', 'Cantidad y ubicación', 'Estado']}
        vacio={<EmptyState title="No hay reintegros pendientes de baja o recuperación." />}
        filas={reintegros.data.items.map(r => ({ id: r.lineaId, codigo: `Reintegro ${r.reintegroId}`, titulo: r.nombre,
          datos: <><p>{r.cantidad} · Unidad {r.unidad}</p><p>{r.bodega} · {r.estante}</p>{r.lote && <p>Lote {r.lote}</p>}{r.serie && <p>Serie {r.serie}</p>}{r.caducidad && <p>Caducidad {fecha(r.caducidad)}</p>}</>,
          estado: <><Badge tone="warn">{etiquetaDisposicion}</Badge><p className="text-sm text-slate">{r.condicion === 'danada' ? 'Dañada' : 'Vencida'} · Reintegro por invalidación</p></>,
          acciones: r.ventaId != null ? <EntregaContextual ventaId={r.ventaId} /> : undefined }))} />
      <Pagination page={reintegros.data.pagina} pageSize={reintegros.data.tamano} total={reintegros.data.total} onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />
    </>}
  </section>
  if (vista === 'captura') return <Captura id={id} volver={() => cambiar('lista')} guardado={n => { setId(n); setMensaje('Devolución registrada.'); cambiar('detalle') }} />
  if (vista === 'detalle') return <section className="space-y-4"><Button variant="secondary" onClick={() => cambiar('lista')}>Volver a devoluciones</Button>
    {mensaje && <p role="status" className="text-success">{mensaje}</p>}
    {detalle.error ? <ErrorState message="No pudimos consultar la devolución." onRetry={detalle.recargar} /> : !detalle.data ? <LoadingState label="Consultando devolución…" /> : <>
      <PageHeader title={`Devolución ${detalle.data.id}`} description={`${detalle.data.referencia} · ${detalle.data.cliente} · ${fecha(detalle.data.fecha)}`} />
      {detalle.data.numeroControl && <p className="text-sm text-slate">Número de control del DTE original: {detalle.data.numeroControl}</p>}
      <Estado valor={detalle.data.estado} /><p>Propiedad: {detalle.data.referenciaPropiedad}</p><p>Registró {detalle.data.confirmadoPor}</p>
      <section className="space-y-3"><h2 className="text-lg font-semibold">Respaldos fiscales</h2>
        {(detalle.data.respaldos ?? []).map(r => <div key={r.id}><RespaldoFiscalResumen respaldo={r} />
          {detalle.data?.puedeVincularRespaldo && r.tipo !== 'invalidacion' && <Button variant="secondary" size="sm" onClick={() => setCorreccion(r)}>Corregir asignación</Button>}</div>)}
        {detalle.data.puedeVincularRespaldo && <Button onClick={() => setVincular(true)}>Vincular respaldo fiscal</Button>}
      </section>
      {vincular && <RespaldoFiscalDialog id={id} cerrar={() => setVincular(false)} guardado={() => { setVincular(false); setMensaje('Respaldo fiscal vinculado.'); detalle.recargar() }} />}
      {correccion && <RespaldoFiscalDialog id={id} corregir={correccion} cerrar={() => setCorreccion(undefined)} guardado={() => { setCorreccion(undefined); setMensaje('Asignación corregida.'); detalle.recargar() }} />}
      {detalle.data.lineas.map(l => <div key={l.id} className="space-y-3 rounded-xl border border-line p-4">
        <h2 className="text-base font-semibold text-navy">{l.nombre}</h2><Estado valor={l.estado} />
        <dl className="grid gap-x-5 gap-y-2 text-sm sm:grid-cols-2">
          <div><dt className="text-slate">Cantidad devuelta</dt><dd className="font-semibold tabular-nums">{l.cantidad}</dd></div>
          <div><dt className="text-slate">Unidad (código)</dt><dd>{l.unidad}</dd></div>
          <div><dt className="text-slate">Entrega original</dt><dd>Entrega {l.despachoId}</dd></div>
          <div><dt className="text-slate">Costo unitario</dt><dd className="tabular-nums">{l.costoUnitario.split('.')[0]}.{(l.costoUnitario.split('.')[1] ?? '').padEnd(8, '0')}</dd></div>
          <div><dt className="text-slate">Ingreso original</dt><dd>{fecha(l.fechaIngresoOriginal)}</dd></div>
          {l.fechaDisponible && <div><dt className="text-slate">Disponible desde</dt><dd>{fecha(l.fechaDisponible)}</dd></div>}
          {l.caducidad && <div><dt className="text-slate">Caducidad</dt><dd>{fecha(l.caducidad)}</dd></div>}
          {l.paisCodigo && <div><dt className="text-slate">País de origen</dt><dd>{l.paisCodigo}</dd></div>}
        </dl>
        <p>{l.bodega} · {l.estante} {l.lote && `· Lote ${l.lote}`} {l.serie && `· Serie ${l.serie}`}</p><p>Condición: {l.condicion === 'danada' ? 'Dañada' : l.condicion === 'vencida' ? 'Vencida' : 'Apta'} · {l.motivo}</p></div>)}
    </>}</section>
  const resultado = vista === 'lista' ? lista.data : vista === 'ventas' ? ventas.data : pendientes.data
  const error = vista === 'lista' ? lista.error : vista === 'ventas' ? ventas.error : pendientes.error
  const recargar = vista === 'lista' ? lista.recargar : vista === 'ventas' ? ventas.recargar : pendientes.recargar
  return <section className="space-y-4">
    <PageHeader title={vista === 'ventas' ? 'Seleccionar venta' : vista === 'pendientes' ? 'Pendientes de baja o recuperación' : 'Devoluciones de clientes'}
      description={vista === 'pendientes' ? ayudaDisposicion : undefined}
      actions={<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={recargar}>Actualizar</Button>{vista === 'lista' ? <>
        <Button variant="secondary" onClick={() => cambiar('pendientes')}>Pendientes de baja o recuperación</Button>
        <Button onClick={() => cambiar('ventas')}>Registrar devolución</Button></> : <>
          {vista === 'pendientes' && <><Button variant="secondary" onClick={() => setVerPendientesConteo(true)}>Ver pendientes de baja o recuperación</Button><Button variant="secondary" onClick={() => cambiar('reintegros')}>Ver reintegros pendientes</Button></>}
          <Button variant="secondary" onClick={() => cambiar('lista')}>Volver a devoluciones</Button></>}</div>} />
    {verPendientesConteo && <FormDialog open title="Conteos y ajustes" size="xl" onClose={() => setVerPendientesConteo(false)} footer={<Button variant="secondary" onClick={() => setVerPendientesConteo(false)}>Volver</Button>}><PendientesConteo /></FormDialog>}
    <BarraListado etiqueta="Buscar" buscar={buscar} alBuscar={v => { setBuscar(v); setPagina(1) }} placeholder={vista === 'pendientes' ? 'Producto, bodega, estante, serie o lote' : 'Venta, DTE o cliente'}
      activo={Boolean(estado || desde || hasta || condicion || bodegaId || estanteId)} limpiar={() => { setBuscar(''); setEstado(''); setDesde(''); setHasta(''); setCondicion(''); setBodega(''); setEstante(''); setPagina(1) }}
      filtros={vista !== 'ventas' && <div className="grid gap-3 sm:grid-cols-3">
        {vista === 'lista' ? <Field label="Estado" htmlFor="dev-estado"><select id="dev-estado" value={estado} onChange={e => { setEstado(e.target.value); setPagina(1) }} className="rounded-lg border border-line p-2"><option value="">Todos</option>{Object.entries(etiquetas).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          : <><Field label="Condición" htmlFor="dev-condicion"><select id="dev-condicion" className="rounded-lg border border-line p-2" value={condicion} onChange={e => { setCondicion(e.target.value); setPagina(1) }}><option value="">Todas</option><option value="danada">Dañada</option><option value="vencida">Vencida</option></select></Field>
          <Field label="ID de bodega" htmlFor="dev-bodega"><Input id="dev-bodega" inputMode="numeric" value={bodegaId} onChange={e => { setBodega(e.target.value.replace(/\D/g, '')); setPagina(1) }} /></Field>
          <Field label="ID de estante" htmlFor="dev-estante"><Input id="dev-estante" inputMode="numeric" value={estanteId} onChange={e => { setEstante(e.target.value.replace(/\D/g, '')); setPagina(1) }} /></Field></>}
        <Field label="Desde" htmlFor="dev-desde"><DateInput id="dev-desde" value={desde} onChange={e => { setDesde(e.target.value); setPagina(1) }} /></Field>
        <Field label="Hasta" htmlFor="dev-hasta"><DateInput id="dev-hasta" value={hasta} onChange={e => { setHasta(e.target.value); setPagina(1) }} /></Field>
      </div>} />
    {error ? <ErrorState message="No pudimos consultar las devoluciones." onRetry={recargar} /> : !resultado ? <LoadingState label="Consultando…" /> : <>
      {vista === 'lista' && <ListadoRegistros etiqueta="Devoluciones" total={lista.data?.total} encabezados={['Devolución', 'Cliente', 'Venta y fecha', 'Estado']}
        vacio={<EmptyState title="No hay devoluciones para mostrar." />} filas={(lista.data?.items ?? []).map(d => ({ id: d.id, codigo: d.id, titulo: d.cliente, datos: `${d.referencia} · ${fecha(d.fecha)}`, estado: <Estado valor={d.estado} />, acciones: <Button variant="secondary" onClick={() => { setId(d.id); setMensaje(''); setVista('detalle') }}>Ver devolución</Button> }))} />}
      {vista === 'ventas' && <ListadoRegistros etiqueta="Ventas elegibles" total={ventas.data?.total} encabezados={['Venta', 'Cliente', 'Fecha', 'Disponible']}
        filas={(ventas.data?.items ?? []).map(v => ({ id: v.ventaId, codigo: v.referencia, titulo: v.cliente, datos: fecha(v.fechaVenta), acciones: <Button onClick={() => { setId(v.ventaId); setVista('captura') }}>Seleccionar venta</Button> }))} />}
      {vista === 'pendientes' && <ListadoRegistros etiqueta="Pendientes de baja o recuperación" total={pendientes.data?.total}
        filas={(pendientes.data?.items ?? []).map(p => ({ id: p.lineaId, codigo: `Devolución ${p.devolucionId}`, titulo: p.nombre, datos: `${p.cantidad} ${p.unidad} · ${p.bodega} · ${p.estante}`, estado: <Badge tone="warn">{etiquetaDisposicion}</Badge>, acciones: <Button variant="secondary" onClick={() => { setId(p.devolucionId); setVista('detalle') }}>Ver devolución</Button> }))} />}
      <Pagination page={resultado.pagina} pageSize={resultado.tamano} total={resultado.total} onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />
    </>}
  </section>
}
function Captura({ id, volver, guardado }: { id: number; volver: () => void; guardado: (id: number) => void }) {
  const leer = useCallback((s: AbortSignal) => ventaDevolucion(id, s), [id])
  const consulta = useLecturaFinanciera(leer)
  if (consulta.error) return <ErrorState message="No pudimos consultar la venta." onRetry={consulta.recargar} />
  if (!consulta.data) return <LoadingState label="Consultando venta…" />
  return <Formulario venta={consulta.data} volver={volver} guardado={guardado} actualizar={consulta.recargar} />
}
function Formulario({ venta, volver, guardado, actualizar }: { venta: VentaDetalle; volver: () => void; guardado: (id: number) => void; actualizar: () => void }) {
  const [propiedad, setPropiedad] = useState('')
  const [acreditada, setAcreditada] = useState(false)
  const [filas, setFilas] = useState<Record<string, { cantidad: string; condicion: 'apta' | 'danada' | 'vencida'; estante: string; motivo: string }>>({})
  const [revision, setRevision] = useState(false), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false)
  const [incierto, setIncierto] = useState(false), [conflicto, setConflicto] = useState(false)
  const intento = useRef<{ huella: string; clave: string } | null>(null)
  const llave = (o: VentaDetalle['lineas'][number]) => `${o.despachoId}:${o.descargoId}`
  function cambiar(k: string, cambios: Partial<(typeof filas)[string]>) {
    setFilas(f => ({ ...f, [k]: { ...(f[k] ?? { cantidad: '', condicion: 'apta', estante: '', motivo: '' }), ...cambios } }))
  }
  const seleccion = venta.lineas.filter(o => filas[llave(o)]?.cantidad)
  function revisar() {
    if (!acreditada || !propiedad.trim()) return setError('Confirma la propiedad y escribe su referencia verificable.')
    if (!seleccion.length) return setError('Indica al menos una cantidad para devolver.')
    for (const o of seleccion) {
      const f = filas[llave(o)], n = unidades(f.cantidad), disponible = unidades(o.disponible)
      if (n === null || n <= 0n || disponible === null || n > disponible || (o.serie && n !== 10000n))
        return setError(`Revisa la cantidad de ${o.nombre}. Disponible: ${o.disponible}.`)
      if (!venta.estantes.some(e => String(e.id) === f.estante) || !f.motivo.trim())
        return setError(`Indica el estante y motivo de ${o.nombre}.`)
    }
    setError(''); setRevision(true)
  }
  async function guardar() {
    if (ocupado || conflicto || !acreditada) return
    const datos: Omit<CapturaDevolucion, 'clave'> = { ventaId: venta.ventaId, revision: venta.revision, propiedadAcreditada: true, tipoPropiedad: 'propia', referenciaPropiedad: propiedad.trim(),
      lineas: seleccion.map(o => { const f = filas[llave(o)]; return { despachoId: o.despachoId, descargoId: o.descargoId, cantidad: f.cantidad, condicion: f.condicion, estanteId: Number(f.estante), motivo: f.motivo.trim() } }) }
    const huella = JSON.stringify(datos)
    if (intento.current?.huella !== huella) intento.current = { huella, clave: crypto.randomUUID() }
    setOcupado(true); setError('')
    try { const r = await registrarDevolucion({ ...datos, clave: intento.current.clave }); guardado(r.id) }
    catch (e) {
      if (e instanceof ApiError && e.status === 409) { setConflicto(true); setError(e.message) }
      else if (e instanceof ApiError && e.status < 500) { setRevision(false); setError(e.message) }
      else { setIncierto(true); setError('No pudimos confirmar la devolución. Reintenta con los mismos datos.') }
    } finally { setOcupado(false) }
  }
  return <section className="space-y-4">
    <PageHeader title="Registrar devolución" description={`${venta.referencia} · ${venta.cliente}`} />
    {revision ? <>
      <h2 className="text-lg font-semibold">Revisar devolución</h2><p>Confirma las cantidades y su destino.</p>
      {seleccion.map(o => { const f = filas[llave(o)], e = venta.estantes.find(x => String(x.id) === f.estante); return <div key={llave(o)} className="rounded-xl border border-line p-3">
        <strong>{o.nombre} · {f.cantidad} {o.unidad}</strong><p>{e?.bodega} · {e?.codigo} {e?.nombre}</p>
        <p>{f.condicion === 'apta' ? 'Disponible' : etiquetaDisposicion} · {f.motivo}</p></div> })}
      <p>Referencia de propiedad: {propiedad}</p>
      <div className="flex gap-2"><Button variant="secondary" disabled={ocupado || incierto} onClick={() => setRevision(false)}>Volver a editar</Button>
        <Button disabled={ocupado || conflicto} onClick={() => void guardar()}>{incierto ? 'Reintentar devolución' : 'Confirmar devolución'}</Button></div>
    </> : <>
      <Field label="Referencia de propiedad" htmlFor="propiedad"><Input id="propiedad" value={propiedad} onChange={e => setPropiedad(e.target.value)} /></Field>
      <label className="flex items-start gap-2"><input type="checkbox" checked={acreditada} onChange={e => setAcreditada(e.target.checked)} /> La mercancía es propia y su propiedad está acreditada.</label>
      <p className="text-sm text-slate">La mercancía en garantía o custodia no se registra como devolución propia.</p>
      {venta.lineas.map(o => { const k = llave(o), f = filas[k]; return <div key={k} className="space-y-3 rounded-xl border border-line p-4">
        <h2 className="font-semibold">{o.nombre} · {o.unidad}</h2>
        <p className="text-sm">Despacho {o.despachoId} · Entregado {o.entregada} · Devuelto {o.devuelta} · Disponible {o.disponible}</p>
        <p className="text-sm text-slate">{o.serie && `Serie ${o.serie} · `}{o.lote && `Lote ${o.lote} · `}{o.caducidad && `Vence ${fecha(o.caducidad)} · `}Costo unitario {o.costoUnitario} · Ingreso {fecha(o.fechaIngresoOriginal)}</p>
        <Field label="Cantidad a devolver" htmlFor={`cantidad-${k}`}><Input id={`cantidad-${k}`} inputMode="decimal" value={f?.cantidad ?? ''} onChange={e => cambiar(k, { cantidad: e.target.value })} /></Field>
        {f?.cantidad && <><Field label="Condición" htmlFor={`condicion-${k}`} hint={f.condicion !== 'apta' ? ayudaDisposicion : undefined} hintId={`ayuda-condicion-${k}`}><select id={`condicion-${k}`} aria-describedby={f.condicion !== 'apta' ? `ayuda-condicion-${k}` : undefined} className="rounded-lg border border-line p-2" value={f.condicion} onChange={e => cambiar(k, { condicion: e.target.value as typeof f.condicion })}>
          <option value="apta">Apta</option><option value="danada">Dañada</option><option value="vencida">Vencida</option></select></Field>
          <Field label="Estante destino" htmlFor={`estante-${k}`}><Combobox id={`estante-${k}`} etiqueta="Estante destino" placeholder="Buscar estante" valor={venta.estantes.filter(e => String(e.id) === f.estante).map(e => ({ id: String(e.id), text: `${e.bodega} · (${e.codigo}) ${e.nombre}` }))[0] ?? null}
            buscar={async texto => ({ results: venta.estantes.map(e => ({ id: String(e.id), text: `${e.bodega} · (${e.codigo}) ${e.nombre}` })).filter(e => e.text.toLowerCase().includes(texto.toLowerCase())) })} alCambiar={e => cambiar(k, { estante: e?.id ?? '' })} /></Field>
          <Field label="Motivo" htmlFor={`motivo-${k}`}><Textarea id={`motivo-${k}`} value={f.motivo} onChange={e => cambiar(k, { motivo: e.target.value })} /></Field></>}
      </div> })}
      <div className="flex gap-2"><Button variant="secondary" onClick={volver}>Cancelar</Button><Button onClick={revisar}>Revisar devolución</Button></div>
    </>}
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    {conflicto && <Button variant="secondary" onClick={() => { actualizar(); setConflicto(false); setRevision(false); setError('Revisa las cantidades actualizadas antes de confirmar.') }}>Actualizar venta</Button>}
  </section>
}
