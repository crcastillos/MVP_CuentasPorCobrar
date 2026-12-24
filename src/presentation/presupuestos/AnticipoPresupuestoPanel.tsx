import { useCallback, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { catalogosCobros } from '../../infrastructure/http/cobros'
import { confirmarAnticipo, consultarAnticipo, editarAnticipo, type CapturaAnticipo, type EstadoAnticipo } from '../../infrastructure/http/presupuestos'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Badge, Card } from '../ui/Card'
import { Combobox, type OpcionCombobox } from '../ui/Combobox'
import { Field } from '../ui/Field'
import { AlertIcon } from '../ui/Icons'
import { FormDialog } from '../ui/FormDialog'
import { Money } from '../ui/Money'
import { ErrorState, LoadingState } from '../ui/States'
import { HistorialAnticipo } from './HistorialAnticipo'

const leerCatalogos = (signal: AbortSignal) => catalogosCobros(false, signal)
const hoy = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/El_Salvador' }).format(new Date())
const control = 'w-full rounded-lg border border-line px-3 py-2'
const buscar = (opciones: OpcionCombobox[]) => async (texto: string) => ({
  results: opciones.filter(o => o.text.toLowerCase().includes(texto.trim().toLowerCase())),
})
const centavos = (valor: string) => {
  const [entero, fraccion = ''] = valor.replace(',', '.').split('.')
  return BigInt(entero) * 100n + BigInt(fraccion.padEnd(2, '0').slice(0, 2))
}
const formatoImporte = /^\d*(?:[.,]\d{0,2})?$/
const mayorQueCero = 'Escribe un importe mayor que $0.00'
const excesoDecimales = 'Usa hasta 2 decimales'
const superaTotal = 'El importe no puede superar el total del presupuesto'
const soloNumeros = 'Usa solo números y un separador decimal'
const importeConDosDecimales = (valor: string) => {
  const exacto = centavos(valor).toString().padStart(3, '0')
  return `${exacto.slice(0, -2)}.${exacto.slice(-2)}`
}
const saldo = (total: string, importe: string) => {
  const restante = (centavos(total) - centavos(importe.trim())).toString().padStart(3, '0')
  return `${restante.slice(0, -2)}.${restante.slice(-2)}`
}

