import { useCallback, useRef, useState, type FormEvent } from 'react'
import { condicionesOperacion } from '../../infrastructure/catalogs'
import { ApiError } from '../../infrastructure/http/client'
import { consultarCuentaPorPagar, listarCuentasPorPagar, revisarCuentaPorPagar, type DetalleCuentaPorPagar, type EstadoCuentaPorPagar, type RevisionSituacion } from '../../infrastructure/http/cuentasPorPagar'
import { Pagination } from '../documents/components/Pagination'
import { useClaveOperacion, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Badge, Card } from '../ui/Card'
import { Button } from '../ui/Button'
import { Combobox, type OpcionCombobox } from '../ui/Combobox'
import { controlClassName } from '../ui/controls'
import { DateInput } from '../ui/DateInput'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { PageHeader } from '../ui/Layout'
import { BarraListado, ListadoRegistros } from '../ui/ListadoRegistros'
import { Money } from '../ui/Money'
import { ErrorState, LoadingState } from '../ui/States'
import { Input } from '@/presentation/shadcn/ui/input'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { PagosProveedor } from './PagosProveedor'

const estados: Record<EstadoCuentaPorPagar, { texto: string; tono: 'warn' | 'sky' | 'neutral' }> = {
  pago_por_comprobar: { texto: 'Pago por comprobar', tono: 'warn' },
  pendiente_confirmado: { texto: 'Pendiente confirmado', tono: 'sky' },
  pago_parcial: { texto: 'Pago parcial', tono: 'warn' },
  pagada: { texto: 'Pagada', tono: 'sky' },
  por_conciliar: { texto: 'Por conciliar', tono: 'warn' },
  sin_importe: { texto: 'Sin importe', tono: 'neutral' },
  excluida_pruebas: { texto: 'Documento de prueba', tono: 'neutral' },
}
const opcionesEstado = Object.entries(estados).filter(([id]) => id !== 'excluida_pruebas').map(([id, info]) => ({ id, text: info.texto }))
const condiciones = condicionesOperacion.map(c => ({ id: c.codigo, text: `(${c.codigo}) ${c.nombre}` }))
const buscarOpciones = (lista: OpcionCombobox[]) => async (texto: string) => ({ results: lista.filter(o => o.text.toLowerCase().includes(texto.trim().toLowerCase())) })
const fecha = (valor: string) => valor.split('-').reverse().join('/')
const centavos = (valor: string) => {
  if (!/^\d+(?:\.\d{1,2})?$/.test(valor)) return null
  const [entero, decimal = ''] = valor.split('.')
  return BigInt(entero) * 100n + BigInt(decimal.padEnd(2, '0'))
}
const saldoConfirmado = (cuenta: DetalleCuentaPorPagar | import('../../infrastructure/http/cuentasPorPagar').CuentaPorPagar) => {
  const total = centavos(cuenta.totalDocumentado)
  const saldo = cuenta.saldoConfirmado === null ? null : centavos(cuenta.saldoConfirmado)
  return ['pendiente_confirmado', 'pago_parcial', 'pagada'].includes(cuenta.estado) && total !== null && saldo !== null && saldo >= 0n && saldo <= total ? cuenta.saldoConfirmado : null
}
const condicion = (codigo: string | null) => condiciones.find(c => c.id === codigo)?.text ?? 'No indicada'
const filtrosIniciales = { buscar: '', estado: '', moneda: '', vencimientoDesde: '', vencimientoHasta: '' }

function Situacion({ estado }: { estado: EstadoCuentaPorPagar }) {
  const dato = estados[estado]
  return <Badge tone={dato?.tono ?? 'neutral'}>{dato?.texto ?? 'Situación no disponible'}</Badge>
}

