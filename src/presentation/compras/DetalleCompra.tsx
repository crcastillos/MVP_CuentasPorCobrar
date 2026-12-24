import { useCallback, useEffect, useRef, useState } from 'react'
import { consultarCompra, consultarEdicionCompra, type EstadoEdicionCompra, type LineaCompra, type ResumenCompra } from '../../infrastructure/http/compras'
import { consultarConciliaciones, type ConciliacionesCompra } from '../../infrastructure/http/inventario'
import { ApiError } from '../../infrastructure/http/client'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { PageHeader } from '../ui/Layout'
import { FichaResumen } from '../ui/FichaResumen'
import { Money } from '../ui/Money'
import { formatMoney } from '../../shared/format'
import { ErrorState, LoadingState } from '../ui/States'
import { DatosCompra, DestinoLinea, EstadoRecepcion, OrigenCompra, RecepcionCompra } from './compraUi'
import { EditorCompra } from './EditorCompra'
import { bloqueoCambioDestino, datosRecepcion, fechaCompra, unidadCompra } from './formatCompra'
import { RecepcionHistorica } from './RecepcionHistorica'
import { condicionesOperacion } from '../../infrastructure/catalogs'

export function DetalleCompra({ id, volver, recibir, verCuenta, alEditar }: {
  id: number; volver: () => void; recibir?: (compraId: number) => void; verCuenta?: (compraId: number) => void; alEditar?: () => void
}) {
  const leer = useCallback((signal: AbortSignal) => consultarCompra(id, signal), [id])
  const consulta = useLecturaFinanciera(leer)
  const leerEdicion = useCallback(async (signal: AbortSignal) => {
    try { return await consultarEdicionCompra(id, signal) }
    catch (causa) {
      if (causa instanceof ApiError && (causa.status === 403 || causa.status === 404)) return null
      throw causa
    }
  }, [id])
  const edicion = useLecturaFinanciera(leerEdicion)
  const [editor, setEditor] = useState<{ lineaId?: number; compra: ResumenCompra; estado: EstadoEdicionCompra }>()
  const [abriendo, setAbriendo] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [revisionRecepcion, setRevisionRecepcion] = useState(0)
  const aviso = useRef<HTMLParagraphElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  useEffect(() => { titulo.current?.focus() }, [])
  const compra = consulta.data
  const disponible = !edicion.consultando && !edicion.error && !consulta.consultando ? edicion.data ?? undefined : undefined
  const inventario = compra?.lineas.filter(l => l.destino === 'inventario') ?? []
  const hayRecepcion = inventario.length > 0 || Boolean(compra?.recepciones?.length)
  const leerConciliaciones = useCallback(async (signal: AbortSignal) => {
    try { return await consultarConciliaciones(id, signal) }
    catch (causa) {
      if (causa instanceof ApiError && causa.status === 403) return null
      throw causa
    }
  }, [id])
  const conciliaciones = useLecturaFinanciera(hayRecepcion ? leerConciliaciones : null)
  const puedeRecibir = Boolean(recibir && hayRecepcion && conciliaciones.data && !conciliaciones.consultando
    && conciliaciones.data.candidatos.length === 0
    && (compra?.estadoRecepcion === 'por_recibir' || compra?.estadoRecepcion === 'parcial'))
  const puedeEditar = Boolean(disponible?.puedeEditarDocumento || disponible?.puedeEditarObservacion)
  function refrescar() {
    consulta.recargar()
    edicion.recargar()
    conciliaciones.recargar()
  }

  async function abrirDocumento() {
    if (abriendo || !disponible) return
    setAbriendo(true)
    setMensaje('')
    try {
      const signal = AbortSignal.timeout(15000)
      const actual = await consultarCompra(id, signal)
      const permisos = await consultarEdicionCompra(id, signal)
      if (permisos.revision === disponible.revision) setEditor({ compra: actual, estado: permisos })
      else {
        setMensaje('La compra cambió. Actualizamos sus datos y permisos. Vuelve a abrir la edición.')
        refrescar()
      }
    } catch {
      setMensaje('No pudimos abrir la edición de la compra. Vuelve a intentarlo.')
    } finally { setAbriendo(false) }
  }

  return <section className="space-y-4">
    <PageHeader title="Ver compra" titleRef={titulo} actions={
      <Button variant="secondary" onClick={volver}>Volver al registro de compras</Button>
    } />
    <p role="status" tabIndex={-1} ref={aviso} className={mensaje ? 'rounded-lg border border-success-line bg-success-soft p-3 text-sm text-success' : 'sr-only'}>{mensaje}</p>
    {compra ? <>
        <FichaResumen tono={datosRecepcion(compra.estadoRecepcion).tono}
          insignias={<><RecepcionCompra estado={compra.estadoRecepcion} /><OrigenCompra manual={compra.origen === 'manual'} /></>}
          titulo={compra.proveedor ?? 'Sin proveedor'} etiquetaCifra="Total documentado"
          cifra={formatMoney(compra.datos.totalExacto ?? compra.datos.total, compra.datos.moneda)}
          etiquetaAcciones="Acciones de la compra" acciones={puedeRecibir || puedeEditar ? <>
            {puedeRecibir && <Button onClick={() => recibir?.(id)}>Registrar recepción</Button>}
            {puedeEditar && <Button variant={puedeRecibir ? 'secondary' : 'primary'} aria-disabled={abriendo || undefined}
              onClick={() => void abrirDocumento()}>{abriendo ? 'Abriendo edición…' : 'Editar compra'}</Button>}
          </> : undefined}>
          {datosRecepcion(compra.estadoRecepcion).paso}
        </FichaResumen>
        <CabeceraCompra compra={compra} />
        {verCuenta && compra.datos.ambiente !== '00' && <Button variant="secondary" onClick={() => verCuenta(id)}>Ver cuenta por pagar</Button>}
        {consulta.error && <ErrorState message="No pudimos recargar la compra." onRetry={refrescar} />}
        {disponible?.observacion && <Card className="space-y-1 p-4">
          <h2 className="font-semibold">Observación interna</h2><p className="text-sm whitespace-pre-wrap wrap-anywhere">{disponible.observacion}</p>
        </Card>}
        {disponible?.motivoBloqueoDocumento && compra.origen === 'manual' &&
          <p className="text-sm text-slate">Los datos de la factura están protegidos. Consulta el motivo junto a la línea bloqueada.</p>}
        {edicion.error && <ErrorState message="No pudimos consultar qué líneas se pueden editar." onRetry={edicion.recargar} />}
        <LineasCompra compra={compra} edicion={disponible} editar={lineaId => {
          if (disponible) setEditor({ lineaId, compra, estado: disponible })
        }} />
        <RecepcionCompraDetalle key={revisionRecepcion} compra={compra} id={id} consulta={conciliaciones} hayRecepcion={hayRecepcion} refrescar={refrescar} />
        {disponible && disponible.historial.length > 0 && <Card className="space-y-3 p-4">
          <h2 className="font-semibold">Historial de edición</h2>
          <ul className="divide-y divide-line">
            {disponible.historial.map(registro => <li key={registro.id} className="space-y-1 py-2 text-sm wrap-anywhere">
              <p className="font-semibold">{registro.motivo}</p>
              <p className="text-slate">{registro.actor} · {new Date(registro.fecha).toLocaleString('es-SV', { timeZone: 'America/El_Salvador' })}</p>
              {registro.compensaciones?.length > 0 && <p className="text-slate">Salida por cambio de destino registrada en Kardex.</p>}
            </li>)}
          </ul>
        </Card>}
        {editor && <EditorCompra key={editor.lineaId ?? 'documento'} compraId={id} base={editor.compra} estado={editor.estado}
          lineaId={editor.lineaId} cerrar={() => setEditor(undefined)} actualizado={refrescar} guardado={texto => {
            setEditor(undefined)
            setMensaje(texto)
            refrescar()
            alEditar?.()
            setRevisionRecepcion(x => x + 1)
            requestAnimationFrame(() => aviso.current?.focus())
          }} />}
      </> : consulta.error ? <ErrorState message="No pudimos abrir la compra." onRetry={refrescar} />
        : <LoadingState label="Cargando compra…" />}
  </section>
}

