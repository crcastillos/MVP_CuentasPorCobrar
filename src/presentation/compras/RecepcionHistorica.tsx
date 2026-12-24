import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import type { LineaCompra } from '../../infrastructure/http/compras'
import {
  consultarIngreso, resolverConciliacion, type AccionConciliacion, type AsignacionHistorica, type CapturaConciliacion,
  type ConciliacionesCompra, type IngresoHistorico, type RegistroConciliacion,
} from '../../infrastructure/http/inventario'
import { IngresoGuardado } from '../inventario/InventarioPanel'
import { useClaveOperacion } from '../receivables/finanzasUi'
import { BarraAcciones } from '../ui/BarraAcciones'
import { Button } from '../ui/Button'
import { controlClassName } from '../ui/controls'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { InfoNote } from '../ui/Layout'
import { Money } from '../ui/Money'
import { ErrorState } from '../ui/States'
import { EstadoRecepcion } from './compraUi'
import { fechaCompra, unidadCompra } from './formatCompra'
import { SelectInput } from '../ui/SelectInput'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { Input } from '@/presentation/shadcn/ui/input'
import { CheckboxInput } from '../ui/CheckboxInput'
import { DistribucionCantidades } from './DistribucionCantidades'
import { destinosAsignados, mostrarUnidadesDistribucion, unidadesDistribucion, validarDistribucion } from './distribucion'

type Revision = { ingreso: IngresoHistorico; accion: AccionConciliacion; original?: RegistroConciliacion }
const control = controlClassName + ' w-full min-w-0'
const normalizar = (texto?: string | null) => texto?.trim().toUpperCase()
type Respaldo = { tipo: string; numero: string | null; serie?: string | null }
const textos = {
  conciliar: 'Confirmar conciliación',
  descartar: 'Descartar coincidencia',
  corregir: 'Confirmar corrección',
}

