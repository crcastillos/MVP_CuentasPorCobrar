import { AjustesRetorno } from './AjustesRetorno'
import { EntregaContextual } from '../inventario/EntregaContextual'
import { useCallback, useId, useState, type FormEvent, type ReactNode } from 'react'
import { horaCapturada } from '../../domain/payments/fechaCobro'
import {
  anularCobro, corregirRetencion, listarAuditoria, listarCobros, listarNotas, mutarNota, notaCredito,
  previsualizarRetencion, registrarRetencion, resumenFinanciero, retencionDocumento,
  type Cobro, type Pagina, type ResumenFinanciero, type ResultadoFinanciero, type RetencionConsulta,
} from '../../infrastructure/http/cobros'
import { Pagination } from '../documents/components/Pagination'
import { Button } from '../ui/Button'
import { Badge, Card } from '../ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { FichaResumen } from '../ui/FichaResumen'
import { InsigniaCobro } from '../documents/components/InsigniaCobro'
import { pasoCobro } from '../documents/components/estadoCobro'
import { BarraListado, ListadoRegistros } from '../ui/ListadoRegistros'
import { campoListado } from '../ui/listadoOpciones'
import { Field } from '../ui/Field'
import { AlertIcon, CashIcon, EditIcon } from '../ui/Icons'
import { FormDialog } from '../ui/FormDialog'
import { CobroDialog } from './CobroDialog'
import { AnticipoCuentaDialog, type ModoAnticipo } from './AnticipoCuentaDialog'
import { Money } from '../ui/Money'
import { RetencionCampos } from './RetencionCampos'
import {
  centavos, confirmarCambio, confirmarConMotivo, controlFinanciero, esConflicto, importeSeleccionado,
  mensajeError, monto, notificarFinanzas, seleccionVacia, useClaveOperacion, useLecturaFinanciera,
} from './finanzasUi'
import { SelectInput } from '../ui/SelectInput'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { Plegable } from '../ui/Plegable'

const estados = { PENDIENTE: 'Pendiente', PARCIAL: 'Parcialmente pagado', LIQUIDADO: 'Liquidado' }
const estadosNota = { PENDIENTE: 'Pendiente de aplicación', APLICADA: 'Aplicada', RETIRADA: 'Retirada' }
const operaciones: Record<string, string> = {
  crearCobro: 'Cobro registrado', editarCobro: 'Cobro actualizado', anularCobro: 'Cobro anulado',
  registrarRetencion: 'Retención de renta registrada',
  corregirRetencion: 'Retención corregida', aplicarNota: 'Nota aplicada', retirarNota: 'Aplicación retirada',
  restaurarModuloDeVentas: 'Documento restaurado al módulo de ventas',
}

export function CuentasPorCobrarPanel({ id, cliente, tipo, condicion, vencimiento, asignar, soloConsulta = false, puedeGestionarAnticipo = false, puedeVerEntrega = false, onCambio }: {
  id: number
  cliente?: string
  tipo: string
  condicion?: string | null
  vencimiento?: string | null
  asignar?: () => void
  soloConsulta?: boolean
  puedeGestionarAnticipo?: boolean
  puedeVerEntrega?: boolean
  onCambio?: () => void
}) {
  if (tipo === '05') {
    return <div className="space-y-4"><Card className="p-4 sm:p-5"><AplicacionNota notaId={id} alCambiar={onCambio} /></Card><RespaldosDevolucion documentoId={id} /></div>
  }
  if (tipo !== '01' && tipo !== '03') return null
  return <VentaFinanciera id={id} cliente={cliente} tipo={tipo} condicion={condicion} vencimiento={vencimiento}
    asignar={asignar} soloConsulta={soloConsulta} puedeGestionarAnticipo={puedeGestionarAnticipo} puedeVerEntrega={puedeVerEntrega} onCambio={onCambio} />
}

type Tab = 'cobros' | 'notas' | 'auditoria'
type ModoRetencion = 'registrar' | 'gestionar'