export function AnticipoPresupuestoPanel({ id, version, cliente, referencia, total, abrir, revision }: {
  id: number; version: number; cliente: string; referencia: string; total: string; abrir: (id: number) => void; revision?: string
}) {
  const leer = useCallback(async (signal: AbortSignal) => {
    try { return await consultarAnticipo(id, signal) }
    catch (e) { if (e instanceof ApiError && e.status === 403) return null; throw e }
  }, [id])
  const consulta = useLecturaFinanciera(leer, revision)
  const [confirmado, setConfirmado] = useState<EstadoAnticipo>()
  const [resultado, setResultado] = useState<'registrado' | 'editado'>()
  const [formulario, setFormulario] = useState<'registrar' | 'editar'>()
  const [origen, setOrigen] = useState<HTMLButtonElement | null>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const datos = consulta.consultando ? (confirmado ?? consulta.data) : consulta.data

  if (consulta.error && !consulta.consultando)
    return <ErrorState message="No pudimos consultar el anticipo." onRetry={consulta.recargar} />
  if (datos === null) return null
  if (!datos) return <LoadingState label="Consultando anticipo…" />
  if (!datos.puedeConfirmar && !datos.anticipo) return null
  const pago = datos.anticipo
  return <Card className="space-y-3 p-4 sm:p-5">
    <h2 className="font-semibold" tabIndex={-1} ref={titulo}>Anticipo del cliente</h2>
    {pago ? <>
      <div className="flex flex-wrap gap-2" role="status">
        <Badge tone="teal">Anticipo confirmado</Badge>
        {datos.compraBajoPedidoHabilitada && <Badge tone="teal">Habilitada para compra bajo pedido</Badge>}
        {datos.requiereConciliacion && <Badge tone="warn">Requiere conciliación</Badge>}
      </div>
      {datos.requiereConciliacion && <p>El anticipo corresponde a la versión {pago.numeroVersion}. Revisa la conciliación antes de registrar otra compra.</p>}
      {pago.presupuestoId !== id && !datos.requiereConciliacion && <p>El anticipo corresponde a la versión {pago.numeroVersion}.</p>}
      {datos.eventos?.length ? <HistorialAnticipo eventos={datos.eventos} pendiente={pago.pendiente} total={pago.total} /> : <><dl className="grid gap-3 sm:grid-cols-3">
        <div><dt>Total del presupuesto</dt><dd><Money value={pago.total} /></dd></div>
        <div><dt>Anticipo recibido</dt><dd><Money value={pago.importe} /></dd></div>
        <div><dt>Pendiente</dt><dd><Money value={pago.pendiente} /></dd></div>
      </dl>
      <p className="text-sm wrap-anywhere">{pago.fechaPago.split('-').reverse().join('/')} · {pago.formaPago}
        {pago.banco && ' · ' + pago.banco} · Referencia {pago.referencia}</p>
      {pago.comentarioReferenciaCompartida && <p className="text-sm whitespace-pre-wrap wrap-anywhere">
        Comentario de referencia compartida · {pago.comentarioReferenciaCompartida}
      </p>}</>}
      {datos.puedeEditar ? <Button variant="secondary" onClick={e => { setOrigen(e.currentTarget); setFormulario('editar') }}>Editar anticipo</Button>
        : datos.motivoNoEditable && <p className="text-sm text-slate">{datos.motivoNoEditable}</p>}
      {pago.presupuestoId !== id && <Button variant="secondary" onClick={() => abrir(pago.presupuestoId)}>Ver versión aceptada</Button>}
    </> : <Button onClick={e => { setOrigen(e.currentTarget); setFormulario('registrar') }}>Registrar anticipo</Button>}
    {formulario && <FormularioAnticipo id={id} version={formulario === 'editar' && pago ? pago.numeroVersion : version} cliente={cliente} referencia={referencia} total={formulario === 'editar' && pago ? pago.total : total} origen={origen} inicial={formulario === 'editar' ? pago : null}
      cerrar={() => { setFormulario(undefined); consulta.recargar() }} aceptar={(estado, guardado) => {
        setConfirmado(estado); setResultado(guardado ? (formulario === 'editar' ? 'editado' : 'registrado') : undefined); setFormulario(undefined); consulta.recargar()
        window.requestAnimationFrame(() => titulo.current?.focus())
      }} />}
    {resultado && <p role="status">Anticipo {resultado}{resultado === 'registrado' && datos.compraBajoPedidoHabilitada ? '. Ya puedes registrar la compra bajo pedido.' : '.'}</p>}
  </Card>
}