export function RecepcionHistorica({ id, datos, lineas, refrescar, respaldo }: {
  id: number; datos: ConciliacionesCompra; lineas: LineaCompra[]; refrescar: () => void; respaldo: Respaldo
}) {
  const [revision, setRevision] = useState<Revision>()
  const [ver, setVer] = useState<number>()
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [abriendo, setAbriendo] = useState(false)
  const recepciones = useRef<HTMLHeadingElement>(null)
  const resultado = useRef<HTMLParagraphElement>(null)
  const lectura = useRef<AbortController | null>(null)
  useEffect(() => () => lectura.current?.abort(), [])

  async function corregir(registro: RegistroConciliacion) {
    setError('')
    setAbriendo(true)
    const controller = new AbortController()
    lectura.current = controller
    try {
      const ingreso = datos.candidatos.find(c => c.ingresoId === registro.ingresoId)
      if (ingreso) setRevision({ ingreso, accion: 'corregir', original: registro })
      else {
        const fisico = await consultarIngreso(registro.ingresoId, controller.signal)
        if (controller.signal.aborted) return
        setRevision({ accion: 'corregir', original: registro, ingreso: {
          ingresoId: fisico.id, fechaRecepcion: fisico.fechaRecepcion, coincidencia: 'exacta',
          tipoDocumentoRespaldo: fisico.tipoDocumentoRespaldo, numeroDocumentoRespaldo: fisico.numeroDocumentoRespaldo,
          proveedor: fisico.proveedor, lineas: fisico.lineas.filter(l => l.compraLineaNumero == null)
            .map(l => ({ ...l, unidad: l.unidad ?? null })),
        } })
      }
    } catch {
      if (!controller.signal.aborted) setError('No pudimos abrir el ingreso para corregir el vínculo. Vuelve a intentarlo.')
    } finally { if (!controller.signal.aborted) setAbriendo(false) }
  }

  function guardado(accion: AccionConciliacion) {
    setRevision(undefined)
    setMensaje(accion === 'conciliar' ? 'Se reconoció el ingreso anterior. Consulta el saldo actualizado en Recepción.'
      : accion === 'descartar' ? 'Se guardaron el motivo y la evidencia del descarte.' : 'Se guardó la corrección en el historial de conciliación.')
    refrescar()
    requestAnimationFrame(() => resultado.current?.focus())
  }

  const historial = datos.historial
  const recepcionesGuardadas = datos.recepciones
  return <div className="space-y-4">
    <p ref={resultado} tabIndex={-1} role="status" className={mensaje ? 'rounded-lg border border-success-line bg-success-soft p-3 text-sm text-success' : 'sr-only'}>{mensaje}</p>
    {error && <ErrorState message={error} />}
    {datos.candidatos.length > 0 && <>
      <InfoNote tone="warning">Encontramos ingresos que pueden corresponder a esta factura. Revísalos antes de recibir más mercancía.</InfoNote>
      <ul className="space-y-2">
        {datos.candidatos.map(c => <li key={c.ingresoId} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-3">
          <div className="min-w-0 text-sm wrap-anywhere">
            <strong>Ingreso {c.ingresoId}</strong><p>{c.numeroDocumentoRespaldo ?? 'Referencia incompleta'} · {fechaCompra(c.fechaRecepcion)}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setRevision({ ingreso: c, accion: 'conciliar' })}>Revisar ingreso existente</Button>
        </li>)}
      </ul>
    </>}
    {recepcionesGuardadas.length > 0 && <section className="space-y-2">
      <h3 ref={recepciones} tabIndex={-1} className="font-semibold">Recepciones registradas</h3>
      <ul className="divide-y divide-line">
        {recepcionesGuardadas.map(r => <li key={r.ingresoId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <span>Ingreso {r.ingresoId} · {fechaCompra(r.fechaRecepcion)}</span>
          <Button size="sm" variant="secondary" onClick={() => setVer(r.ingresoId)}>Ver ingreso</Button>
        </li>)}
      </ul>
    </section>}
    {historial.length > 0 && <section className="space-y-2">
      <h3 className="font-semibold">Historial de conciliación</h3>
      <ul className="divide-y divide-line">
        {historial.map(h => {
          const descartado = h.estado.toLowerCase().startsWith('descart')
          const vigente = h.activo ?? h.estado === 'conciliada'
          return <li key={h.id} className="space-y-2 py-3 text-sm wrap-anywhere">
            <div className="flex flex-wrap items-center gap-2">
              <strong>Ingreso {h.ingresoId}</strong>
              <EstadoRecepcion texto={descartado ? 'Coincidencia descartada' : vigente ? 'Ingreso conciliado' : 'Vínculo anterior'}
                tono={vigente && !descartado ? 'success' : 'neutral'} />
            </div>
            <p>{h.actor} · {new Date(h.fecha).toLocaleString('es-SV', { timeZone: 'America/El_Salvador' })}</p>
            {h.motivo && <p><strong>Motivo</strong> {h.motivo}</p>}
            {h.evidencia && <p><strong>Evidencia</strong> {h.evidencia}</p>}
            {h.asignaciones.length > 0 && <ul className="space-y-1 text-slate">
              {h.asignaciones.map(a => <li key={a.ingresoLineaId}>
                Línea física {a.ingresoLineaId} · Línea de factura {lineas.find(l => l.id === a.compraLineaId)?.numero ?? a.compraLineaId}
                {a.cantidad != null && ' · ' + a.cantidad + ' ' + unidadCompra(a.unidad)}
                {Boolean(a.distribucion?.length) && <ul className="ml-3 space-y-1">{a.distribucion?.map((d, i) => <li key={`${d.asignacionId ?? 'general'}-${i}`}>
                  {d.referencia ? `Presupuesto ${d.referencia} · Versión ${d.numeroVersion}` : 'Inventario general'} · {d.cantidad} {unidadCompra(a.unidad)}
                  {Boolean(d.series?.length) && <> · Series: {d.series?.join(', ')}</>}
                </li>)}</ul>}
              </li>)}
            </ul>}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setVer(h.ingresoId)}>Ver ingreso</Button>
              {vigente && !descartado && <Button size="sm" variant="secondary" disabled={abriendo} onClick={() => void corregir(h)}>
                Corregir conciliación
              </Button>}
            </div>
          </li>
        })}
      </ul>
    </section>}
    {revision && <RevisionIngreso id={id} revision={revision} lineas={lineas} respaldo={respaldo} cerrar={() => setRevision(undefined)}
      guardado={guardado} refrescar={refrescar} verRecepciones={() => {
        setRevision(undefined); requestAnimationFrame(() => recepciones.current?.focus())
      }} />}
    {ver !== undefined && <FormDialog open title={'Ingreso ' + ver} onClose={() => setVer(undefined)} size="lg">
      <IngresoGuardado id={ver} />
    </FormDialog>}
  </div>
}