export function CuentasPorPagar({ detalleInicial }: { detalleInicial?: number }) {
  const [detalle, setDetalle] = useState(detalleInicial)
  const [filtros, setFiltros] = useState(filtrosIniciales)
  const [moneda, setMoneda] = useState('')
  const [rango, setRango] = useState({ vencimientoDesde: '', vencimientoHasta: '' })
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(20)
  const titulo = useRef<HTMLHeadingElement>(null)
  const leer = useCallback((signal: AbortSignal) => listarCuentasPorPagar(filtros, pagina, tamano, signal), [filtros, pagina, tamano])
  const lista = useLecturaFinanciera(detalle === undefined ? leer : null)
  if (detalle !== undefined) return <DetalleCuenta id={detalle} volver={() => { setDetalle(undefined); lista.recargar(); requestAnimationFrame(() => titulo.current?.focus()) }} />
  const datos = lista.data
  const filas = datos?.items.filter(c => c.estado !== 'excluida_pruebas') ?? []
  const monedaInvalida = Boolean(moneda && !/^[A-Za-z]{3}$/.test(moneda))
  const rangoInvalido = Boolean(rango.vencimientoDesde && rango.vencimientoHasta && rango.vencimientoDesde > rango.vencimientoHasta)
  function cambiarRango(campo: keyof typeof rango, valor: string) {
    const siguiente = { ...rango, [campo]: valor }
    setRango(siguiente)
    setPagina(1)
    if (!siguiente.vencimientoDesde || !siguiente.vencimientoHasta || siguiente.vencimientoDesde <= siguiente.vencimientoHasta)
      setFiltros(f => ({ ...f, ...siguiente }))
  }
  return <section className="space-y-4">
    <PageHeader title="Cuentas por pagar" titleRef={titulo} description="Consulta las compras y revisa su situación financiera." actions={<Button variant="secondary" onClick={lista.recargar}>Actualizar</Button>} />
    <BarraListado etiqueta="Buscar por proveedor o documento" buscar={filtros.buscar} alBuscar={buscar => { setFiltros(f => ({ ...f, buscar })); setPagina(1) }}
      placeholder="Proveedor o número de documento" activo={Boolean(filtros.estado || filtros.moneda || rango.vencimientoDesde || rango.vencimientoHasta)}
      limpiar={() => { setFiltros(filtrosIniciales); setMoneda(''); setRango({ vencimientoDesde: '', vencimientoHasta: '' }); setPagina(1) }} filtros={<div className="grid gap-3 sm:grid-cols-2">
        <Field label="Situación financiera" htmlFor="cxp-filtro-estado"><Combobox id="cxp-filtro-estado" etiqueta="Situación financiera" placeholder="Todas" valor={opcionesEstado.find(o => o.id === filtros.estado) ?? null}
          buscar={buscarOpciones(opcionesEstado)} alCambiar={v => { setFiltros(f => ({ ...f, estado: v?.id ?? '' })); setPagina(1) }} /></Field>
        <Field label="Moneda (código)" htmlFor="cxp-filtro-moneda" error={monedaInvalida ? 'Usa un código de tres letras.' : undefined} errorId="cxp-moneda-error">
          <Input id="cxp-filtro-moneda" className={controlClassName} maxLength={3} value={moneda} aria-invalid={monedaInvalida} aria-describedby={monedaInvalida ? 'cxp-moneda-error' : undefined}
            onChange={e => { const valor = e.target.value.toUpperCase(); setMoneda(valor); setFiltros(f => ({ ...f, moneda: /^[A-Z]{3}$/.test(valor) ? valor : '' })); setPagina(1) }} />
        </Field>
        <Field label="Vencimiento desde" htmlFor="cxp-vencimiento-desde">
          <DateInput id="cxp-vencimiento-desde" className={controlClassName} value={rango.vencimientoDesde} aria-invalid={rangoInvalido} aria-describedby={rangoInvalido ? 'cxp-rango-error' : undefined}
            onChange={e => cambiarRango('vencimientoDesde', e.target.value)} />
        </Field>
        <Field label="Vencimiento hasta" htmlFor="cxp-vencimiento-hasta" error={rangoInvalido ? 'La fecha inicial debe ser anterior o igual a la final. Se mantiene el último filtro válido.' : undefined} errorId="cxp-rango-error">
          <DateInput id="cxp-vencimiento-hasta" className={controlClassName} value={rango.vencimientoHasta} aria-invalid={rangoInvalido} aria-describedby={rangoInvalido ? 'cxp-rango-error' : undefined}
            onChange={e => cambiarRango('vencimientoHasta', e.target.value)} />
        </Field>
      </div>} />
    {lista.error ? <ErrorState message="No pudimos consultar las cuentas por pagar." onRetry={lista.recargar} /> : !datos ? <LoadingState label="Cargando cuentas por pagar…" /> : <>
      {filas.length !== datos.items.length && <p className="text-sm text-slate">Los documentos de prueba no se muestran como obligaciones.</p>}
      <ListadoRegistros etiqueta="Cuentas por pagar" actualizando={lista.consultando} encabezados={['Documento', 'Proveedor', 'Importes y vencimiento', 'Situación']}
        filas={filas.map(c => ({ id: c.compraId, codigo: c.numeroDocumento, titulo: c.proveedor, abrir: () => setDetalle(c.compraId),
          datos: <div className="space-y-1"><p>Total documentado <Money value={c.totalDocumentado} moneda={c.moneda} /></p>
            {saldoConfirmado(c) !== null && <p>Saldo confirmado <Money value={saldoConfirmado(c)} moneda={c.moneda} /></p>}
            {c.vencimiento && <p>Vence {fecha(c.vencimiento)}</p>}</div>, estado: <Situacion estado={c.estado} /> }))} />
      {datos.total > 0 && <Pagination page={datos.pagina} pageSize={datos.tamano} total={datos.total} onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />}
    </>}
  </section>
}

