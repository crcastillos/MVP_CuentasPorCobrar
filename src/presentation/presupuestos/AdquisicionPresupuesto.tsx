import { useCallback, useState, type FormEvent } from 'react'
import { consultarAdquisicion, guardarVinculo, type AdquisicionPresupuesto as DatosAdquisicion, type AsignacionAdquisicion, type CapturaVinculo } from '../../infrastructure/http/adquisiciones'
import { consultarCompra, listarCompras } from '../../infrastructure/http/compras'
import { ApiError } from '../../infrastructure/http/client'
import { useClaveOperacion, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Pagination } from '../documents/components/Pagination'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Combobox, type OpcionCombobox } from '../ui/Combobox'
import { controlClassName } from '../ui/controls'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { CheckboxInput } from '../ui/CheckboxInput'
import { ErrorState, LoadingState } from '../ui/States'
import { Input } from '@/presentation/shadcn/ui/input'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { mostrarUnidadesDistribucion, unidadesDistribucion } from '../compras/distribucion'
import { Plegable } from '../ui/Plegable'

const opciones = (lista: OpcionCombobox[]) => async (texto: string) => ({ results: lista.filter(o => o.text.toLowerCase().includes(texto.trim().toLowerCase())) })

export function AdquisicionPresupuesto({ id }: { id: number }) {
  const leer = useCallback(async (signal: AbortSignal) => {
    try { return await consultarAdquisicion(id, signal) }
    catch (error) { if (error instanceof ApiError && (error.status === 403 || error.status === 404)) return null; throw error }
  }, [id])
  const consulta = useLecturaFinanciera(leer)
  const [editor, setEditor] = useState<{ asignacion?: AsignacionAdquisicion }>()
  const [mensaje, setMensaje] = useState('')
  const datos = consulta.data
  if (consulta.error && !consulta.consultando) return <ErrorState message="No pudimos consultar el seguimiento de la compra." onRetry={consulta.recargar} />
  if (!datos) return consulta.consultando ? <LoadingState label="Consultando seguimiento de compra…" /> : null
  if (!datos.puedeVincular && !datos.asignaciones.length && !datos.historial?.length) return null
  return <Card className="space-y-3 p-4 sm:p-5">
    <h2 className="font-semibold text-navy">Compra bajo pedido</h2>
    <p className="text-sm text-slate">Vincular unidades no reserva existencias. Bodega registra lo que llega físicamente.</p>
    {datos.lineas.length > 0 && <ul className="divide-y divide-line">
      {datos.lineas.map(linea => {
        const aprobada = unidadesDistribucion(linea.aprobada), asignada = unidadesDistribucion(linea.asignada)
        return <li key={linea.id} className="space-y-1 py-2 text-sm wrap-anywhere">
          <p className="font-semibold">{linea.descripcion}</p>
          {linea.inventariable === false ? <p className="text-slate">{linea.motivoNoVinculable && !/no requiere recepción/i.test(linea.motivoNoVinculable) ? linea.motivoNoVinculable : 'No requiere recepción'}</p> : linea.inventariable === true ? <>
          <p>Aprobado {linea.aprobada} · Asignado {linea.asignada} · Por vincular {aprobada !== null && asignada !== null && aprobada >= asignada ? mostrarUnidadesDistribucion(aprobada - asignada) : 'Por verificar'}</p>
          <p>Recibido {linea.recibida} · Pendiente físico de lo asignado {linea.pendiente}</p>
          </> : <p className="text-slate">No se pudo verificar si requiere recepción.</p>}
        </li>
      })}
    </ul>}
    {datos.asignaciones.length > 0 && <div className="space-y-2"><h3 className="text-sm font-semibold">Unidades vinculadas</h3>
      <ul className="space-y-2">{datos.asignaciones.map(a => <li key={a.id} className="rounded-lg border border-line p-3 text-sm wrap-anywhere">
        <strong>{a.proveedorNombre} · {a.numeroDocumento}</strong> · {a.origen === 'json' ? 'JSON' : 'Captura manual'}<br />
        Presupuesto {a.referencia} · Versión {a.numeroVersion}<br />
        Asignado {a.cantidad} {a.unidad} · Recibido {a.recibida} · Pendiente físico {a.pendiente}
        {datos.revisionAnticipo && <div className="mt-2"><Button size="sm" variant="secondary" onClick={() => setEditor({ asignacion: a })}>Corregir asignación</Button></div>}
      </li>)}</ul>
    </div>}
    {Boolean(datos.historial?.length) && <Plegable titulo="Historial de vínculos" tituloClassName="text-sm text-teal-deep">
      <ol className="ml-1.5 space-y-3 border-l-2 border-line pl-4">
        {datos.historial.map(h => <li key={h.id} className="relative text-sm wrap-anywhere">
          <span aria-hidden="true" className="absolute top-1 -left-[23px] size-3 rounded-full border-2 border-white bg-sky-deep" />
          <p className="font-semibold">Cantidad vinculada: {h.cantidadAnterior} → {h.cantidadNueva}</p>
          <p className="text-xs text-slate">{h.autor} · <time dateTime={h.fechaUtc}>{new Intl.DateTimeFormat('es-SV', { timeZone: 'America/El_Salvador', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(h.fechaUtc))}</time></p>
          {h.motivo && <p>Motivo: {h.motivo}</p>}
        </li>)}
      </ol>
    </Plegable>}
    {mensaje && <p role="status" className="text-sm text-success">{mensaje}</p>}
    {datos.puedeVincular ? <Button variant="secondary" onClick={() => setEditor({})}>Vincular compra registrada</Button>
      : datos.motivo && <p className="text-sm text-slate">{datos.motivo}</p>}
    {editor && datos.revisionAnticipo && <VincularCompra id={id} revisionPresupuesto={datos.revisionPresupuesto} revisionAnticipo={datos.revisionAnticipo}
      lineas={datos.lineas} inicial={editor.asignacion ? datos.asignaciones.find(a => a.id === editor.asignacion?.id) ?? editor.asignacion : undefined} puedeAumentar={datos.puedeVincular}
      refrescar={consulta.recargar}
      cerrar={() => { setEditor(undefined); consulta.recargar() }} guardado={() => { setEditor(undefined); setMensaje('La distribución quedó guardada. Las existencias no cambiaron.'); consulta.recargar() }} />}
  </Card>
}

function VincularCompra({ id, revisionPresupuesto, revisionAnticipo, lineas, inicial, puedeAumentar, cerrar, guardado, refrescar }: {
  id: number; revisionPresupuesto: string; revisionAnticipo: string
  lineas: DatosAdquisicion['lineas']
  inicial?: AsignacionAdquisicion; puedeAumentar: boolean
  cerrar: () => void; guardado: () => void; refrescar: () => void
}) {
  const [buscar, setBuscar] = useState('')
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(20)
  const [compra, setCompra] = useState<OpcionCombobox | null>(inicial ? { id: String(inicial.compraId), text: `${inicial.numeroDocumento} · ${inicial.proveedorNombre}` } : null)
  const [lineaCompra, setLineaCompra] = useState<OpcionCombobox | null>(inicial ? { id: String(inicial.compraLineaId), text: 'Línea vinculada' } : null)
  const [lineaPresupuesto, setLineaPresupuesto] = useState<OpcionCombobox | null>(inicial ? { id: String(inicial.presupuestoLineaId), text: lineas.find(l => l.id === inicial.presupuestoLineaId)?.descripcion ?? 'Línea vinculada' } : null)
  const [cantidad, setCantidad] = useState(inicial?.cantidad ?? '')
  const [unidad, setUnidad] = useState(inicial?.unidad ?? '')
  const [evidenciaUnidad, setEvidenciaUnidad] = useState('')
  const [motivo, setMotivo] = useState('')
  const [verificado, setVerificado] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [incierto, setIncierto] = useState(false)
  const [conflicto, setConflicto] = useState(false)
  const clave = useClaveOperacion()
  const leerCompras = useCallback((signal: AbortSignal) => listarCompras({ buscar, desde: '', hasta: '', origen: '' }, pagina, tamano, signal), [buscar, pagina, tamano])
  const compras = useLecturaFinanciera(inicial ? null : leerCompras)
  const leerCompra = useCallback((signal: AbortSignal) => consultarCompra(Number(compra!.id), signal), [compra])
  const detalle = useLecturaFinanciera(compra ? leerCompra : null)
  const detalleActual = !detalle.consultando && !detalle.error ? detalle.data : undefined
  const origen = detalleActual?.lineas.find(l => String(l.id) === lineaCompra?.id)
  const destinos = lineas.filter(l => l.productoId !== null && l.inventariable === true).map(l => {
    const aprobada = unidadesDistribucion(l.aprobada), asignada = unidadesDistribucion(l.asignada)
    return { id: String(l.id), text: `${l.descripcion} · Por vincular ${aprobada !== null && asignada !== null && aprobada >= asignada ? mostrarUnidadesDistribucion(aprobada - asignada) : 'por verificar'}` }
  })
  function revisar(e: FormEvent) {
    e.preventDefault()
    if (!compra || !detalleActual || detalleActual.revisionEdicion === undefined || !origen?.id || !lineaPresupuesto) return setError('Selecciona la compra y las líneas correspondientes.')
    if (!/^\d+(?:[.,]\d{1,4})?$/.test(cantidad.trim()) || (!inicial && !/[1-9]/.test(cantidad))) return setError(inicial ? 'Ingresa una cantidad válida con hasta cuatro decimales.' : 'Ingresa una cantidad mayor que cero, con hasta cuatro decimales.')
    const asignar = unidadesDistribucion(cantidad.trim())
    const lineaOferta = lineas.find(l => String(l.id) === lineaPresupuesto.id)
    if (!inicial && lineaOferta?.inventariable !== true) return setError('Selecciona una línea que requiera recepción.')
    const aprobada = unidadesDistribucion(lineaOferta?.aprobada ?? '')
    const yaAsignada = unidadesDistribucion(lineaOferta?.asignada ?? '')
    const anterior = inicial ? unidadesDistribucion(inicial.cantidad) : 0n
    const recibida = inicial ? unidadesDistribucion(inicial.recibida) : 0n
    const limitePresupuesto = aprobada !== null && yaAsignada !== null && anterior !== null ? aprobada - yaAsignada + anterior : null
    const disponibleCompra = unidadesDistribucion(origen.general?.pendiente ?? '')
    const limiteCompra = disponibleCompra !== null && anterior !== null ? disponibleCompra + anterior : null
    if (inicial && asignar !== null && recibida !== null && asignar < recibida) return setError('La cantidad no puede quedar por debajo de lo ya recibido.')
    if (inicial && !puedeAumentar && asignar !== null && anterior !== null && asignar > anterior) return setError('Esta versión solo permite reducir lo que ya está vinculado.')
    if (asignar !== null && limitePresupuesto !== null && asignar > limitePresupuesto) return setError('La cantidad supera lo pendiente de asignar en el presupuesto.')
    if (asignar !== null && limiteCompra !== null && asignar > limiteCompra) return setError('La cantidad supera lo disponible de la línea de compra.')
    if (!unidad.trim()) return setError('Indica la unidad comprobada en el documento.')
    if (!origen.unidad && !evidenciaUnidad.trim()) return setError('Describe el respaldo que permite comprobar la unidad.')
    if (inicial && !motivo.trim()) return setError('Escribe el motivo de la corrección.')
    if (!verificado) return setError('Confirma que el producto y la unidad corresponden a ambas líneas.')
    setError(''); setRevision(true); requestAnimationFrame(() => document.getElementById('vinculo-revision')?.focus())
  }
  async function confirmar() {
    if (!compra || !detalleActual || detalleActual.revisionEdicion === undefined || !lineaPresupuesto || !origen?.id || ocupado) return
    const captura = { revisionPresupuesto, revisionAnticipo, revisionCompra: detalleActual.revisionEdicion,
      presupuestoLineaId: Number(lineaPresupuesto.id), compraLineaId: origen.id, cantidad: cantidad.trim().replace(',', '.'), unidadVerificada: unidad.trim(),
      evidenciaUnidad: !origen.unidad ? evidenciaUnidad.trim() : undefined, ...(inicial && { asignacionId: inicial.id, revisionAsignacion: inicial.revisionAsignacion, motivo: motivo.trim() }) }
    setOcupado(true); setError('')
    try { await guardarVinculo(id, { ...captura, clave: clave(captura) } as CapturaVinculo); guardado() }
    catch (causa) {
      if (causa instanceof ApiError && causa.status === 409) { setConflicto(true); setError('Las cantidades o los datos cambiaron. Tu captura sigue aquí; revisa la compra y el presupuesto antes de continuar.') }
      else if (causa instanceof ApiError && causa.status < 500) setError(causa.message)
      else { setIncierto(true); setError('No pudimos confirmar si se guardó el vínculo. Vuelve a intentar con esta misma selección.') }
    } finally { setOcupado(false) }
  }
  return <FormDialog open title={inicial ? 'Corregir asignación' : 'Vincular compra al presupuesto'} onClose={cerrar} saving={ocupado} size="lg" footer={revision ? <>
    <Button variant="secondary" disabled={ocupado || incierto} onClick={() => setRevision(false)}>Volver a editar</Button>
    {conflicto ? <Button type="button" onClick={e => { e.preventDefault(); refrescar(); detalle.recargar(); setRevision(false); setConflicto(false); setError('Revisa los datos actuales antes de continuar. Tu captura se conserva.') }}>Revisar datos actuales</Button> : <Button disabled={ocupado} onClick={() => void confirmar()}>{ocupado ? 'Guardando…' : incierto ? 'Volver a intentar' : inicial ? 'Guardar corrección' : 'Confirmar vínculo'}</Button>}
  </> : <><Button variant="secondary" onClick={cerrar}>Cancelar</Button><Button type="submit" form="vinculo-form" disabled={ocupado}>{inicial ? 'Revisar corrección' : 'Revisar vínculo'}</Button></>}>
    {revision ? <div className="space-y-3">
      <h3 id="vinculo-revision" tabIndex={-1} className="inline-block font-semibold">Revisa las unidades</h3>
      <p className="text-sm">Vas a vincular estas unidades al presupuesto. Las existencias cambian cuando Bodega confirma la recepción.</p>
      <p>Compra: <strong>{compra?.text}</strong></p><p>Factura: {origen ? `${origen.numero} · ${origen.descripcion}` : lineaCompra?.text}</p><p>Presupuesto: {lineaPresupuesto?.text}</p>
      <p>Cantidad: <strong>{cantidad} {unidad}</strong></p>
      {!origen?.unidad && <p>Respaldo de unidad: {evidenciaUnidad}</p>}
      {inicial && <p>Motivo de corrección: {motivo}</p>}
    </div> : <form id="vinculo-form" onSubmit={revisar} className="space-y-3" noValidate>
      {inicial ? <p className="text-sm">Compra: <strong>{compra?.text}</strong></p> : <><Field label="Buscar compra" htmlFor="vinculo-buscar"><Input id="vinculo-buscar" className={controlClassName} value={buscar} placeholder="Proveedor o documento"
        onChange={e => { setBuscar(e.target.value); setPagina(1); setCompra(null); setLineaCompra(null) }} /></Field>
      {compras.error ? <ErrorState message="No pudimos consultar las compras." onRetry={compras.recargar} /> : <>
        <Field label="Compra registrada" htmlFor="vinculo-compra" required><Combobox id="vinculo-compra" etiqueta="Compra registrada" requerido placeholder="Selecciona una compra"
          valor={compra} buscar={opciones((compras.data?.items ?? []).map(c => ({ id: String(c.id), text: `${c.numeroDocumento} · ${c.proveedor}` })))}
          alCambiar={v => { setCompra(v); setLineaCompra(null); setVerificado(false) }} /></Field>
        {compras.data && compras.data.total > tamano && <Pagination page={compras.data.page} pageSize={compras.data.pageSize} total={compras.data.total} onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />}
      </>}</>}
      {compra && detalle.error && <ErrorState message="No pudimos abrir la compra." onRetry={detalle.recargar} />}
      {compra && detalleActual && <Field label="Línea de compra" htmlFor="vinculo-linea-compra" required><Combobox id="vinculo-linea-compra" etiqueta="Línea de compra" requerido disabled={Boolean(inicial)} placeholder="Selecciona una línea de inventario"
        valor={inicial && origen ? { id: String(origen.id), text: `${origen.numero} · ${origen.descripcion}` } : lineaCompra} buscar={opciones(detalleActual.lineas.filter(l => l.destino === 'inventario' && l.id).map(l => ({ id: String(l.id), text: `${l.numero} · ${l.descripcion}` })))}
        alCambiar={v => { setLineaCompra(v); setUnidad(detalleActual.lineas.find(l => String(l.id) === v?.id)?.unidad ?? ''); setVerificado(false) }} /></Field>}
      <Field label="Línea del presupuesto" htmlFor="vinculo-linea-presupuesto" required><Combobox id="vinculo-linea-presupuesto" etiqueta="Línea del presupuesto" requerido disabled={Boolean(inicial)} placeholder="Selecciona un producto"
        valor={lineaPresupuesto} buscar={opciones(destinos)} alCambiar={v => { setLineaPresupuesto(v); setVerificado(false) }} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cantidad a vincular" htmlFor="vinculo-cantidad" required><Input id="vinculo-cantidad" className={controlClassName} inputMode="decimal" value={cantidad} onChange={e => setCantidad(e.target.value)} /></Field>
        <Field label="Unidad comprobada" htmlFor="vinculo-unidad" required><Input id="vinculo-unidad" className={controlClassName} maxLength={60} readOnly={Boolean(inicial)} value={unidad} onChange={e => { setUnidad(e.target.value); setVerificado(false) }} /></Field>
      </div>
      {inicial && <p className="text-sm text-slate">La cantidad no puede ser menor que lo ya recibido. Usa cero para retirar una asignación sin recepción atribuida.</p>}
      {origen && !origen.unidad && <Field label="Respaldo de la unidad" htmlFor="vinculo-evidencia-unidad" required hint="Describe dónde comprobaste la unidad de esta línea.">
        <Input id="vinculo-evidencia-unidad" className={controlClassName} maxLength={500} value={evidenciaUnidad} onChange={e => setEvidenciaUnidad(e.target.value)} />
      </Field>}
      {inicial && <Field label="Motivo de la corrección" htmlFor="vinculo-motivo" required>
        <Textarea id="vinculo-motivo" className={`${controlClassName} resize-none overflow-y-auto`} rows={4} maxLength={500} value={motivo} onChange={e => setMotivo(e.target.value)} />
        <p className="text-xs text-slate">{500 - motivo.length}/500</p>
      </Field>}
      <label className="flex items-start gap-2 text-sm"><CheckboxInput checked={verificado} onChange={e => setVerificado(e.target.checked)} />Confirmo que el producto y la unidad corresponden a ambas líneas.</label>
    </form>}
    {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
  </FormDialog>
}