function FormularioAnticipo({ id, version, cliente, referencia, total, origen, inicial, cerrar, aceptar }: {
  id: number; version: number; cliente: string; referencia: string; total: string; origen: HTMLElement | null
  inicial: EstadoAnticipo['anticipo']
  cerrar: () => void; aceptar: (estado: EstadoAnticipo, guardado: boolean) => void
}) {
  const catalogos = useLecturaFinanciera(leerCatalogos)
  const [clave] = useState(() => crypto.randomUUID())
  const [forma, setForma] = useState<OpcionCombobox | null>(inicial ? { id: String(inicial.formaPagoId), text: inicial.formaPago } : null)
  const [banco, setBanco] = useState<OpcionCombobox | null>(inicial?.institucionBancariaId ? { id: String(inicial.institucionBancariaId), text: inicial.banco ?? '' } : null)
  const [campos, setCampos] = useState({ fechaPago: inicial?.fechaPago ?? hoy(), importe: inicial?.importe ?? '', referencia: inicial?.referencia ?? '', cuentaOrigen: inicial?.cuentaOrigen ?? '', otroMedio: inicial?.otroMedio ?? '' })
  const [motivoEdicion, setMotivoEdicion] = useState('')
  const [revisando, setRevisando] = useState(false)
  const [incierto, setIncierto] = useState(false)
  const [reintento, setReintento] = useState(false)
  const [noDisponible, setNoDisponible] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const enCurso = useRef(false)
  const [error, setError] = useState<{ texto: string; campo?: string; codigo?: string }>()
  const [coincidencias, setCoincidencias] = useState<ApiError['referenciaCompartida']>()
  const [usarReferencia, setUsarReferencia] = useState(false)
  const [comentario, setComentario] = useState('')
  const formas = (catalogos.data?.formas ?? []).filter(x => (x.activo || String(x.id) === forma?.id) && x.codigo !== '13')
  const metodo = formas.find(x => String(x.id) === forma?.id)

  function limpiarReferencia() {
    setCoincidencias(undefined)
    setUsarReferencia(false)
    setComentario('')
  }

  function avisar(texto: string, campo?: string) {
    const visible = campo && (['fechaPago', 'importe', 'referencia', 'formaPagoId', 'motivo'].includes(campo)
      || (campo === 'comentarioReferenciaCompartida' && usarReferencia)
      || (campo === 'institucionBancariaId' && metodo && metodo.banco !== 'noAplica')
      || (campo === 'cuentaOrigen' && metodo?.cuentaOrigenObligatoria)
      || (campo === 'otroMedio' && metodo?.otroMedioObligatorio))
    setError({ texto, campo: visible ? campo : undefined })
    setRevisando(false)
    requestAnimationFrame(() => document.getElementById(visible ? 'anticipo-' + campo : 'anticipo-error')?.focus())
  }
  function campo(key: keyof typeof campos, label: string, type = 'text') {
    const campoId = 'anticipo-' + key
    return <Field label={label} htmlFor={campoId} required error={error?.campo === key ? error.texto : undefined} errorId={campoId + '-error'}>
      <input id={campoId} className={control} type={type} inputMode={key === 'importe' ? 'decimal' : undefined}
        max={type === 'date' ? hoy() : undefined} maxLength={150} required value={campos[key]}
        aria-invalid={error?.campo === key} aria-describedby={error?.campo === key ? campoId + '-error' : undefined}
        onChange={e => {
          const valor = e.target.value
          if (key === 'importe' && !formatoImporte.test(valor)) {
            setError({ campo: key, texto: /^\d*[.,]\d{3,}$/.test(valor) ? excesoDecimales : soloNumeros })
            return
          }
          setError(actual => actual?.campo === key || !actual?.campo ? undefined : actual)
          if (valor !== campos[key]) limpiarReferencia()
          setCampos(c => ({ ...c, [key]: valor }))
        }}
        onBlur={key === 'importe' ? () => {
          if (/[0-9]/.test(campos.importe)) {
            setCampos(c => ({ ...c, importe: importeConDosDecimales(c.importe) }))
          }
        } : undefined} />
    </Field>
  }

  function revisar(e: FormEvent) {
    e.preventDefault()
    if (!campos.fechaPago || campos.fechaPago > hoy()) return avisar('Indica una fecha de pago válida.', 'fechaPago')
    if (!formatoImporte.test(campos.importe)) return avisar(soloNumeros, 'importe')
    if (!/[1-9]/.test(campos.importe)) return avisar(mayorQueCero, 'importe')
    if (centavos(campos.importe) > centavos(total)) return avisar(superaTotal, 'importe')
    if (error?.campo === 'importe') return avisar(error.texto, 'importe')
    if (!metodo) return avisar('Selecciona la forma de pago.', 'formaPagoId')
    if (metodo.banco === 'obligatorio' && !banco) return avisar('Selecciona el banco.', 'institucionBancariaId')
    if (!campos.referencia.trim()) return avisar('Ingresa la referencia del pago o el número de recibo.', 'referencia')
    if (coincidencias && !usarReferencia) return avisar('Revisa la referencia antes de continuar.', 'referencia')
    if (usarReferencia && !comentario.trim())
      return avisar('Explica por qué usas la misma referencia.', 'comentarioReferenciaCompartida')
    if (inicial && !motivoEdicion.trim()) return avisar('Escribe el motivo de la edición.', 'motivo')
    if (metodo.cuentaOrigenObligatoria && !campos.cuentaOrigen.trim()) return avisar('Ingresa la cuenta de origen.', 'cuentaOrigen')
    if (metodo.otroMedioObligatorio && !campos.otroMedio.trim()) return avisar('Describe el medio de pago.', 'otroMedio')
    setError(undefined)
    setCampos(c => ({ ...c, importe: importeConDosDecimales(c.importe) }))
    setRevisando(true)
    requestAnimationFrame(() => document.getElementById('anticipo-revision')?.focus())
  }

  async function confirmar() {
    if (!metodo || enCurso.current) return
    const captura: CapturaAnticipo = {
      clave, fechaPago: campos.fechaPago, importe: campos.importe.trim().replace(',', '.'),
      referencia: campos.referencia, formaPagoId: metodo.id,
      institucionBancariaId: banco ? Number(banco.id) : undefined,
      cuentaOrigen: metodo.cuentaOrigenObligatoria ? campos.cuentaOrigen : undefined,
      otroMedio: metodo.otroMedioObligatorio ? campos.otroMedio : undefined,
      comprobanteReferenciaCompartida: usarReferencia ? coincidencias?.comprobante : undefined,
      comentarioReferenciaCompartida: usarReferencia ? comentario.trim() : undefined,
    }
    enCurso.current = true
    setGuardando(true)
    setError(undefined)
    try { aceptar(await (inicial ? editarAnticipo(id, { ...captura, revision: inicial.revision, motivo: motivoEdicion.trim() }) : confirmarAnticipo(id, captura)), true) }
    catch (e) {
      if (e instanceof ApiError && e.status === 400) { setIncierto(false); avisar(e.message, e.campo); return }
      const conocido = e instanceof ApiError && [403, 404, 409].includes(e.status)
      setIncierto(!conocido)
      setReintento(false)
      const codigo = conocido ? e.codigo : undefined
      if (e instanceof ApiError && codigo === 'ANTICIPO_REFERENCIA_COMPARTIDA' && e.referenciaCompartida) {
        setCoincidencias(e.referenciaCompartida)
        setUsarReferencia(false)
        setRevisando(false)
        requestAnimationFrame(() => document.getElementById('anticipo-referencia-compartida')?.focus())
        return
      }
      if (e instanceof ApiError && codigo === 'ANTICIPO_PAGO_DUPLICADO') { avisar(e.message, 'referencia'); return }
      if (codigo === 'ANTICIPO_SIN_CAMBIOS') { avisar('No hay cambios para guardar. Puedes volver a editar el anticipo.'); return }
      if (inicial && codigo === 'ANTICIPO_REVISION_CAMBIO') {
        setNoDisponible(true)
        setError({ texto: 'El anticipo cambió mientras lo editabas. Revisa los datos actuales antes de guardar.' })
        requestAnimationFrame(() => document.getElementById('anticipo-error')?.focus())
        return
      }
      if (inicial && e instanceof ApiError && codigo === 'ANTICIPO_NO_EDITABLE') {
        setNoDisponible(true)
        setError({ texto: e.message })
        requestAnimationFrame(() => document.getElementById('anticipo-error')?.focus())
        return
      }
      setError({ codigo, texto: codigo === 'ANTICIPO_YA_CONFIRMADO' ? 'Este presupuesto ya tiene un anticipo registrado.'
        : codigo === 'ANTICIPO_VERSION_NO_DISPONIBLE' ? 'El presupuesto cambió mientras registrabas el anticipo. Revisa la versión actual antes de continuar.'
        : conocido ? e.message : 'No pudimos confirmar si se registró el anticipo. Consulta el estado antes de volver a intentarlo.' })
      requestAnimationFrame(() => document.getElementById('anticipo-error')?.focus())
    } finally { enCurso.current = false; setGuardando(false) }
  }

  async function consultarEstado() {
    setGuardando(true)
    try {
      const estado = await consultarAnticipo(id, new AbortController().signal)
      if (inicial && estado.anticipo) {
        const cambio = estado.anticipo.revision !== inicial.revision
        setNoDisponible(cambio || !estado.puedeEditar)
        setReintento(!cambio && estado.puedeEditar)
        setError({ texto: cambio ? 'El anticipo cambió mientras lo editabas. Revisa los datos actuales antes de guardar.'
          : estado.puedeEditar ? 'No se observan cambios guardados. Puedes volver a intentarlo.' : 'Este anticipo ya no está disponible para editar. Revisa los datos actuales.' })
        return
      }
      if (estado.anticipo) { aceptar(estado, false); return }
      setReintento(incierto && estado.puedeConfirmar)
      setNoDisponible(!estado.puedeConfirmar)
      setError({ texto: estado.puedeConfirmar
        ? 'Todavía no aparece un anticipo registrado. Puedes volver a intentarlo.'
        : 'Esta versión ya no está disponible para registrar el anticipo. Puedes cerrar y revisar el presupuesto.' })
    } catch { setError({ ...error, texto: 'No pudimos consultar el estado. Inténtalo de nuevo.' }) }
    finally { setGuardando(false) }
  }

  const accionEstado = noDisponible ? (inicial ? 'Revisar datos actuales' : 'Revisar presupuesto')
    : incierto && !reintento ? 'Consultar estado'
    : error?.codigo === 'ANTICIPO_YA_CONFIRMADO' ? 'Ver anticipo'
    : error?.codigo === 'ANTICIPO_VERSION_NO_DISPONIBLE' ? 'Revisar estado actualizado' : undefined
  return <FormDialog open title={inicial ? 'Editar anticipo' : 'Registrar anticipo'} subtitle={`${referencia} · Versión ${version}`} onClose={cerrar}
    saving={guardando} returnFocusTo={origen} permitirDesplegables footer={revisando ? <>
      <Button variant="secondary" disabled={guardando || incierto} onClick={() => {
        setRevisando(false); setError(undefined)
        requestAnimationFrame(() => document.getElementById('anticipo-importe')?.focus())
      }}>Volver a editar</Button>
      <Button disabled={guardando} onClick={() => {
        if (noDisponible) cerrar()
        else void (accionEstado ? consultarEstado() : confirmar())
      }}>
        {guardando ? 'Procesando…' : accionEstado ?? (incierto ? 'Volver a intentar' : inicial ? 'Guardar cambios' : 'Confirmar anticipo')}
      </Button>
    </> : <>
      <Button variant="secondary" onClick={cerrar}>Cancelar</Button>
      <Button type="submit" form="anticipo-formulario" disabled={!catalogos.data}>Revisar anticipo</Button>
    </>}>
    {revisando ? <div className="space-y-5">
      <div>
        <h3 id="anticipo-revision" tabIndex={-1} className="inline-block rounded-sm text-lg font-semibold text-navy">Revisa el pago recibido</h3>
        <p className="mt-1 text-sm leading-5 text-slate">{inicial ? 'Comprueba los cambios antes de guardarlos para esta versión.' : 'Comprueba los datos antes de confirmar el anticipo para esta versión.'}</p>
        <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate">Cliente</p>
        <p className="mt-0.5 font-semibold text-navy wrap-anywhere">{cliente}</p>
      </div>
      <section aria-labelledby="anticipo-resumen-titulo" className="space-y-2.5">
        <h4 id="anticipo-resumen-titulo" className="text-sm font-semibold text-navy">Resumen del presupuesto</h4>
        <dl className="grid gap-2 sm:grid-cols-3">
          <div className="min-w-0 rounded-lg border border-line bg-surface px-3 py-2.5">
            <dt className="text-xs font-medium text-slate">Total del presupuesto</dt>
            <dd className="mt-1 text-lg font-semibold text-navy wrap-anywhere"><Money value={total} /></dd>
          </div>
          <div className="min-w-0 rounded-lg border border-sky-line bg-sky-soft px-3 py-2.5">
            <dt className="text-xs font-medium text-sky-deep">{usarReferencia ? 'Importe asignado a este presupuesto' : 'Anticipo recibido'}</dt>
            <dd className="mt-1 text-xl font-bold text-sky-deep wrap-anywhere"><Money value={campos.importe.trim().replace(',', '.')} /></dd>
          </div>
          <div className="min-w-0 rounded-lg border border-warn-line bg-warn-soft px-3 py-2.5">
            <dt className="text-xs font-medium text-warn-deep">Saldo pendiente</dt>
            <dd className="mt-1 text-lg font-semibold text-warn-deep wrap-anywhere"><Money value={saldo(total, campos.importe)} /></dd>
            {centavos(total) === centavos(campos.importe) && <p className="mt-0.5 text-xs text-warn-deep">Sin saldo pendiente</p>}
          </div>
        </dl>
        {usarReferencia && <p className="text-xs leading-5 text-slate">Este importe corresponde únicamente a este presupuesto.</p>}
      </section>
      <section aria-labelledby="anticipo-pago-titulo" className="space-y-2.5 border-t border-line pt-4">
        <h4 id="anticipo-pago-titulo" className="text-sm font-semibold text-navy">Datos del pago</h4>
        <dl className="grid gap-x-5 gap-y-3 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-slate">Fecha de pago</dt><dd className="mt-0.5 font-medium text-navy">{campos.fechaPago.split('-').reverse().join('/')}</dd></div>
          <div><dt className="text-xs text-slate">Forma de pago</dt><dd className="mt-0.5 font-medium text-navy wrap-anywhere">{forma?.text}</dd></div>
          <div><dt className="text-xs text-slate">Referencia del pago</dt><dd className="mt-0.5 font-medium text-navy wrap-anywhere">{campos.referencia}</dd></div>
          {banco && <div><dt className="text-xs text-slate">Banco</dt><dd className="mt-0.5 font-medium text-navy wrap-anywhere">{banco.text}</dd></div>}
          {metodo?.cuentaOrigenObligatoria && <div><dt className="text-xs text-slate">Cuenta de origen</dt><dd className="mt-0.5 font-medium text-navy wrap-anywhere">{campos.cuentaOrigen}</dd></div>}
          {metodo?.otroMedioObligatorio && <div><dt className="text-xs text-slate">Medio de pago</dt><dd className="mt-0.5 font-medium text-navy wrap-anywhere">{campos.otroMedio}</dd></div>}
        </dl>
      </section>
      {usarReferencia && <section aria-labelledby="anticipo-motivo-titulo" className="rounded-lg border border-line bg-surface-muted px-3 py-3">
        <h4 id="anticipo-motivo-titulo" className="text-xs font-semibold text-navy">Motivo de referencia compartida · Uso interno</h4>
        <p className="mt-1 text-sm text-navy whitespace-pre-wrap wrap-anywhere">{comentario.trim()}</p>
      </section>}
      {inicial && <section className="rounded-lg border border-line bg-surface-muted px-3 py-3">
        <h4 className="text-xs font-semibold text-navy">Motivo de edición · Uso interno</h4>
        <p className="mt-1 text-sm text-navy whitespace-pre-wrap wrap-anywhere">{motivoEdicion.trim()}</p>
      </section>}
    </div> : <form id="anticipo-formulario" className="space-y-3" onSubmit={revisar} noValidate>
      <p>Total de la oferta <Money value={total} /></p>
      {catalogos.error ? <ErrorState message="No pudimos cargar las formas de pago." onRetry={catalogos.recargar} />
        : !catalogos.data ? <LoadingState label="Cargando formas de pago…" /> : <>
          {campo('fechaPago', 'Fecha de pago', 'date')}
          {campo('importe', 'Importe recibido')}
          <Field label="Forma de pago" htmlFor="anticipo-formaPagoId" required errorId="anticipo-forma-error"
            error={error?.campo === 'formaPagoId' ? error.texto : undefined}>
            <Combobox id="anticipo-formaPagoId" etiqueta="Forma de pago" requerido placeholder="Selecciona una forma"
              errorId={error?.campo === 'formaPagoId' ? 'anticipo-forma-error' : undefined}
              valor={forma} buscar={buscar(formas.map(x => ({ id: String(x.id), text: '(' + x.codigo + ') ' + x.nombre })))}
              alCambiar={v => { setForma(v); setBanco(null); setError(undefined); limpiarReferencia() }} />
          </Field>
          {metodo && metodo.banco !== 'noAplica' && <Field label="Banco" htmlFor="anticipo-institucionBancariaId" required={metodo.banco === 'obligatorio'}
            errorId="anticipo-banco-error" error={error?.campo === 'institucionBancariaId' ? error.texto : undefined}>
            <Combobox id="anticipo-institucionBancariaId" etiqueta="Banco" placeholder="Selecciona un banco" requerido={metodo.banco === 'obligatorio'}
              errorId={error?.campo === 'institucionBancariaId' ? 'anticipo-banco-error' : undefined}
              valor={banco} buscar={buscar(catalogos.data.bancos.filter(x => x.activo).map(x => ({ id: String(x.id), text: x.nombre })))}
              alCambiar={v => { setBanco(v); setError(undefined); limpiarReferencia() }} />
          </Field>}
          {campo('referencia', 'Referencia del pago')}
          {coincidencias && <div className="space-y-3 rounded-lg border border-warn/20 bg-warn-soft p-3 text-sm text-warn">
            <p id="anticipo-referencia-compartida" tabIndex={-1} role="status" className="flex items-start gap-2">
              <AlertIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>Esta referencia ya se registró para este banco en los presupuestos {coincidencias.presupuestos
                .map(p => `P-${p.referencia} (versión ${p.version})`).join(', ')}. Revisa la referencia o indica por qué deseas usarla nuevamente.</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => {
                limpiarReferencia(); setError(undefined); document.getElementById('anticipo-referencia')?.focus()
              }}>Corregir referencia</Button>
              {!usarReferencia && <Button size="sm" variant="secondary" onClick={() => {
                setUsarReferencia(true); setError(undefined)
                requestAnimationFrame(() => document.getElementById('anticipo-comentarioReferenciaCompartida')?.focus())
              }}>Usar la misma referencia</Button>}
            </div>
            {usarReferencia && <Field label="Comentario" htmlFor="anticipo-comentarioReferenciaCompartida"
              required error={error?.campo === 'comentarioReferenciaCompartida' ? error.texto : undefined} errorId="anticipo-comentario-error">
              <textarea id="anticipo-comentarioReferenciaCompartida" className={`${control} resize-none overflow-y-auto bg-surface text-foreground`}
                rows={4} maxLength={150} required value={comentario}
                aria-invalid={error?.campo === 'comentarioReferenciaCompartida'}
                aria-describedby={error?.campo === 'comentarioReferenciaCompartida'
                  ? 'anticipo-comentario-restante anticipo-comentario-error' : 'anticipo-comentario-restante'}
                onChange={e => { setComentario(e.target.value); setError(undefined) }} />
              <p id="anticipo-comentario-restante" className="text-xs">
                {150 - comentario.length}/150{comentario.length === 150 && ' · Límite de 150 caracteres'}
              </p>
            </Field>}
          </div>}
          {metodo?.cuentaOrigenObligatoria && campo('cuentaOrigen', 'Cuenta de origen')}
          {metodo?.otroMedioObligatorio && campo('otroMedio', 'Otro medio de pago')}
          {inicial && <Field label="Motivo de edición" htmlFor="anticipo-motivo" required
            error={error?.campo === 'motivo' ? error.texto : undefined} errorId="anticipo-motivo-error">
            <textarea id="anticipo-motivo" className={`${control} resize-none overflow-y-auto bg-surface text-foreground`}
              rows={4} maxLength={150} required value={motivoEdicion} aria-invalid={error?.campo === 'motivo'}
              aria-describedby={error?.campo === 'motivo' ? 'anticipo-motivo-restante anticipo-motivo-error' : 'anticipo-motivo-restante'}
              onChange={e => { setMotivoEdicion(e.target.value); setError(undefined) }} />
            <p id="anticipo-motivo-restante" className="text-xs text-slate">{150 - motivoEdicion.length}/150{motivoEdicion.length === 150 && ' · Límite de 150 caracteres'}</p>
          </Field>}
        </>}
    </form>}
    {error && (revisando || !error.campo) && <p id="anticipo-error" tabIndex={-1} role="alert" className="mt-3 text-sm text-danger">{error.texto}</p>}
  </FormDialog>
}