function DetalleCuenta({ id, volver }: { id: number; volver: () => void }) {
  const leer = useCallback((signal: AbortSignal) => consultarCuentaPorPagar(id, signal), [id])
  const consulta = useLecturaFinanciera(leer)
  const [editor, setEditor] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const titulo = useRef<HTMLHeadingElement>(null)
  const dato = consulta.data
  const saldo = dato ? saldoConfirmado(dato) : null
  return <section className="space-y-4">
    <PageHeader title="Cuenta por pagar" titleRef={titulo} actions={<Button variant="secondary" onClick={volver}>Volver a cuentas por pagar</Button>} />
    {mensaje && <p role="status" className="text-sm text-success">{mensaje}</p>}
    {consulta.error && !consulta.consultando ? <ErrorState message="No pudimos consultar la cuenta por pagar." onRetry={consulta.recargar} /> : !dato ? <LoadingState label="Cargando cuenta por pagar…" /> : <>
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><Situacion estado={dato.estado} /><h2 className="mt-2 text-lg font-semibold text-navy wrap-anywhere">{dato.proveedor}</h2><p className="text-sm text-slate wrap-anywhere">Documento {dato.numeroDocumento} · Emitido {fecha(dato.fechaEmision)}</p></div>
          {dato.puedeRevisar && <Button onClick={() => setEditor(true)}>Revisar situación</Button>}</div>
        <dl className="grid gap-3 sm:grid-cols-3">
          <div><dt className="text-xs text-slate">Total documentado</dt><dd className="text-lg font-semibold"><Money value={dato.totalDocumentado} moneda={dato.moneda} /></dd></div>
          {dato.pagadoRegistrado != null && <div><dt className="text-xs text-slate">Pagos registrados</dt><dd className="text-lg font-semibold"><Money value={dato.pagadoRegistrado} moneda={dato.moneda} /></dd></div>}
          <div><dt className="text-xs text-slate">Saldo confirmado</dt><dd className="text-lg font-semibold">{saldo === null ? dato.estado === 'sin_importe' ? 'No aplica' : dato.estado === 'por_conciliar' ? 'Por conciliar' : 'Por comprobar' : <Money value={saldo} moneda={dato.moneda} />}</dd></div>
          <div><dt className="text-xs text-slate">Vencimiento</dt><dd>{dato.vencimiento ? fecha(dato.vencimiento) : 'No indicado'}</dd></div>
        </dl>
        <p className="text-sm">Condición documentada: <strong>{condicion(dato.condicionDocumentada)}</strong></p>
        {saldo === null && <p className="text-sm text-slate">El documento no confirma por sí solo que se haya pagado al proveedor.</p>}
      </Card>
      <PagosProveedor cuenta={dato} actualizado={consulta.recargar} />
      <Card className="space-y-3 p-4 sm:p-5"><h2 className="font-semibold">Historial de situación financiera</h2>
        {dato.historial.length ? <ol aria-label="Historial de situación financiera" className="ml-1.5 space-y-4 border-l-2 border-line pl-4">
          {dato.historial.map(e => <li key={e.id} className="relative text-sm wrap-anywhere"><span aria-hidden="true" className="absolute top-1 -left-[23px] size-3 rounded-full border-2 border-white bg-sky-deep" />
            <p className="font-semibold">Situación revisada · {estados[e.despues.estado]?.texto ?? 'Actualizada'}</p>
            <p className="text-xs text-slate">{e.autor} · <time dateTime={e.fechaUtc}>{new Intl.DateTimeFormat('es-SV', { timeZone: 'America/El_Salvador', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(e.fechaUtc))}</time></p>
            <p>Antes: {estados[e.antes.estado]?.texto ?? 'No disponible'} · Ahora: {estados[e.despues.estado]?.texto ?? 'No disponible'}</p>
            <p>Motivo: {e.motivo}</p>{e.evidencia && <p>Respaldo: {e.evidencia}</p>}
          </li>)}
        </ol> : <p className="text-sm text-slate">Aún no hay revisiones registradas.</p>}
      </Card>
      {editor && <RevisionCuenta dato={dato} cerrar={() => setEditor(false)} consultarActual={() => { setEditor(false); consulta.recargar(); requestAnimationFrame(() => titulo.current?.focus()) }} guardado={() => { setEditor(false); setMensaje('Situación financiera actualizada.'); consulta.recargar(); requestAnimationFrame(() => titulo.current?.focus()) }} />}
    </>}
  </section>
}

function RevisionCuenta({ dato, cerrar, consultarActual, guardado }: { dato: DetalleCuentaPorPagar; cerrar: () => void; consultarActual: () => void; guardado: () => void }) {
  const [estado, setEstado] = useState<OpcionCombobox | null>(opcionesEstado.find(o => o.id === dato.estado && ['pago_por_comprobar', 'pendiente_confirmado'].includes(o.id)) ?? null)
  const [cond, setCond] = useState<OpcionCombobox | null>(condiciones.find(c => c.id === dato.condicionDocumentada) ?? null)
  const [vencimiento, setVencimiento] = useState(dato.vencimiento ?? '')
  const [evidencia, setEvidencia] = useState('')
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState<{ campo?: string; texto: string }>()
  const [revisando, setRevisando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [incierto, setIncierto] = useState(false)
  const [conflicto, setConflicto] = useState(false)
  const clave = useClaveOperacion()
  const opciones = opcionesEstado.filter(o => ['pago_por_comprobar', 'pendiente_confirmado'].includes(o.id))
  function avisar(campo: string, texto: string) { setError({ campo, texto }); setRevisando(false); requestAnimationFrame(() => document.getElementById('cxp-' + campo)?.focus()) }
  function revisar(e: FormEvent) {
    e.preventDefault()
    if (!estado) return avisar('estado', 'Selecciona la situación financiera.')
    if (estado.id === 'pendiente_confirmado' && !evidencia.trim()) return avisar('evidencia', 'Indica el respaldo del saldo pendiente.')
    if (vencimiento && vencimiento < dato.fechaEmision) return avisar('vencimiento', 'El vencimiento no puede ser anterior a la emisión.')
    if (estado.id === 'pendiente_confirmado' && cond?.id === '2' && !vencimiento) return avisar('vencimiento', 'Indica el vencimiento documentado del crédito.')
    if (!motivo.trim()) return avisar('motivo', 'Explica el motivo de la revisión.')
    setError(undefined); setRevisando(true); requestAnimationFrame(() => document.getElementById('cxp-revision')?.focus())
  }
  async function guardar() {
    if (!estado || ocupado) return
    const datos = { revision: dato.revision, revisionCompra: dato.revisionCompra, estado: estado.id as RevisionSituacion['estado'],
      vencimiento: vencimiento || null, motivo: motivo.trim(), evidencia: evidencia.trim() || null,
      condicionDocumentada: dato.condicionDocumentada ? null : cond?.id ?? null }
    setOcupado(true); setError(undefined)
    try { await revisarCuentaPorPagar(dato.compraId, { ...datos, clave: clave(datos) }); guardado() }
    catch (e) {
      if (e instanceof ApiError && e.status === 400 && e.campo && ['estado', 'evidencia', 'vencimiento', 'motivo'].includes(e.campo)) { avisar(e.campo, e.message); return }
      if (e instanceof ApiError && e.status === 409) { setConflicto(true); setError({ texto: e.codigo === 'CXP_REVISION_CAMBIO' ? 'La compra cambió. Consulta la situación actual antes de guardar.' : e.message }); return }
      if (e instanceof ApiError && e.status < 500) { setError({ texto: e.status === 403 ? 'Tu cuenta no puede revisar esta situación financiera.' : e.message }); return }
      setIncierto(true); setError({ texto: 'No pudimos confirmar si se guardó la revisión. Puedes intentar de nuevo con estos mismos datos.' })
    } finally { setOcupado(false) }
  }
  const campoError = (campo: string) => error?.campo === campo ? error.texto : undefined
  return <FormDialog open title="Revisar situación financiera" subtitle={dato.numeroDocumento} onClose={cerrar} saving={ocupado} footer={revisando ? <>
    <Button variant="secondary" disabled={ocupado || incierto} onClick={() => setRevisando(false)}>Volver a editar</Button>
    {conflicto ? <Button onClick={consultarActual}>Consultar situación actual</Button> : <Button disabled={ocupado} onClick={() => void guardar()}>{ocupado ? 'Guardando…' : incierto ? 'Volver a intentar' : 'Guardar revisión'}</Button>}
  </> : <><Button variant="secondary" onClick={cerrar}>Cancelar</Button><Button type="submit" form="cxp-revision-form">Revisar datos</Button></>}>
    {revisando ? <div className="space-y-3"><h3 id="cxp-revision" tabIndex={-1} className="inline-block font-semibold">Confirma la revisión</h3>
      <p className="text-sm">Esta revisión no registra un pago ni modifica las existencias.</p>
      <p><strong>{dato.proveedor}</strong> · {dato.numeroDocumento}</p>
      <p>Total documentado <Money value={dato.totalDocumentado} moneda={dato.moneda} /></p><p>Situación: {estado?.text}</p>
      <p>Condición documentada: {cond?.text ?? 'No indicada'}</p>{vencimiento && <p>Vencimiento: {fecha(vencimiento)}</p>}
      {evidencia && <p className="wrap-anywhere">Respaldo: {evidencia}</p>}<p className="wrap-anywhere">Motivo: {motivo}</p>
    </div> : <form id="cxp-revision-form" className="space-y-4" onSubmit={revisar} noValidate>
      <p className="text-sm text-slate">El DTE no confirma por sí solo que el proveedor recibió el pago.</p>
      <Field label="Situación financiera" htmlFor="cxp-estado" required error={campoError('estado')} errorId="cxp-estado-error">
        <Combobox id="cxp-estado" etiqueta="Situación financiera" requerido placeholder="Selecciona una situación" valor={estado} buscar={buscarOpciones(opciones)}
          errorId={campoError('estado') ? 'cxp-estado-error' : undefined} alCambiar={v => { setEstado(v); setError(undefined) }} />
      </Field>
      <Field label="Condición documentada" htmlFor="cxp-condicion" hint={dato.condicionDocumentada ? 'Registrada en el documento.' : 'Selecciona solo si consta en el documento.'}>
        <Combobox id="cxp-condicion" etiqueta="Condición documentada" placeholder="No indicada" valor={cond} buscar={buscarOpciones(condiciones)} disabled={Boolean(dato.condicionDocumentada)} alCambiar={setCond} />
      </Field>
      <Field label="Vencimiento documentado" htmlFor="cxp-vencimiento" error={campoError('vencimiento')} errorId="cxp-vencimiento-error">
        <DateInput id="cxp-vencimiento" className={controlClassName} value={vencimiento} min={dato.fechaEmision} aria-invalid={Boolean(campoError('vencimiento'))} aria-describedby={campoError('vencimiento') ? 'cxp-vencimiento-error' : undefined} onChange={e => { setVencimiento(e.target.value); setError(undefined) }} />
      </Field>
      <Field label="Respaldo o referencia" htmlFor="cxp-evidencia" required={estado?.id === 'pendiente_confirmado'} error={campoError('evidencia')} errorId="cxp-evidencia-error">
        <Input id="cxp-evidencia" className={controlClassName} value={evidencia} maxLength={150} aria-invalid={Boolean(campoError('evidencia'))} aria-describedby={campoError('evidencia') ? 'cxp-evidencia-error' : undefined} onChange={e => { setEvidencia(e.target.value); setError(undefined) }} />
      </Field>
      <Field label="Motivo de revisión" htmlFor="cxp-motivo" required error={campoError('motivo')} errorId="cxp-motivo-error">
        <Textarea id="cxp-motivo" className={`${controlClassName} resize-none overflow-y-auto`} rows={4} maxLength={150} value={motivo} aria-invalid={Boolean(campoError('motivo'))}
          aria-describedby={campoError('motivo') ? 'cxp-motivo-restante cxp-motivo-error' : 'cxp-motivo-restante'} onChange={e => { setMotivo(e.target.value); setError(undefined) }} />
        <p id="cxp-motivo-restante" className="text-xs text-slate">{150 - motivo.length}/150</p>
      </Field>
    </form>}
    {error && !error.campo && <p role="alert" className="mt-3 text-sm text-danger">{error.texto}</p>}
  </FormDialog>
}
