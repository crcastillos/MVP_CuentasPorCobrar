import { useCallback, useState, type FormEvent } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { mensajeConflictoDte } from '../documents/conflictosDte'
import { ConsultaConflictoDte } from '../documents/ConsultaConflictoDte'
import { consultarFacturacion, registrarFacturacion, type DatosFiscales, type EstadoFacturacion } from '../../infrastructure/http/facturacion'
import { useClaveOperacion, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { DateInput } from '../ui/DateInput'
import { Money } from '../ui/Money'
import { ErrorState } from '../ui/States'
import { Input } from '@/presentation/shadcn/ui/input'
import { AsignarOrigenesFacturacion, resumenAsignacion, tipoAsignacion } from './AsignarOrigenesFacturacion'
import { DatosFiscalesDialog } from '../documents/components/DatosFiscalesDialog'
import { mostrarUnidadesDistribucion, unidadesDistribucion } from '../compras/distribucion'

const hoy = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/El_Salvador' }).format(new Date())
const horaHoy = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/El_Salvador', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date())

export function FacturacionPresupuesto({ id }: { id: number }) {
  const leer = useCallback(async (signal: AbortSignal) => { try { return await consultarFacturacion(id, signal) } catch (e) { if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return null; throw e } }, [id])
  const consulta = useLecturaFinanciera(leer)
  const [abierto, setAbierto] = useState(false), [mensaje, setMensaje] = useState('')
  if (consulta.error && !consulta.consultando) return <ErrorState message="No pudimos consultar la facturación del presupuesto." onRetry={consulta.recargar} />
  if (!consulta.data) return null
  const estado = consulta.data
  return <Card className="space-y-2 p-4 sm:p-5"><h2 className="font-semibold">Facturación</h2>
    {estado.puedeFacturar ? <><p className="text-sm text-slate">Revisa los datos y las existencias antes de registrar la venta.</p><Button variant="secondary" onClick={() => setAbierto(true)}>Generar documento</Button></> : estado.motivo && <p className="text-sm text-slate">{estado.motivo}</p>}
    {mensaje && <p role="status" className="text-sm text-success">{mensaje}</p>}
    {abierto && <RegistrarDocumento estado={estado} cerrar={() => setAbierto(false)} guardado={pendiente => { setAbierto(false); setMensaje(pendiente ? 'Venta registrada. Los datos fiscales están pendientes.' : 'Venta registrada. Datos fiscales registrados.'); consulta.recargar() }} />}
  </Card>
}

export function RegistrarDocumento({ estado: inicial, cerrar, guardado }: { estado: EstadoFacturacion; cerrar: () => void; guardado: (pendiente: boolean, documentoId: number) => void }) {
  const [estado, setEstado] = useState(inicial)
  const [fecha, setFecha] = useState(hoy), [hora, setHora] = useState(horaHoy), [condicion, setCondicion] = useState<'1' | '2'>('1'), [vencimiento, setVencimiento] = useState('')
  const [descargos, setDescargos] = useState<Record<string, string>>({})
  const [selectorLinea, setSelectorLinea] = useState<number | null>(null)
  const lineaSeleccionada = estado.lineas.find(l => l.lineaId === selectorLinea)
  const [fiscales, setFiscales] = useState<DatosFiscales>(), [dialogo, setDialogo] = useState(false), [modo, setModo] = useState<'pendiente' | 'completo'>('pendiente')
  const [revisando, setRevisando] = useState(false), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false), [incierto, setIncierto] = useState(false), [conflicto, setConflicto] = useState(false)
  const clave = useClaveOperacion()
  const [consultaFiscal, setConsultaFiscal] = useState(false)
  function sugerir() {
    const resultado: Record<string, string> = {}
    const usados = new Map<number, bigint>()
    const lineas = estado.lineas.filter(l => l.requiereDescargo)
    for (const fase of ['bajoPedido', 'restante'] as const) for (const linea of lineas) {
      const total = unidadesDistribucion(linea.cantidad ?? ''), vinculada = unidadesDistribucion(linea.cantidadBajoPedido)
      if (total === null || vinculada === null) continue
      const yaAsignada = linea.origenes.reduce((suma, origen) => suma + (unidadesDistribucion(resultado[`${linea.lineaId}:${origen.ingresoLineaId}`] ?? '0') ?? 0n), 0n)
      let falta = (fase === 'bajoPedido' ? vinculada : total) - yaAsignada
      for (const origen of linea.origenes) {
        if (origen.caducidad && origen.caducidad < hoy() || origen.unidad !== linea.unidadCodigo || falta <= 0n) continue
        const disponible = unidadesDistribucion(origen.disponible), atribuido = unidadesDistribucion(origen.disponibleBajoPedido)
        if (disponible === null || atribuido === null) continue
        const restante = disponible - (usados.get(origen.ingresoLineaId) ?? 0n)
        const limite = fase === 'bajoPedido' && atribuido < restante ? atribuido : restante
        if (limite <= 0n) continue
        const asignar = limite < falta ? limite : falta
        if (origen.serie && asignar !== 10000n) continue
        const llave = `${linea.lineaId}:${origen.ingresoLineaId}`
        resultado[llave] = mostrarUnidadesDistribucion((unidadesDistribucion(resultado[llave] ?? '0') ?? 0n) + asignar)
        usados.set(origen.ingresoLineaId, (usados.get(origen.ingresoLineaId) ?? 0n) + asignar)
        falta -= asignar
      }
    }
    setDescargos(resultado); setError('')
  }
  function revisar(e: FormEvent) {
    e.preventDefault()
    if (!fecha || !/^\d{2}:\d{2}:\d{2}$/.test(hora)) return setError('Revisa la fecha y hora de emisión.')
    if (condicion === '2' && !vencimiento) return setError('Indica el vencimiento del crédito.')
    if (estado.lineas.some(l => l.cantidad !== null && !l.unidadCodigo)) return setError('Hay una unidad sin verificar. Revisa el producto antes de facturar.')
    const usados = new Map<number, bigint>()
    for (const linea of estado.lineas.filter(l => l.requiereDescargo)) {
      let suma = 0n
      let vinculada = 0n
      for (const origen of linea.origenes) {
        const valor = descargos[`${linea.lineaId}:${origen.ingresoLineaId}`]
        if (!valor) continue
        const n = unidadesDistribucion(valor), limite = unidadesDistribucion(origen.disponible)
        if (n === null || n <= 0n || limite === null || n > limite || (origen.caducidad && origen.caducidad < hoy()) || (origen.unidad !== linea.unidadCodigo) || (origen.serie && n !== 10000n)) return setError(`Revisa las cantidades, unidades y series disponibles de ${linea.nombre}.`)
        const acumulado = (usados.get(origen.ingresoLineaId) ?? 0n) + n
        if (acumulado > limite) return setError('La selección supera las existencias disponibles para un origen compartido.')
        usados.set(origen.ingresoLineaId, acumulado)
        const atribuida = unidadesDistribucion(origen.disponibleBajoPedido)
        if (atribuida === null) return setError('No pudimos comprobar las existencias bajo pedido. Actualiza los datos.')
        vinculada += n < atribuida ? n : atribuida
        suma += n
      }
      if (suma !== unidadesDistribucion(linea.cantidad ?? '')) return setError(`Distribuye la cantidad completa de ${linea.nombre} entre las existencias disponibles.`)
      const requerida = unidadesDistribucion(linea.cantidadBajoPedido)
      if (requerida === null || vinculada < requerida) return setError(`Selecciona las existencias recibidas bajo pedido para ${linea.nombre}.`)
    }
    if (modo === 'completo' && !fiscales) return setError('Ingresa los datos fiscales o selecciona que están pendientes.')
    setError(''); setRevisando(true)
  }
  async function guardar() {
    if (ocupado || conflicto) return
    const captura = { revision: estado.revision, modo, fechaEmision: fecha, horaEmision: hora, condicionOperacion: condicion === '1' ? 1 as const : 2 as const, vencimiento: condicion === '2' ? vencimiento : null,
      descargos: estado.lineas.flatMap(l => l.origenes.flatMap(o => { const cantidad = descargos[`${l.lineaId}:${o.ingresoLineaId}`]; return cantidad ? [{ lineaId: l.lineaId, ingresoLineaId: o.ingresoLineaId, cantidad }] : [] })),
      datosFiscales: modo === 'completo' ? fiscales ?? null : null }
    setOcupado(true); setError(''); setConsultaFiscal(false)
    try { const respuesta = await registrarFacturacion(estado.presupuestoId, { ...captura, clave: clave(captura) }); guardado(respuesta.estadoFiscal === 'pendiente', respuesta.documentoId) }
    catch (e) { if (e instanceof ApiError && e.status === 409) { const mensaje = mensajeConflictoDte(e); setConsultaFiscal(Boolean(mensaje)); setConflicto(true); setError(mensaje ?? 'El presupuesto, los datos fiscales o las existencias cambiaron. Conserva esta captura y revisa los datos actuales antes de continuar.') } else if (e instanceof ApiError && e.status < 500) { setRevisando(false); setError(mensajeConflictoDte(e) ?? e.message) } else { setIncierto(true); setError('No pudimos confirmar el registro. Vuelve a intentar con estos mismos datos.') } }
    finally { setOcupado(false) }
  }
  return <><FormDialog open suspended={selectorLinea !== null} title="Generar documento" subtitle={`${estado.cliente} · DTE-${estado.tipoDte}`} onClose={cerrar} saving={ocupado} size="lg" footer={revisando ? <><Button type="button" variant="secondary" disabled={ocupado || incierto} onClick={() => setRevisando(false)}>Volver a editar</Button><Button type="button" disabled={ocupado || conflicto} onClick={() => void guardar()}>{incierto ? 'Volver a intentar' : 'Confirmar venta'}</Button></> : <><Button type="button" variant="secondary" onClick={cerrar}>Cancelar</Button><Button type="submit" form="facturacion-form">Revisar venta</Button></>}>
    {revisando ? <div className="space-y-2"><h3 className="font-semibold">Revisa la venta</h3><p>{estado.cliente} · DTE-{estado.tipoDte} · <Money value={estado.total} moneda="USD" /></p><p>{modo === 'pendiente' ? 'Datos fiscales pendientes. No podrás descargar ni imprimir el documento hasta completarlos.' : 'Datos fiscales proporcionados.'}</p><p>Al confirmar se registra la venta y el descargo de inventario correspondiente.</p></div> : <form id="facturacion-form" className="space-y-4" noValidate onSubmit={revisar}>
      <div className="grid gap-3 sm:grid-cols-2"><Field label="Fecha de emisión" htmlFor="factura-fecha" required><DateInput id="factura-fecha" value={fecha} onChange={e => setFecha(e.target.value)} /></Field><Field label="Hora de emisión" htmlFor="factura-hora" required><Input id="factura-hora" type="time" step="1" value={hora} onChange={e => setHora(e.target.value)} /></Field><Field label="Condición de operación" htmlFor="factura-condicion" required><select id="factura-condicion" className="w-full rounded-lg border border-line p-2" value={condicion} onChange={e => setCondicion(e.target.value as '1' | '2')}><option value="1">Contado</option><option value="2">Crédito</option></select></Field>{condicion === '2' && <Field label="Vencimiento" htmlFor="factura-vencimiento" required><DateInput id="factura-vencimiento" value={vencimiento} onChange={e => setVencimiento(e.target.value)} /></Field>}</div>
      <fieldset className="space-y-3">
        <legend className="font-semibold">Unidades y existencias</legend>
        <p className="text-sm text-slate">Asigna las existencias de cada línea antes de revisar la venta.</p>
        <Button type="button" variant="secondary" size="sm" onClick={sugerir}>Sugerir existencias PEPS</Button>
        {estado.lineas.filter(l => l.cantidad !== null).map(l => {
          const resumen = resumenAsignacion(l, descargos)
          return <div key={l.lineaId} className="space-y-2 rounded-lg border border-line p-3">
            <p className="font-semibold">{l.nombre} · {l.cantidad}</p>
            <p className="text-sm text-slate">Unidad: {l.unidadCodigo ? `(${l.unidadCodigo}) ${l.unidadNombre ?? ''}` : 'Sin verificar'}</p>
            {l.requiereDescargo && <>
              <p role="status" className="text-sm tabular-nums">Asignadas {mostrarUnidadesDistribucion(resumen.asignado)} de {mostrarUnidadesDistribucion(resumen.requerido)} · Faltan {mostrarUnidadesDistribucion(resumen.faltante)}</p>
              {(unidadesDistribucion(l.cantidadBajoPedido) ?? 0n) > 0n && <p className="text-sm text-slate">Bajo pedido: {l.cantidadBajoPedido}</p>}
              <Button type="button" variant="secondary" onClick={() => setSelectorLinea(l.lineaId)}>
                {tipoAsignacion(l) === 'series' ? 'Asignar series' : tipoAsignacion(l) === 'lotes' ? 'Asignar lotes' : 'Asignar existencias'}
              </Button>
            </>}
          </div>
        })}
      </fieldset>
      <fieldset className="space-y-2"><legend className="font-semibold">¿Ya tienes el código de generación, número de control y sello de recepción?</legend><label className="flex gap-2"><input type="radio" name="modo-fiscal" checked={modo === 'pendiente'} onChange={() => setModo('pendiente')} /> No, completarlos después</label><label className="flex gap-2"><input type="radio" name="modo-fiscal" checked={modo === 'completo'} onChange={() => { setModo('completo'); setDialogo(true) }} /> Sí, ingresarlos ahora</label>{modo === 'completo' && <Button type="button" variant="secondary" onClick={() => setDialogo(true)}>{fiscales ? 'Revisar datos fiscales' : 'Ingresar datos fiscales'}</Button>}</fieldset>
    </form>}{error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
  {conflicto && <Button type="button" variant="secondary" disabled={ocupado} onClick={async () => { setOcupado(true); try { const actual = await consultarFacturacion(estado.presupuestoId, AbortSignal.timeout(15000)); setEstado(actual); if (!actual.puedeFacturar) { setError(actual.motivo ?? 'Esta venta ya no se puede registrar.'); return } setConflicto(false); setRevisando(false); setError('Revisa las existencias y unidades actualizadas. Tu captura se conserva.') } catch { setError('No pudimos actualizar los datos. Intenta de nuevo.') } finally { setOcupado(false) } }}>Consultar datos actuales</Button>}
  {consultaFiscal && <ConsultaConflictoDte />}
  </FormDialog>{lineaSeleccionada && <AsignarOrigenesFacturacion key={lineaSeleccionada.lineaId} linea={lineaSeleccionada} valores={descargos} cancelar={() => setSelectorLinea(null)} aplicar={v => { setDescargos(v); setSelectorLinea(null); setError('') }} />}{dialogo && <DatosFiscalesDialog inicial={fiscales ? { ...fiscales, selloRecepcion: fiscales.selloRecibido } : undefined} cerrar={() => setDialogo(false)} confirmar={d => { setFiscales({ codigoGeneracion: d.codigoGeneracion, numeroControl: d.numeroControl, selloRecibido: d.selloRecepcion }); setDialogo(false) }} />}</>
}