function VentaFinanciera({ id, cliente, tipo, condicion, vencimiento, asignar, soloConsulta, puedeGestionarAnticipo, puedeVerEntrega, onCambio }: {
  id: number; cliente?: string; tipo: string; condicion?: string | null; vencimiento?: string | null; asignar?: () => void
  soloConsulta: boolean; puedeGestionarAnticipo: boolean; puedeVerEntrega: boolean; onCambio?: () => void
}) {
  const leerResumen = useCallback((signal: AbortSignal) => resumenFinanciero(id, signal), [id])
  const resumen = useLecturaFinanciera(leerResumen, `${condicion ?? ''}:${vencimiento ?? ''}`)
  const [tab, setTab] = useState<Tab | null>(soloConsulta ? 'cobros' : null)
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(10)
  const [buscar, setBuscar] = useState('')
  const [estado, setEstado] = useState('')
  const filtroId = useId()
  const leerCobros = useCallback((signal: AbortSignal) => listarCobros(id, page, size, signal, { buscar, estado }), [id, page, size, buscar, estado])
  const leerNotas = useCallback((signal: AbortSignal) => listarNotas(id, page, size, signal, { buscar, estado }), [id, page, size, buscar, estado])
  const leerAuditoria = useCallback((signal: AbortSignal) => listarAuditoria(id, page, size, signal, { buscar, estado }), [id, page, size, buscar, estado])
  const cobros = useLecturaFinanciera(tab === 'cobros' ? leerCobros : null)
  const notas = useLecturaFinanciera(tab === 'notas' ? leerNotas : null)
  const auditoria = useLecturaFinanciera(tab === 'auditoria' ? leerAuditoria : null)
  const leerVinculo = useCallback((signal: AbortSignal) =>
    listarAuditoria(id, 1, 100, signal, { buscar: '', estado: 'vincularAnticipoHistorico' }), [id])
  const vinculos = useLecturaFinanciera(resumen.data?.anticipo?.estado === 'aplicado' ? leerVinculo : null)
  const [editor, setEditor] = useState<Cobro | 'nuevo' | null>(null)
  const [modoAnticipo, setModoAnticipo] = useState<ModoAnticipo | null>(null)
  const [modoRetencion, setModoRetencion] = useState<ModoRetencion | null>(null)
  const [notaAbierta, setNotaAbierta] = useState<number | null>(null)
  const [anulando, setAnulando] = useState(false)
  const clave = useClaveOperacion()

  function seleccionar(pestana: Tab) {
    setPage(1)
    setBuscar('')
    setEstado('')
    setTab(tab === pestana ? null : pestana)
  }

  function recargar() {
    resumen.recargar()
    cobros.recargar()
    notas.recargar()
    auditoria.recargar()
  }

  function guardado(resultado: ResultadoFinanciero) {
    setEditor(null)
    setModoAnticipo(null)
    setModoRetencion(null)
    recargar()
    onCambio?.()
    notificarFinanzas(resultado.repetido ? 'La operación ya estaba guardada. Se actualizó el resumen.'
      : `Saldo pendiente ${monto(resultado.resumen.saldo, resultado.resumen.moneda)}.`)
  }

  const info = resumen.data
  if (!info) return <Card className="p-4"><Lectura mensaje={resumen.error} reintentar={resumen.recargar} /></Card>
  const { moneda } = info

  async function anular(cobro: Cobro, venta: ResumenFinanciero) {
    if (anulando) return
    setAnulando(true)
    try {
      const despues = (centavos(venta.saldo) + centavos(cobro.importe)) / 100
      const motivo = await confirmarConMotivo('Anular cobro',
        `Se anulará el cobro de ${monto(cobro.importe, moneda)}. Saldo resultante ${monto(despues, moneda)}.`, 'Anular cobro')
      if (!motivo) return
      const datos = { cobroId: cobro.id, revision: venta.revision, motivo }
      guardado(await anularCobro(id, cobro.id, venta.revision, clave(datos), motivo))
    } catch (error) {
      if (esConflicto(error)) recargar()
      notificarFinanzas(mensajeError(error), 'error')
    } finally {
      setAnulando(false)
    }
  }

  const pagina = <T,>(datos: Pagina<T>) => (
    <Pagination page={datos.page} pageSize={datos.pageSize} total={datos.total}
      onPageChange={setPage} onPageSizeChange={(nuevo) => { setSize(nuevo); setPage(1) }} />
  )

  const paso = pasoCobro({ saldo: info.saldo, condicionPago: info.condicionPago,
    fechaVencimiento: info.fechaVencimiento, vencido: info.vencido })
  const consultaInvalida = Boolean(info.dteInvalidado)
  const gestionaRetencion = !soloConsulta && !consultaInvalida && (info.tieneRetencion || info.saldo > 0)
  const anticipo = info.anticipo
  const estadoAnticipo = anticipo?.estado.replace(/[_\s-]/g, '').toLowerCase()
  const vinculoHistorico = Boolean(anticipo?.cobroId && vinculos.data?.items.some(evento => {
    const despues = evento.despues as { cobro?: { id?: number }; Cobro?: { id?: number } } | null
    return (despues?.cobro?.id ?? despues?.Cobro?.id) === anticipo.cobroId
  }))

  return (
    <div className="space-y-4">
    {puedeVerEntrega && info.ventaId != null && <EntregaContextual ventaId={info.ventaId} />}
    <RespaldosDevolucion documentoId={id} permitirInvalidar={puedeGestionarAnticipo && !soloConsulta && !consultaInvalida} alInvalidar={recargar} />
    {consultaInvalida && <div role="status" className="rounded-lg bg-warning-soft p-3 text-sm text-warning">
      DTE invalidado. El saldo histórico se conserva para consulta y queda fuera de la cartera operativa.
      {info.saldoPorConciliar != null && <p className="mt-1 tabular-nums">Saldo por conciliar {moneda} {info.saldoPorConciliar}</p>}
    </div>}
    <AjustesRetorno documentoId={id} revision={info.revision} moneda={moneda} permitido={!soloConsulta && !consultaInvalida} actualizado={recargar} />
          <FichaResumen tono={paso.tono} titulo={cliente ?? 'Cuenta por cobrar'}
      etiquetaCifra={soloConsulta ? 'Saldo a la fecha' : 'Saldo pendiente'} cifra={monto(info.saldo, moneda)}
      insignias={<>
        <InsigniaCobro tono={info.estado === 'LIQUIDADO' ? 'correcto' : info.estado === 'PARCIAL' ? 'proceso' : 'neutro'} texto={estados[info.estado]} />
        {info.vencido ? <InsigniaCobro tono="vencido" texto="Vencido" /> : null}
        <span className="text-xs tabular-nums text-slate">Total del DTE {monto(info.totalPagar, moneda)}</span>
      </>}
      etiquetaAcciones="Acciones de la cuenta"
      acciones={soloConsulta || consultaInvalida || (info.condicionPago !== null && info.saldo <= 0 && !gestionaRetencion) ? undefined : <>
        {info.condicionPago === null
          ? <Button size="md" className="col-span-2" onClick={asignar}>Asignar condición</Button>
          : <Button size="md" className="col-span-2" icon={CashIcon} disabled={info.saldo <= 0} onClick={() => setEditor('nuevo')}>Registrar cobro</Button>}
        {gestionaRetencion ? (
          <Button size="md" variant="secondary" className="col-span-2" aria-haspopup="dialog"
            onClick={() => setModoRetencion(info.tieneRetencion ? 'gestionar' : 'registrar')}>
            {info.tieneRetencion ? 'Gestionar retención' : 'Registrar retención de renta'}
          </Button>
        ) : null}
      </>}>
      {info.totalAjustes != null && <p className="text-sm tabular-nums">Ajustes aplicados · {moneda} {info.totalAjustes}</p>}
      {info.ajustesPorConciliar != null && <p className="text-sm text-warning">Ajustes por conciliar · {moneda} {info.ajustesPorConciliar}</p>}
      {info.excedentePorConciliar != null && <p className="text-sm text-warning">Excedente por conciliar · {moneda} {info.excedentePorConciliar}</p>}
      <p className="font-semibold">{paso.texto}</p>
    </FichaResumen>
    {anticipo && <Card className="space-y-3 p-4">
      <h3 className="font-semibold text-navy">Anticipo del cliente</h3>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={estadoAnticipo === 'porconciliar' ? 'warn' : estadoAnticipo === 'aplicado' ? 'success' : 'sky'}>
          {estadoAnticipo === 'porconciliar' ? 'Por conciliar' : estadoAnticipo === 'aplicado' ? 'Aplicado' : estadoAnticipo === 'saldoinsuficiente' ? 'Saldo insuficiente' : 'Disponible'}
        </Badge>
        <strong><Money value={anticipo.importe} moneda={moneda} /></strong>
      </div>
      <p className="text-sm text-slate">{anticipo.fechaPago.split('-').reverse().join('/')} · Referencia {anticipo.referencia}</p>
      {!soloConsulta && !consultaInvalida && puedeGestionarAnticipo && <div className="flex flex-wrap gap-2">
        {(estadoAnticipo === 'disponible' || estadoAnticipo === 'saldoinsuficiente') && <Button variant="secondary" disabled={estadoAnticipo !== 'disponible'} onClick={() => setModoAnticipo('aplicar')}>Aplicar anticipo</Button>}
        {estadoAnticipo === 'aplicado' && vinculos.data && <Button variant="secondary" onClick={() => setModoAnticipo(vinculoHistorico ? 'corregir' : 'retirar')}>{vinculoHistorico ? 'Corregir vínculo' : 'Retirar aplicación'}</Button>}
        {estadoAnticipo === 'porconciliar' && !anticipo.cobroId && <Button variant="secondary" onClick={() => setModoAnticipo('aplicar')}>Revisar anticipo</Button>}
        {estadoAnticipo === 'saldoinsuficiente' && <p className="text-sm text-warning">El saldo disponible es menor que el anticipo.</p>}
        {estadoAnticipo === 'porconciliar' && <p className="text-sm text-warning">{anticipo.motivo ?? 'Revisa el origen o vínculo del anticipo.'}</p>}
      </div>}
    </Card>}
    <Card className="space-y-3 p-3.5 sm:p-4">
      <h3 className="font-display text-base font-semibold text-navy">Movimientos de la cuenta</h3>
      {soloConsulta ? (
        <dl className="grid grid-cols-2 gap-3 border-y border-line py-2.5 text-xs sm:grid-cols-4">
          <Dato titulo="Total abonado" valor={monto(info.totalCobrado, moneda)} />
          <Dato titulo="Vencimiento" valor={info.fechaVencimiento ?? '—'} />
          <Dato titulo="Retención aplicada" valor={monto(info.totalRetenido, moneda)} />
          {info.retencionFiscal > 0 ? <Dato titulo="Retención fiscal" valor={monto(info.retencionFiscal, moneda)} /> : null}
          <Dato titulo="Notas aplicadas" valor={monto(info.totalNotas, moneda)} />
          <Dato titulo="Último pago" valor={info.ultimoPagoUtc ? horaCapturada(info.ultimoPagoUtc, info.ultimoPagoDesfase ?? 0) : '—'} />
        </dl>
      ) : (
        <Plegable titulo="Detalle financiero" className="rounded-lg border border-line px-3 py-2" tituloClassName="text-xs font-medium text-link">
          <dl className="mt-2 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <Dato titulo="Cobros vigentes" valor={monto(info.totalCobrado, moneda)} />
            <Dato titulo="Retención aplicada" valor={monto(info.totalRetenido, moneda)} />
            {info.retencionFiscal > 0 ? <Dato titulo="Retención fiscal" valor={monto(info.retencionFiscal, moneda)} /> : null}
            <Dato titulo="Notas aplicadas" valor={monto(info.totalNotas, moneda)} />
            <Dato titulo="Último pago" valor={info.ultimoPagoUtc ? horaCapturada(info.ultimoPagoUtc, info.ultimoPagoDesfase ?? 0) : '—'} />
          </dl>
        </Plegable>
      )}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Movimientos de la cuenta">
        <Button size="sm" variant={tab === 'cobros' ? 'selected' : 'secondary'} aria-pressed={tab === 'cobros'} onClick={() => seleccionar('cobros')}>
          {soloConsulta ? 'Abonos y pagos' : 'Cobros'}
        </Button>
        {tipo === '03' ? <Button size="sm" variant={tab === 'notas' ? 'selected' : 'secondary'} aria-pressed={tab === 'notas'} onClick={() => seleccionar('notas')}>Notas de crédito</Button> : null}
        <Button size="sm" variant={tab === 'auditoria' ? 'selected' : 'secondary'} aria-pressed={tab === 'auditoria'} onClick={() => seleccionar('auditoria')}>Auditoría</Button>
      </div>
      {resumen.error ? <Lectura mensaje={resumen.error} reintentar={resumen.recargar} /> : null}
      {tab && <BarraListado buscar={buscar} alBuscar={valor => { setBuscar(valor); setPage(1) }}
        maxLength={150} activo={Boolean(estado)}
        placeholder={tab === 'cobros' ? 'Forma, banco, referencia o comentario'
          : tab === 'notas' ? 'Número de control o código de generación' : 'Usuario o motivo'}
        limpiar={() => { setBuscar(''); setEstado(''); setPage(1) }}
        filtros={<Field htmlFor={filtroId} label={tab === 'auditoria' ? 'Acción' : 'Estado'}>
          <SelectInput id={filtroId} className={campoListado + ' sm:max-w-xs'} value={estado}
            onChange={e => { setEstado(e.target.value); setPage(1) }}>
            <option value="">Todos</option>
            {Object.entries(tab === 'cobros' ? { vigente: 'Vigente', anulado: 'Anulado' }
              : tab === 'notas' ? estadosNota : operaciones).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </SelectInput>
        </Field>} />}
      {tab === 'cobros' && (cobros.data ? <>
        <ListadoRegistros etiqueta="Cobros" total={cobros.data.total} actualizando={cobros.consultando}
          encabezados={['Identificador', 'Forma e importe', 'Datos del cobro', 'Estado']}
          vacio={<EmptyState title={buscar || estado ? 'No encontramos cobros con esos filtros.' : 'Todavía no hay cobros registrados.'} />}
          filas={cobros.data.items.map(cobro => ({
            id: cobro.id, codigo: cobro.id, titulo: monto(cobro.importe, moneda) + ' · ' + cobro.formaNombre,
            estado: <div className="flex flex-wrap gap-1"><Badge tone={cobro.anuladoEn ? 'neutral' : 'success'}>{cobro.anuladoEn ? 'Anulado' : 'Vigente'}</Badge>
              {cobro.anticipoId != null && <Badge tone="sky">Anticipo aplicado</Badge>}</div>,
            datos: <>
              <p>{cobro.fechaPagoAnticipo ? cobro.fechaPagoAnticipo.split('-').reverse().join('/') : horaCapturada(cobro.fechaUtc, cobro.desfaseMinutos)}
                {cobro.institucionBancaria && ' · ' + cobro.institucionBancaria}
                {cobro.cuentaOrigen && ' · Cuenta origen ' + cobro.cuentaOrigen}
                {cobro.referencia && ' · Referencia ' + cobro.referencia}
                {cobro.otroMedio && ' · ' + cobro.otroMedio}</p>
              {cobro.comentario && <p>{cobro.comentario}</p>}
              {cobro.anuladoEn && <p className="text-danger">Anulado el {new Date(cobro.anuladoEn).toLocaleString()} · {cobro.anuladoPor} · {cobro.motivoAnulacion}</p>}
            </>,
            acciones: soloConsulta || consultaInvalida || cobro.anuladoEn || cobro.anticipoId != null ? undefined : <>
              <Button size="sm" variant="secondary" icon={EditIcon} onClick={() => setEditor(cobro)}>Editar cobro</Button>
              <Button size="sm" variant="danger" icon={AlertIcon} disabled={anulando} onClick={() => void anular(cobro, info)}>Anular cobro</Button>
            </>,
          }))} />
        {cobros.data.total > 0 && pagina(cobros.data)}
      </> : <Lectura mensaje={cobros.error} reintentar={cobros.recargar} />)}
      {tab === 'notas' && (notas.data ? <>
        <ListadoRegistros etiqueta="Notas de crédito" total={notas.data.total} actualizando={notas.consultando}
          encabezados={['Número de control', 'Importe', 'Motivo', 'Estado']}
          vacio={<EmptyState title={buscar || estado ? 'No encontramos notas con esos filtros.' : 'No hay notas vinculadas a este CCF.'} />}
          filas={notas.data.items.map(nota => ({
            id: nota.notaId, codigo: nota.numeroControl, titulo: monto(nota.importe, moneda),
            datos: nota.motivo, estado: <Badge tone="neutral">{estadosNota[nota.estado]}</Badge>,
            acciones: soloConsulta ? undefined : <Button size="sm" variant="secondary" onClick={() => setNotaAbierta(nota.notaId)}>Ver nota</Button>,
          }))} />
        {notas.data.total > 0 && pagina(notas.data)}
      </> : <Lectura mensaje={notas.error} reintentar={notas.recargar} />)}
      {tab === 'auditoria' && (auditoria.data ? <>
        <ListadoRegistros etiqueta="Auditoría financiera" total={auditoria.data.total} actualizando={auditoria.consultando}
          encabezados={['Fecha', 'Acción', 'Usuario y cambios', 'Estado']}
          vacio={<EmptyState title={buscar || estado ? 'No encontramos cambios con esos filtros.' : 'Todavía no hay cambios financieros.'} />}
          filas={auditoria.data.items.map(cambio => ({
            id: cambio.revision, codigo: new Date(cambio.fechaUtc).toLocaleString(),
            titulo: operaciones[cambio.operacion] ?? cambio.operacion,
            datos: <>
              <p>{cambio.usuarioId}</p>
              {cambio.motivo && <p>{cambio.motivo}</p>}
              <Plegable titulo="Ver cambios" className="mt-1" tituloClassName="font-semibold text-ink">
                <AuditoriaValor titulo="Antes" valor={cambio.antes} />
                <AuditoriaValor titulo="Después" valor={cambio.despues} />
              </Plegable>
            </>,
          }))} />
        {auditoria.data.total > 0 && pagina(auditoria.data)}
      </> : <Lectura mensaje={auditoria.error} reintentar={auditoria.recargar} />)}
      {editor ? <CobroDialog resumen={info} cliente={cliente} cobro={editor === 'nuevo' ? undefined : editor}
        cerrar={() => setEditor(null)} alGuardar={guardado} actualizar={recargar} /> : null}
      {modoAnticipo && anticipo && <AnticipoCuentaDialog info={info} modo={modoAnticipo}
        cerrar={() => setModoAnticipo(null)} actualizar={recargar} guardado={guardado} />}
      {modoRetencion ? <RetencionDialog resumen={info} cliente={cliente} modo={modoRetencion} cerrar={() => setModoRetencion(null)}
        alGuardar={guardado} actualizar={recargar} /> : null}
      {notaAbierta !== null ? (
        <FormDialog open title="Nota de crédito" onClose={() => setNotaAbierta(null)}>
          <AplicacionNota key={notaAbierta} notaId={notaAbierta}
            alCambiar={() => { recargar(); onCambio?.() }} moneda={moneda} />
        </FormDialog>
      ) : null}
    </Card>
    </div>
  )
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return <div className="min-w-0"><dt className="text-xs text-slate">{titulo}</dt><dd className="break-words font-medium text-ink">{valor}</dd></div>
}

function Lectura({ mensaje, reintentar }: { mensaje?: string; reintentar: () => void }) {
  return mensaje
    ? <ErrorState message={mensaje} onRetry={reintentar} />
    : <LoadingState label="Cargando información financiera…" />
}

function AuditoriaValor({ titulo, valor }: { titulo: string; valor: unknown }) {
  return <div className="min-w-0"><p className="text-xs font-medium text-navy">{titulo}</p>
    <pre className="max-h-40 overflow-auto rounded-md bg-surface-input p-2 text-xs text-ink">{valor == null ? '—' : JSON.stringify(valor, null, 2)}</pre></div>
}

function RetencionDialog({ resumen, cliente, modo, cerrar, alGuardar, actualizar }: {
  resumen: ResumenFinanciero
  cliente?: string
  modo: ModoRetencion
  cerrar: () => void
  alGuardar: (resultado: ResultadoFinanciero) => void
  actualizar: () => void
}) {
  const id = resumen.documentoId
  const titulo = modo === 'registrar' ? 'Registrar retención de renta' : 'Gestionar retención'
  const leer = useCallback((signal: AbortSignal) => retencionDocumento(id, signal), [id])
  const consulta = useLecturaFinanciera(leer)
  return consulta.data
    ? <RetencionEdicion consulta={consulta.data} cliente={cliente} resumen={resumen} modo={modo} titulo={titulo} cerrar={cerrar}
      alGuardar={alGuardar} actualizar={() => { actualizar(); consulta.recargar() }} />
    : <FormDialog open title={titulo} subtitle={cliente} tono="proceso" onClose={cerrar}>
      <Lectura mensaje={consulta.error} reintentar={consulta.recargar} />
    </FormDialog>
}

function RetencionEdicion({ consulta, cliente, resumen, modo, titulo, cerrar, alGuardar, actualizar }: {
  consulta: RetencionConsulta
  cliente?: string
  resumen: ResumenFinanciero
  modo: ModoRetencion
  titulo: string
  cerrar: () => void
  alGuardar: (resultado: ResultadoFinanciero) => void
  actualizar: () => void
}) {
  const [seleccion, setSeleccion] = useState({ ...seleccionVacia, itemIds: consulta.seleccion })
  const [motivo, setMotivo] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const clave = useClaveOperacion()
  const { documentoId, moneda, revision } = resumen
  const inicial = modo === 'registrar'
  const estadoCambio = inicial === resumen.tieneRetencion
  const total = importeSeleccionado(consulta, seleccion.itemIds)
  const saldo = (centavos(resumen.saldo) + centavos(resumen.totalRetenido) - centavos(total)) / 100

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (saving || estadoCambio) return
    setSaving(true)
    setError(undefined)
    try {
      if (!inicial && !motivo.trim()) throw new Error('Escribe el motivo de la corrección.')
      if (inicial && total <= 0) throw new Error('Selecciona ítems con una retención positiva.')
      if (saldo < 0) throw new Error('La retención supera el saldo disponible.')
      const vista = await previsualizarRetencion(documentoId, seleccion.itemIds)
      if (vista.revision !== revision || vista.total !== total) {
        actualizar()
        setError('El saldo cambió. Revisa los importes y vuelve a confirmar.')
        return
      }
      const retirar = seleccion.itemIds.length === 0
      const accion = inicial ? 'Registrar retención' : retirar ? 'Retirar retención' : 'Guardar corrección'
      if (!await confirmarCambio(accion,
        `Retención ${monto(total, moneda)}. El saldo pendiente quedará en ${monto(saldo, moneda)}.`, accion, retirar)) return
      const razon = motivo.trim()
      const claveRegistro = clave({ revision, seleccion, razon })
      alGuardar(inicial
        ? await registrarRetencion(documentoId, revision, claveRegistro, seleccion)
        : await corregirRetencion(documentoId, revision, claveRegistro, seleccion, razon))
    } catch (causa) {
      if (esConflicto(causa)) actualizar()
      setError(mensajeError(causa))
    } finally {
      setSaving(false)
    }
  }

  return <FormDialog open title={titulo} subtitle={cliente} tono="proceso" saving={saving} onClose={cerrar} size="lg" footer={
    <>
      <Button variant="secondary" onClick={cerrar} disabled={saving}>Cancelar</Button>
      <Button type="submit" form="form-retencion-edicion" disabled={saving || estadoCambio}>Revisar retención</Button>
    </>
  }>
    <form id="form-retencion-edicion" className="space-y-3" onSubmit={(e) => void guardar(e)}>
      <RetencionCampos consulta={consulta} valor={seleccion} onChange={setSeleccion} moneda={moneda} />
      {!inicial ? (
        <>
          <Button size="sm" variant="secondary" onClick={() => setSeleccion(seleccionVacia)}>Quitar todos los ítems</Button>
          <Field label="Motivo de la corrección" htmlFor="motivo-retencion" required>
            <Textarea className={controlFinanciero} id="motivo-retencion" required maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </Field>
        </>
      ) : null}
      <p className="text-sm text-navy">Saldo resultante {monto(saldo, moneda)}</p>
      {estadoCambio || error ? <p role="alert" className="text-sm text-danger">
        {estadoCambio ? 'La retención cambió mientras editabas. Cierra y vuelve a abrir «Gestionar retención» para ver los importes actualizados.' : error}
      </p> : null}
    </form>
  </FormDialog>
}