function CabeceraCompra({ compra }: { compra: ResumenCompra }) {
  const { datos } = compra
  const manual = compra.origen === 'manual'
  const campos: Parameters<typeof DatosCompra>[0]['campos'] = [
    ['Empresa receptora', compra.empresa],
    ['Documento', manual ? compra.tipo : 'DTE-' + compra.tipo + (compra.version ? ' v' + compra.version : '')],
    ['Número completo', compra.numeroDocumento ?? datos.numeroControl],
    ['Fecha de emisión', fechaCompra(datos.fechaEmision)],
    ['Condición documentada', condicionesOperacion.find(c => c.codigo === (compra.condicionDocumentada ?? datos.condicionDocumentada))?.nombre ?? 'No indicada'],
  ]
  if (datos.codigoGeneracion) campos.push(['Código de generación', datos.codigoGeneracion.toUpperCase()])
  if (datos.ambiente) campos.push(['Ambiente', datos.ambiente === '00' ? 'Pruebas' : 'Producción'])
  if (compra.seriePeriodo) campos.push(['Serie o período', compra.seriePeriodo])
  const ajustes = [
    ['Impuestos', compra.impuestosExactos ?? compra.impuestos],
    ['Descuentos', compra.descuentosExactos ?? compra.descuentos],
    ['Cargos', compra.cargosExactos ?? compra.cargos],
  ] as const
  for (const [etiqueta, valor] of ajustes) {
    if (valor != null) campos.push([etiqueta, <Money key={etiqueta} value={valor} moneda={datos.moneda} />])
  }
  return <Card className="space-y-3 p-4"><h2 className="font-semibold">Datos del documento</h2><DatosCompra campos={campos} /></Card>
}