function RevisionIngreso({ id, revision, lineas, cerrar, guardado, refrescar, verRecepciones, respaldo }: {
  id: number; revision: Revision; lineas: LineaCompra[]; cerrar: () => void; guardado: (accion: AccionConciliacion) => void
  refrescar: () => void; verRecepciones: () => void; respaldo: Respaldo
}) {
  const { ingreso } = revision
  function destinosPara(destino: LineaCompra, ingresoLineaId: number) {
    const anterior = revision.original?.asignaciones.find(a => a.ingresoLineaId === ingresoLineaId && a.compraLineaId === destino.id)
    return destinosAsignados(destino).map(d => {
      const previo = anterior?.distribucion?.find(x => (x.asignacionId === null ? 'general' : String(x.asignacionId)) === d.id)
      const disponible = unidadesDistribucion(d.limite), cantidadAnterior = unidadesDistribucion(previo?.cantidad ?? '0')
      return disponible !== null && cantidadAnterior !== null ? { ...d, limite: mostrarUnidadesDistribucion(disponible + cantidadAnterior) } : d
    })
  }
  const [accion, setAccion] = useState(revision.accion)
  const [seleccionadas, setSeleccionadas] = useState<Record<number, number>>(() =>
    Object.fromEntries((revision.original?.asignaciones ?? []).map(a => [a.ingresoLineaId, a.compraLineaId])))
  const [motivo, setMotivo] = useState('')
  const [evidencia, setEvidencia] = useState(revision.original?.evidencia ?? '')
  const [unidades, setUnidades] = useState<Record<number, string>>(() =>
    Object.fromEntries((revision.original?.asignaciones ?? []).map(a => [a.ingresoLineaId, a.unidad])))
  const [distribuciones, setDistribuciones] = useState<Record<number, Record<string, string>>>(() =>
    Object.fromEntries((revision.original?.asignaciones ?? []).map(a => [a.ingresoLineaId,
      Object.fromEntries((a.distribucion ?? []).map(d => [d.asignacionId === null ? 'general' : String(d.asignacionId), d.cantidad]))])))
  const [destinosSerie, setDestinosSerie] = useState<Record<number, string>>(() =>
    Object.fromEntries((revision.original?.asignaciones ?? []).flatMap(a => (a.distribucion ?? []).filter(d => d.series?.length)
      .map(d => [a.ingresoLineaId, d.asignacionId === null ? 'general' : String(d.asignacionId)]))))
  const [retirar, setRetirar] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [incierto, setIncierto] = useState(false)
  const [error, setError] = useState('')
  const [invalido, setInvalido] = useState('')
  const [codigo, setCodigo] = useState('')
  const claveOperacion = useClaveOperacion()
  const conciliar = accion !== 'descartar' && !retirar
  const comparacionConSerie = ingreso.coincidencia === 'probable' && Boolean(respaldo.serie)
    && normalizar(respaldo.numero) === normalizar(ingreso.numeroDocumentoRespaldo)
  const verificable = ingreso.coincidencia === 'exacta' || comparacionConSerie
  const faltaUnidad = ingreso.lineas.some(l => !l.unidad || (seleccionadas[l.id] && !lineas.find(x => x.id === seleccionadas[l.id])?.unidad))
  const conDistribucion = ingreso.lineas.some(l => lineas.find(x => x.id === seleccionadas[l.id])?.asignaciones?.length)
  const requiereEvidencia = accion === 'descartar' || (conciliar && (faltaUnidad || comparacionConSerie || conDistribucion))
  const requiereMotivo = accion !== 'conciliar'
  useEffect(() => { if (confirmar) document.getElementById('conciliar-confirmar')?.focus() }, [confirmar])

  function marcar(campo: string, mensaje: string) {
    setInvalido(campo)
    setError(mensaje)
    document.getElementById(campo)?.focus()
  }

  function preparar(): Omit<CapturaConciliacion, 'clave'> | undefined {
    if (requiereMotivo && !motivo.trim()) { marcar('conciliar-motivo', 'Escribe el motivo.'); return }
    const asignaciones: AsignacionHistorica[] = []
    if (conciliar) {
      for (const l of ingreso.lineas) {
        const destino = lineas.find(x => x.id === seleccionadas[l.id])
        if (!destino?.id || (l.unidad && destino.unidad && normalizar(l.unidad) !== normalizar(destino.unidad))) {
          marcar('conciliar-linea-' + l.id, 'Selecciona una línea de la factura con unidad compatible para cada línea del ingreso.')
          return
        }
        const unidad = destino.unidad ?? l.unidad ?? unidades[l.id]?.trim()
        if (!unidad) { marcar('conciliar-unidad-' + l.id, 'Ingresa la unidad que verifica el respaldo.'); return }
        let distribucion: AsignacionHistorica['distribucion']
        if (destino.asignaciones?.length) {
          const destinos = destinosPara(destino, l.id)
          const valores = l.serie ? Object.fromEntries(destinos.map(d => [d.id, destinosSerie[l.id] === d.id ? '1' : '0'])) : distribuciones[l.id] ?? {}
          const errorDistribucion = validarDistribucion(String(l.cantidad), destinos, valores, true)
          if (errorDistribucion) { marcar('conciliar-distribucion-' + l.id, errorDistribucion); return }
          distribucion = destinos.flatMap(d => {
            const valor = valores[d.id]?.trim()
            if (!valor || unidadesDistribucion(valor) === 0n) return []
            return [{ asignacionId: d.id === 'general' ? null : Number(d.id), cantidad: valor.replace(',', '.'), ...(l.serie ? { series: [l.serie] } : {}) }]
          })
        }
        asignaciones.push({ ingresoLineaId: l.id, compraLineaId: destino.id, unidad, ...(distribucion && { distribucion }) })
      }
    }
    if (requiereEvidencia && !evidencia.trim()) { marcar('conciliar-evidencia', 'Describe el respaldo que permite verificar la decisión.'); return }
    return {
      ingresoId: ingreso.ingresoId, accion, asignaciones: accion === 'descartar' ? undefined : asignaciones,
      motivo: motivo.trim() || undefined, evidencia: evidencia.trim() || undefined,
    }
  }

  async function revisar() {
    if (ocupado) return
    setError('')
    setInvalido('')
    setCodigo('')
    const datos = preparar()
    if (!datos) return
    if (!confirmar) { setConfirmar(true); return }
    const clave = claveOperacion(datos)
    setOcupado(true)
    try {
      await resolverConciliacion(id, { ...datos, clave })
      guardado(accion)
    } catch (causa) {
      const conocido = causa instanceof ApiError && causa.status < 500
      setIncierto(!conocido)
      setCodigo(conocido ? causa.codigo ?? '' : '')
      if (conocido) setConfirmar(false)
      setError(conocido
        ? causa.codigo === 'COMPRA_SALDO_INSUFICIENTE' ? 'Cambió la cantidad pendiente. Revisa el saldo actualizado. Tu selección sigue aquí.'
          : causa.codigo === 'CONCILIACION_RECEPCIONES_POSTERIORES' ? 'Hay recepciones posteriores que dependen de esta conciliación. Revisa esas recepciones antes de corregir el vínculo.'
            : causa.message
        : 'No pudimos confirmar si se guardó la decisión. Vuelve a intentarlo con esta misma selección.')
    } finally { setOcupado(false) }
  }

  const cambiar = (actualizar: () => void) => { actualizar(); setError(''); setInvalido(''); setCodigo('') }
  const estadoCampo = (campo: string) => ({
    'aria-invalid': invalido === campo,
    'aria-describedby': invalido === campo ? 'conciliar-error' : undefined,
  })
  return <FormDialog open focusTitle title={revision.accion === 'corregir' ? 'Corregir conciliación' : 'Revisar ingreso existente'}
    onClose={cerrar} saving={ocupado} size="lg" tono="atencion">
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg bg-surface-soft p-3 text-sm wrap-anywhere sm:grid-cols-2">
        <div><p><strong>Factura de compra</strong></p><p>{respaldo.tipo} · {respaldo.numero}</p>
          {respaldo.serie && <p>Serie o período {respaldo.serie}</p>}</div>
        <div><p><strong>Ingreso {ingreso.ingresoId}</strong> · {fechaCompra(ingreso.fechaRecepcion)}</p>
          <p>{ingreso.tipoDocumentoRespaldo} {ingreso.numeroDocumentoRespaldo ?? 'Referencia incompleta'}</p>
          {ingreso.proveedor && <p>{ingreso.proveedor}</p>}</div>
      </div>
      {!verificable && <InfoNote tone="warning">No se pudo comprobar que este ingreso corresponda a la factura. Revisa el respaldo antes de decidir.</InfoNote>}
      {revision.accion === 'conciliar' && <div className="flex flex-wrap gap-2">
        <Button variant={accion === 'conciliar' ? 'selected' : 'secondary'} aria-pressed={accion === 'conciliar'}
          disabled={ocupado || confirmar} onClick={() => cambiar(() => setAccion('conciliar'))}>Asignar líneas</Button>
        <Button variant={accion === 'descartar' ? 'selected' : 'secondary'} aria-pressed={accion === 'descartar'}
          disabled={ocupado || confirmar} onClick={() => cambiar(() => setAccion('descartar'))}>Descartar coincidencia</Button>
      </div>}
      <fieldset disabled={ocupado || confirmar} className="space-y-3">
        {accion === 'corregir' && <label className="flex items-center gap-2 text-sm">
          <CheckboxInput checked={retirar} onChange={e => cambiar(() => setRetirar(e.target.checked))} />Retirar el vínculo
        </label>}
        <ul className="space-y-2">
          {ingreso.lineas.map(l => {
            const campo = 'conciliar-linea-' + l.id
            const destino = lineas.find(x => x.id === seleccionadas[l.id])
            return <li key={l.id} className="grid gap-3 rounded-lg border border-line p-3 text-sm sm:grid-cols-2">
              <div className="min-w-0 wrap-anywhere">
                <p className="font-semibold">{l.producto}</p>
                <p>{l.cantidad} · {unidadCompra(l.unidad)}</p>
                <p>{l.bodega} · {l.estante} · <Money value={l.costoUnitario} /></p>
                {l.lote && <p>Lote {l.lote}</p>}{l.serie && <p>Serie {l.serie}</p>}
              </div>
              {conciliar && verificable && <div className="min-w-0 space-y-2">
                <Field label={'Línea de la factura para ' + l.producto} htmlFor={campo}>
                <SelectInput id={campo} {...estadoCampo(campo)} className={control} aria-required="true" value={seleccionadas[l.id] ?? ''}
                  onChange={e => cambiar(() => { setSeleccionadas(x => ({ ...x, [l.id]: Number(e.target.value) })); setDistribuciones(x => ({ ...x, [l.id]: {} })); setDestinosSerie(x => ({ ...x, [l.id]: '' })) })}>
                  <option value="">Selecciona una línea</option>
                  {lineas.map(x => <option key={x.id ?? x.numero} value={x.id ?? ''}
                    disabled={!x.id || Boolean(l.unidad && x.unidad && normalizar(l.unidad) !== normalizar(x.unidad))}>
                    {x.numero}. {x.descripcion} · {unidadCompra(x.unidad)} · Pendiente {x.pendiente ?? '—'}
                  </option>)}
                </SelectInput>
                </Field>
                {destino && <p className="text-xs text-slate">Comprada {destino.cantidad} · Ya recibida {destino.recibida ?? 0} · Pendiente {destino.pendiente ?? '—'}</p>}
                {destino && !l.unidad && !destino.unidad && <Field label="Unidad comprobada" htmlFor={'conciliar-unidad-' + l.id} required>
                  <Input id={'conciliar-unidad-' + l.id} {...estadoCampo('conciliar-unidad-' + l.id)} value={unidades[l.id] ?? ''}
                    className={control} maxLength={60}
                    onChange={e => cambiar(() => setUnidades(actual => ({ ...actual, [l.id]: e.target.value })))} />
                </Field>}
                {destino?.asignaciones?.length ? <div id={'conciliar-distribucion-' + l.id} tabIndex={-1}>
                  {l.serie ? <Field label={'Destino de la serie ' + l.serie} htmlFor={'conciliar-serie-' + l.id} required>
                    <SelectInput id={'conciliar-serie-' + l.id} className={control} value={destinosSerie[l.id] ?? ''}
                      onChange={e => cambiar(() => setDestinosSerie(x => ({ ...x, [l.id]: e.target.value })))}>
                      <option value="">Selecciona un destino</option>
                      {destinosPara(destino, l.id).map(d => <option key={d.id} value={d.id}>{d.nombre} · Disponible {d.limite}</option>)}
                    </SelectInput>
                  </Field> : <DistribucionCantidades modo="recepcion" capacidad={String(l.cantidad)} unidad={unidadCompra(destino.unidad)}
                    destinos={destinosPara(destino, l.id)} valores={distribuciones[l.id] ?? {}}
                    cambiar={(idDestino, cantidad) => cambiar(() => setDistribuciones(x => ({ ...x, [l.id]: { ...x[l.id], [idDestino]: cantidad } })))} />}
                </div> : null}
              </div>}
            </li>
          })}
        </ul>
        {requiereMotivo && <Field label="Motivo" htmlFor="conciliar-motivo" required>
          <Textarea id="conciliar-motivo" {...estadoCampo('conciliar-motivo')} className={control} aria-required="true"
            maxLength={500} value={motivo} onChange={e => cambiar(() => setMotivo(e.target.value))} />
        </Field>}
        <Field label={requiereEvidencia ? 'Evidencia del respaldo' : 'Evidencia del respaldo (opcional)'} htmlFor="conciliar-evidencia"
          required={requiereEvidencia} hint={conciliar && faltaUnidad ? 'Indica qué respaldo verifica que ambas cantidades usan la misma unidad.' : undefined}>
          <Textarea id="conciliar-evidencia" {...estadoCampo('conciliar-evidencia')} className={control} aria-required={requiereEvidencia}
            maxLength={500} value={evidencia} onChange={e => cambiar(() => setEvidencia(e.target.value))} />
        </Field>
      </fieldset>
      {confirmar && <InfoNote tone="warning">{accion === 'conciliar' ? '¿Reconocer este ingreso en la factura? Las existencias seguirán iguales.'
        : accion === 'descartar' ? '¿Descartar la coincidencia con esta factura?' : '¿Guardar esta corrección del vínculo? Las existencias seguirán iguales.'}</InfoNote>}
      {error && <p id="conciliar-error" role="alert" className="text-sm text-danger">{error}</p>}
      <BarraAcciones fija className="justify-end">
        <Button variant="secondary" disabled={ocupado} onClick={cerrar}>Cancelar</Button>
        {codigo === 'CONCILIACION_RECEPCIONES_POSTERIORES' && <Button variant="secondary" onClick={verRecepciones}>Ver recepciones</Button>}
        {codigo === 'COMPRA_SALDO_INSUFICIENTE' && <Button variant="secondary" onClick={refrescar}>Revisar saldo</Button>}
        {confirmar && !incierto && <Button variant="secondary" disabled={ocupado} onClick={() => setConfirmar(false)}>Volver a la revisión</Button>}
        {(!conciliar || verificable) && <Button id="conciliar-confirmar" disabled={ocupado} onClick={() => void revisar()}>
          {ocupado ? 'Guardando…' : incierto ? 'Volver a intentar' : confirmar ? textos[accion] : 'Revisar decisión'}
        </Button>}
      </BarraAcciones>
    </div>
  </FormDialog>
}