function AplicacionNota({ notaId, alCambiar, moneda = 'USD' }: { notaId: number; alCambiar?: () => void; moneda?: string }) {
  const leer = useCallback((signal: AbortSignal) => notaCredito(notaId, signal), [notaId])
  const consulta = useLecturaFinanciera(leer)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const clave = useClaveOperacion()
  const nota = consulta.data
  if (!nota) return <Lectura mensaje={consulta.error} reintentar={consulta.recargar} />
  const aplicada = nota.estado === 'APLICADA'
  const revisable = nota.revision !== null && nota.saldo !== null && (aplicada || !nota.motivo)

  async function cambiar() {
    if (!nota || nota.revision === null || nota.saldo === null || saving) return
    setSaving(true)
    setError(undefined)
    const accion = aplicada ? 'retirar' : 'aplicar'
    const saldo = (centavos(nota.saldo) + (aplicada ? 1 : -1) * centavos(nota.importe)) / 100
    const detalle = `Nota por ${monto(nota.importe, moneda)}. Saldo actual ${monto(nota.saldo, moneda)}. Saldo resultante ${monto(saldo, moneda)}.`
    try {
      const motivo = aplicada ? await confirmarConMotivo('Retirar aplicación', detalle, 'Retirar aplicación') : undefined
      if (aplicada ? !motivo : !await confirmarCambio('Aplicar nota de crédito', detalle, 'Aplicar nota')) return
      const revision = nota.revision
      const resultado = await mutarNota(notaId, revision, clave({ revision, accion, motivo }), accion, motivo ?? undefined)
      consulta.recargar()
      alCambiar?.()
      notificarFinanzas(resultado.repetido ? 'La operación ya estaba guardada. Se actualizó el resumen.'
        : `Saldo pendiente ${monto(resultado.resumen.saldo, resultado.resumen.moneda)}.`)
    } catch (causa) {
      if (esConflicto(causa)) {
        consulta.recargar()
        alCambiar?.()
      }
      setError(mensajeError(causa))
    } finally {
      setSaving(false)
    }
  }

  const detalle: ReactNode = nota.ccfNumeroControl
    ? <p className="break-all text-xs text-slate">CCF relacionado {nota.ccfNumeroControl}</p> : null
  return <div className="space-y-3">
    <div>
      <h3 className="font-display text-base font-semibold text-navy">Aplicación de nota de crédito</h3>
      <p className="break-all text-sm text-ink">{nota.numeroControl} · {monto(nota.importe, moneda)}</p>
      {detalle}
    </div>
    <p className="text-sm font-medium text-navy">{estadosNota[nota.estado]}</p>
    {nota.motivo ? <p className="text-sm text-slate">{nota.motivo}</p> : null}
    {nota.motivoRetiro ? <p className="text-sm text-slate">Motivo del retiro {nota.motivoRetiro}</p> : null}
    {nota.saldo !== null ? <p className="text-sm text-slate">Saldo del CCF {monto(nota.saldo, moneda)}</p> : null}
    {revisable ? <Button size="sm" variant={aplicada ? 'danger' : 'primary'} disabled={saving} onClick={() => void cambiar()}>
      {aplicada ? 'Retirar aplicación' : 'Aplicar nota de crédito'}
    </Button> : null}
    {error || consulta.error ? <p role="alert" className="text-sm text-danger">{error ?? consulta.error}</p> : null}
  </div>
}
import { RespaldosDevolucion } from '../documents/components/RespaldosDevolucion'