function LineasCompra({ compra, edicion, editar }: {
  compra: ResumenCompra; edicion?: EstadoEdicionCompra; editar: (lineaId: number) => void
}) {
  const permisos = new Map(edicion?.lineas.map(l => [l.id, l]))
  return <Card className="space-y-3 p-4">
    <h2 className="font-semibold">Líneas de la compra</h2>
    {!compra.lineas.length ? <p className="text-sm text-slate">Esta compra no tiene líneas clasificadas.</p>
      : <ul className="divide-y divide-line">
        {compra.lineas.map(l => {
          const importe = l.importeExacto ?? l.importe
          const permiso = l.id == null ? undefined : permisos.get(l.id)
          const motivoId = 'bloqueo-destino-' + l.numero
          const bloqueada = permiso?.estado === 'bloqueada'
          const motivo = bloqueada && permiso ? bloqueoCambioDestino(permiso) : permiso?.estado === 'requiere_compensacion'
            ? 'La línea ya tiene una recepción. Revisa la salida de inventario antes de confirmar.' : undefined
          return <li key={l.numero} className="grid gap-3 py-3 text-sm lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <div className="min-w-0 wrap-anywhere"><p className="font-semibold">{l.numero}. {l.descripcion}</p>
              <p className="text-slate">{l.cantidad} · {unidadCompra(l.unidad)}</p>
              {importe != null && <p className="font-semibold"><Money value={importe} moneda={compra.datos.moneda} /></p>}
              {Boolean(l.asignaciones?.length) && <div className="mt-2 space-y-1 text-slate">
                <p className="font-semibold text-navy">Compra bajo pedido</p>
                {l.asignaciones?.map(a => <p key={a.id}>Presupuesto {a.referencia} · Versión {a.numeroVersion}: asignado {a.cantidad} {a.unidad}, recibido {a.recibida}, pendiente físico {a.pendiente}.</p>)}
                {l.general && <p>Inventario general: {l.general.cantidad} · Recibido {l.general.recibida} · Pendiente físico {l.general.pendiente}.</p>}
                <p>La distribución no reserva existencias.</p>
              </div>}
            </div>
            <div className="space-y-1"><p className="text-xs font-semibold text-slate">Destino</p><DestinoLinea destino={l.destino} /></div>
            {permiso && <div className="min-w-0 space-y-2">
              {bloqueada && <EstadoRecepcion texto="Cambio bloqueado" tono="danger" />}
              {motivo && <p id={motivoId} className="text-sm text-slate wrap-anywhere">{motivo}</p>}
              <Button size="sm" variant="secondary" disabled={bloqueada || !edicion?.editable} aria-label={'Cambiar destino de la línea ' + l.numero}
                aria-describedby={motivo ? motivoId : undefined} onClick={() => editar(permiso.id)}>Cambiar destino</Button>
            </div>}
          </li>
        })}
      </ul>}
  </Card>
}

export function SaldoLinea({ linea }: { linea: LineaCompra }) {
  return <dl className="grid grid-cols-3 gap-2 text-sm tabular-nums">
    {[['Comprada', linea.cantidad], ['Ya recibida', linea.recibida], ['Pendiente', linea.pendiente]].map(([label, valor]) => <div key={label}>
      <dt className="text-xs font-semibold text-slate">{label}</dt>
      <dd className="font-semibold">{valor ?? '—'}</dd>
    </div>)}
  </dl>
}

function RecepcionCompraDetalle({ compra, id, consulta, hayRecepcion, refrescar }: {
  compra: ResumenCompra; id: number; consulta: ReturnType<typeof useLecturaFinanciera<ConciliacionesCompra | null>>
  hayRecepcion: boolean; refrescar: () => void
}) {
  const inventario = compra.lineas.filter(l => l.destino === 'inventario')

  return <Card className="space-y-4 p-4" ariaLabelledby="detalle-recepcion">
    <h2 id="detalle-recepcion" className="font-semibold">Recepción</h2>
    {!hayRecepcion && <p className="text-sm text-slate">{datosRecepcion(compra.estadoRecepcion).paso}</p>}
    {hayRecepcion && <>
      {inventario.length > 0 && <ul className="divide-y divide-line rounded-lg border border-line">
        {inventario.map(l => <li key={l.numero} className="grid gap-3 p-3 sm:grid-cols-2">
          <div className="min-w-0 text-sm wrap-anywhere">
            <p className="font-semibold">{l.numero}. {l.descripcion}</p><p className="text-slate">{unidadCompra(l.unidad)}</p>
          </div>
          <SaldoLinea linea={l} />
        </li>)}
      </ul>}
      {consulta.consultando && !consulta.data ? <LoadingState label="Consultando recepciones…" />
        : consulta.error ? <ErrorState message="No pudimos consultar los ingresos de esta compra." onRetry={consulta.recargar} />
          : consulta.data === null ? <p className="text-sm text-slate">El permiso de Inventario permite revisar los ingresos de esta compra.</p> : null}
      {consulta.data && <RecepcionHistorica id={id} datos={consulta.data} lineas={inventario}
        respaldo={{ tipo: compra.tipo, numero: compra.numeroDocumento ?? compra.datos.numeroControl, serie: compra.seriePeriodo }} refrescar={refrescar} />}
    </>}
  </Card>
}
