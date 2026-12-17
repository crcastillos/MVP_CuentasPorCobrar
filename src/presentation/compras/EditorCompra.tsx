import { useId, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import {
  consultarCompra, consultarEdicionCompra, editarCompra,
  type DestinoCompra, type DocumentoEdicionCompra, type EstadoEdicionCompra, type LineaCompra,
  type LineaEdicionCompra, type ResumenCompra, type SolicitudEdicionCompra,
} from '../../infrastructure/http/compras'
import { BarraAcciones } from '../ui/BarraAcciones'
import { Button } from '../ui/Button'
import { TextareaInput, TextInput } from '../ui/controls'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { InfoNote } from '../ui/Layout'
import { DestinoLinea } from './compraUi'
import { bloqueoCambioDestino, unidadCompra } from './formatCompra'
import { CheckboxInput } from '../ui/CheckboxInput'

const camposDocumento = [
  ['tipo', 'Tipo de documento', 60],
  ['numeroDocumento', 'Número completo', 100],
  ['fechaEmision', 'Fecha de emisión', 10],
  ['moneda', 'Código de moneda', 3],
  ['total', 'Total documentado', 19],
  ['impuestos', 'Impuestos', 19],
  ['descuentos', 'Descuentos', 19],
  ['cargos', 'Cargos', 19],
  ['seriePeriodo', 'Serie o período documentado', 60],
  ['evidenciaDistincion', 'Respaldo que distingue la factura', 500],
] as const satisfies readonly (readonly [keyof DocumentoEdicionCompra, string, number])[]
const camposLinea = [
  ['descripcion', 'Descripción documentada', 500],
  ['cantidad', 'Cantidad documentada', 19],
  ['unidad', 'Unidad documentada', 60],
  ['importe', 'Importe documentado', 19],
] as const
type CampoLinea = typeof camposLinea[number][0]
type ValoresLinea = Record<CampoLinea, string>
type CambiosLinea = Partial<ValoresLinea>
const camposImporte = new Set(['total', 'impuestos', 'descuentos', 'cargos', 'importe'])
const camposReferencia = new Set(['tipo', 'numeroDocumento', 'fechaEmision', 'seriePeriodo'])
const erroresConcurrentes = new Set([
  'COMPRA_EDICION_DESACTUALIZADA',
  'COMPRA_COMPENSACION_REQUIERE_CONFIRMACION', 'COMPRA_EDICION_CLAVE_REUTILIZADA',
])
const decimal = (texto: string) => texto.trim().replace(',', '.')
const valor = (numero: string | number | null | undefined) => numero == null ? '' : String(numero)
const cantidadVisible = (cantidad: number | string) => String(cantidad).replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1')
const destinoTexto = (destino: DestinoCompra) => destino === 'inventario' ? 'Inventario' : 'Consumo o gasto'

function datosDocumento(compra: ResumenCompra): DocumentoEdicionCompra {
  const { datos } = compra
  return {
    tipo: compra.tipo, numeroDocumento: compra.numeroDocumento ?? datos.numeroControl ?? '', fechaEmision: datos.fechaEmision,
    moneda: datos.moneda, total: valor(datos.totalExacto ?? datos.total), impuestos: valor(compra.impuestosExactos ?? compra.impuestos),
    descuentos: valor(compra.descuentosExactos ?? compra.descuentos), cargos: valor(compra.cargosExactos ?? compra.cargos),
    seriePeriodo: compra.seriePeriodo ?? '', evidenciaDistincion: compra.evidenciaDistincion ?? '',
  }
}

const valoresLinea = (linea: LineaCompra): ValoresLinea => ({
  descripcion: linea.descripcion, cantidad: valor(linea.cantidad), unidad: linea.unidad ?? '',
  importe: valor(linea.importeExacto ?? linea.importe),
})

export function EditorCompra({ compraId, base, estado, lineaId, cerrar, actualizado, guardado }: {
  compraId: number
  base: ResumenCompra
  estado: EstadoEdicionCompra
  lineaId?: number
  cerrar: () => void
  actualizado: () => void
  guardado: (mensaje: string) => void
}) {
  const id = useId()
  const [actual, setActual] = useState({ compra: base, edicion: estado })
  const [destino] = useState<DestinoCompra>(() => estado.lineas.find(l => l.id === lineaId)?.destino === 'gasto' ? 'inventario' : 'gasto')
  const [documento, setDocumento] = useState<Partial<DocumentoEdicionCompra>>({})
  const [lineas, setLineas] = useState<Record<number, CambiosLinea>>({})
  const [observacion, setObservacion] = useState<string>()
  const [motivo, setMotivo] = useState('')
  const [confirmada, setConfirmada] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [desactualizada, setDesactualizada] = useState(false)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState<{ mensaje: string; campo?: string }>()
  const [incierto, setIncierto] = useState(false)
  const pendiente = useRef<SolicitudEdicionCompra | null>(null)
  const editaLinea = lineaId !== undefined
  const linea = actual.edicion.lineas.find(l => l.id === lineaId)
  const detalleLinea = actual.compra.lineas.find(l => l.id === lineaId)
  const compensar = linea?.estado === 'requiere_compensacion' && destino === 'gasto'
  const documentoDisponible = actual.edicion.puedeEditarDocumento && actual.compra.origen === 'manual'
  const anteriores = datosDocumento(actual.compra)
  const observacionAnterior = actual.edicion.observacion ?? actual.compra.observacion ?? ''
  const motivoBloqueo = editaLinea && !linea ? 'La línea ya no está disponible.'
    : linea?.estado === 'bloqueada' ? bloqueoCambioDestino(linea)
      : !actual.edicion.editable ? 'El estado de la compra impide guardar cambios.'
        : editaLinea && destino === linea?.destino ? 'La línea ya tiene el destino que elegiste.' : undefined
  const cambiosDocumento = Object.keys(documento).length > 0
  const cambiosLinea = Object.entries(lineas)
  const cambioObservacion = observacion !== undefined && observacion !== observacionAnterior
  const hayCambios = editaLinea || cambioObservacion || cambiosDocumento || cambiosLinea.length > 0
  const estadoCambio = !editaLinea && !documentoDisponible && (cambiosDocumento || cambiosLinea.length > 0)
  const referenciaCambio = !actual.edicion.puedeEditarReferencia && Object.keys(documento).some(k => camposReferencia.has(k))
  const observacionBloqueada = cambioObservacion && !actual.edicion.puedeEditarObservacion
  const lineaCambio = cambiosLinea.some(([idLinea]) => !actual.edicion.lineas.find(l => l.id === Number(idLinea))?.puedeEditarDatos)
  const capturaBloqueada = estadoCambio || referenciaCambio || observacionBloqueada || lineaCambio

  function enfocar(campo: string) {
    requestAnimationFrame(() => document.getElementById(id + '-' + campo)?.focus())
  }

  function invalidar(mensaje: string, campo?: string) {
    const control = campo && document.getElementById(id + '-' + campo)
    setError({ mensaje, campo: control ? campo : undefined })
    if (control && campo) enfocar(campo)
    else requestAnimationFrame(() => document.getElementById(id + '-aviso')?.focus())
  }

  async function releer() {
    setOcupado(true)
    try {
      const signal = AbortSignal.timeout(15000)
      const edicion = await consultarEdicionCompra(compraId, signal)
      const compra = await consultarCompra(compraId, signal)
      if (!editaLinea && edicion.revision !== (await consultarEdicionCompra(compraId, signal)).revision) {
        invalidar('La compra volvió a cambiar. Actualiza la revisión otra vez. Tu captura sigue aquí.')
        return
      }
      setActual({ compra, edicion })
      setDesactualizada(false)
      setConfirmada(false)
      setError(undefined)
      setAviso('Actualizamos el estado de la compra. Conservamos tu captura. Revisa los cambios y el impacto antes de guardar.')
      actualizado()
      enfocar('aviso')
    } catch {
      invalidar('No pudimos actualizar la compra. Tu captura sigue aquí.')
    } finally { setOcupado(false) }
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (ocupado || desactualizada || motivoBloqueo || capturaBloqueada || !hayCambios) return
    if (!motivo.trim()) { invalidar('Escribe el motivo del cambio.', 'motivo'); return }
    if (compensar && !confirmada) { invalidar('Confirma que revisaste las unidades que saldrán del inventario.', 'impacto'); return }
    const datos = { ...anteriores, ...documento }
    const documentoGuardado = cambiosDocumento ? {
      tipo: datos.tipo.trim(), numeroDocumento: datos.numeroDocumento.trim(), fechaEmision: datos.fechaEmision,
      moneda: datos.moneda.trim().toUpperCase(), total: decimal(datos.total),
      impuestos: decimal(datos.impuestos ?? '') || undefined, descuentos: decimal(datos.descuentos ?? '') || undefined,
      cargos: decimal(datos.cargos ?? '') || undefined, seriePeriodo: datos.seriePeriodo?.trim() || undefined,
      evidenciaDistincion: datos.evidenciaDistincion?.trim() || undefined,
    } : undefined
    const cambios: SolicitudEdicionCompra['lineas'] = linea ? [{ id: linea.id, destino }]
      : cambiosLinea.flatMap(([idLinea, datos]) => {
        const actualLinea = actual.edicion.lineas.find(l => l.id === Number(idLinea))
        if (!actualLinea?.destino) return []
        return [{
          id: actualLinea.id, destino: actualLinea.destino,
          ...Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, k === 'cantidad' || k === 'importe' ? decimal(v) : v.trim()])),
        }]
      })
    const solicitud: SolicitudEdicionCompra = incierto && pendiente.current ? pendiente.current : {
      revision: actual.edicion.revision, clave: crypto.randomUUID(), motivo: motivo.trim(),
      observacion: !editaLinea && cambioObservacion ? observacion?.trim() : undefined,
      documento: documentoGuardado, lineas: cambios, confirmarCompensacion: Boolean(compensar && confirmada),
    }
    pendiente.current = solicitud
    setOcupado(true)
    setError(undefined)
    setAviso('')
    try {
      await editarCompra(compraId, solicitud)
      guardado(editaLinea ? `Cambiaste el destino de la línea ${linea?.numero} a ${destinoTexto(destino)}.` : 'Guardaste los cambios de la compra.')
    } catch (causa) {
      if (causa instanceof ApiError && causa.status >= 400 && causa.status < 500) {
        setIncierto(false)
        if (causa.codigo && erroresConcurrentes.has(causa.codigo)) {
          setDesactualizada(true)
          invalidar('Cambió la situación de esta compra mientras editabas. Actualiza la revisión. Tu captura sigue aquí.')
        } else {
          const entrada = Object.entries(causa.errors ?? {})[0]
          const clave = (causa.campo ?? entrada?.[0])?.replace(/^\$\.?/, '').replace(/\[(\d+)\]/g, '-$1').replaceAll('.', '-')
          const campo = camposDocumento.some(([k]) => k === clave) ? 'documento-' + clave : clave
          invalidar(causa.status === 403 ? 'Tu cuenta no puede guardar esta edición.' : entrada?.[1][0] ?? causa.message, campo)
        }
      } else {
        setIncierto(true)
        invalidar('No pudimos confirmar si se guardó el cambio. Tu captura sigue aquí. Vuelve a intentar la misma operación.')
      }
    } finally { setOcupado(false) }
  }

  const editarCampo = (campo: string, texto: string, cambiar: (texto: string) => void) => {
    cambiar(texto)
    if (error?.campo === campo) setError(undefined)
  }
  const atributos = (campo: string) => ({
    id: id + '-' + campo,
    'aria-invalid': error?.campo === campo || undefined,
    'aria-describedby': error?.campo === campo ? id + '-error' : undefined,
  })

  return <FormDialog open focusTitle title={editaLinea ? `Cambiar destino de la línea ${linea?.numero ?? detalleLinea?.numero}` : 'Editar compra'}
    size={editaLinea ? 'md' : 'lg'} onClose={cerrar} saving={ocupado} tono={editaLinea ? 'atencion' : 'proceso'}
    subtitle={[base.proveedor, base.numeroDocumento].filter(Boolean).join(' · ') || undefined}>
    <form className="space-y-4" onSubmit={e => void guardar(e)}>
      {aviso && !error && <p id={id + '-aviso'} tabIndex={-1} role="status" className="rounded-lg border border-sky-line bg-sky-soft p-3 text-sm text-sky-deep">{aviso}</p>}
      {motivoBloqueo && <InfoNote tone="danger">{motivoBloqueo}</InfoNote>}
      {estadoCambio && <InfoNote tone="warning" action={<Button size="sm" variant="secondary" onClick={() => { setDocumento({}); setLineas({}) }}>
        Quitar cambios documentados
      </Button>}>La compra ya tiene movimientos que impiden cambiar sus datos documentados.</InfoNote>}
      {referenciaCambio && !estadoCambio && <InfoNote tone="warning" action={<Button size="sm" variant="secondary"
        onClick={() => setDocumento(prev => Object.fromEntries(Object.entries(prev).filter(([k]) => !camposReferencia.has(k))))}>
        Quitar cambios de referencia
      </Button>}>La compra ya tiene una recepción. Su referencia documentada queda protegida.</InfoNote>}
      {observacionBloqueada && <InfoNote tone="warning" action={<Button size="sm" variant="secondary" onClick={() => setObservacion(undefined)}>
        Quitar cambio de observación
      </Button>}>La compra ya tiene movimientos que impiden cambiar la observación.</InfoNote>}
      {(lineaCambio && !estadoCambio) && <InfoNote tone="warning">Algunas líneas de tu captura ya están bloqueadas. Revisa los avisos de cada línea.</InfoNote>}
      <fieldset disabled={ocupado || incierto || desactualizada} className="min-w-0 space-y-4">
        {editaLinea ? <>
          {detalleLinea && <p className="font-semibold wrap-anywhere">{detalleLinea.descripcion}</p>}
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="space-y-1"><dt>Destino actual</dt><dd><DestinoLinea destino={linea?.destino} /></dd></div>
            <div className="space-y-1"><dt>Nuevo destino</dt><dd><DestinoLinea destino={destino} /></dd></div>
          </dl>
          {compensar && linea && <ImpactoLinea id={id} linea={linea} unidad={linea.unidad ?? detalleLinea?.unidad}
            confirmada={confirmada} confirmar={confirmar => {
              setConfirmada(confirmar)
              if (error?.campo === 'impacto') setError(undefined)
            }} error={error?.campo === 'impacto' ? error.mensaje : undefined} />}
          {!compensar && destino === 'inventario' && !motivoBloqueo &&
            <InfoNote>La línea quedará pendiente de recepción. Registra el ingreso físico desde Bodega.</InfoNote>}
        </> : <>
          <Field label="Observación interna" htmlFor={id + '-observacion'} error={error?.campo === 'observacion' ? error.mensaje : undefined} errorId={id + '-error'}>
            {!actual.edicion.puedeEditarObservacion && <p className="text-sm text-slate">El historial de la compra impide cambiar la observación.</p>}
            <TextareaInput {...atributos('observacion')} maxLength={500} rows={3} readOnly={!actual.edicion.puedeEditarObservacion}
              value={observacion ?? observacionAnterior} onChange={e => editarCampo('observacion', e.target.value, setObservacion)} />
          </Field>
          {documentoDisponible && <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2">
            <legend className="mb-2 font-semibold">Datos documentados</legend>
            {!actual.edicion.puedeEditarReferencia && <p className="text-sm text-slate sm:col-span-2">
              La referencia del documento está protegida porque la compra ya tiene historial de recepción.
            </p>}
            {camposDocumento.map(([k, nombre, max], i) => {
              const campo = 'documento-' + k
              const obligatorio = i < 5
              return <Field key={k} label={nombre} htmlFor={id + '-' + campo} required={obligatorio}
                error={error?.campo === campo ? error.mensaje : undefined} errorId={id + '-error'}>
                <TextInput {...atributos(campo)} type={k === 'fechaEmision' ? 'date' : 'text'} required={obligatorio}
                  readOnly={camposReferencia.has(k) && !actual.edicion.puedeEditarReferencia}
                  inputMode={camposImporte.has(k) ? 'decimal' : undefined} maxLength={max}
                  pattern={k === 'moneda' ? '[A-Za-z]{3}' : camposImporte.has(k) ? '[0-9]+([.,][0-9]{1,2})?' : undefined}
                  value={documento[k] ?? anteriores[k] ?? ''} onChange={e => editarCampo(campo, e.target.value, texto => {
                    setDocumento(prev => {
                      const siguiente = { ...prev, [k]: texto }
                      if (texto === (anteriores[k] ?? '')) delete siguiente[k]
                      return siguiente
                    })
                  })} />
              </Field>
            })}
          </fieldset>}
          {documentoDisponible && actual.compra.lineas.length > 0 && <fieldset className="min-w-0 space-y-3">
            <legend className="mb-2 font-semibold">Líneas documentadas</legend>
            {actual.compra.lineas.map((l, i) => {
              if (l.id === undefined) return null
              const idLinea = l.id
              const permiso = actual.edicion.lineas.find(s => s.id === idLinea)
              const previos = valoresLinea(l)
              const disponible = permiso?.puedeEditarDatos && permiso.destino !== null
              return <fieldset key={idLinea} className="grid min-w-0 gap-3 rounded-lg border border-line p-3 sm:grid-cols-2">
                <legend className="px-1 text-sm font-semibold wrap-anywhere">Línea {l.numero}{!disponible && ' · ' + l.descripcion}</legend>
                {disponible ? camposLinea.map(([k, nombre, max]) => {
                  const campo = 'lineas-' + i + '-' + k
                  const numerico = k === 'cantidad' || k === 'importe'
                  return <Field key={k} label={nombre} htmlFor={id + '-' + campo}
                    error={error?.campo === campo ? error.mensaje : undefined} errorId={id + '-error'}>
                    <TextInput {...atributos(campo)} maxLength={max} inputMode={numerico ? 'decimal' : undefined}
                      readOnly={k === 'unidad' && Number(permiso?.cantidadRecibida) > 0}
                      pattern={numerico ? `[0-9]+([.,][0-9]{1,${k === 'importe' ? 2 : 4}})?` : undefined}
                      value={lineas[idLinea]?.[k] ?? previos[k]} onChange={e => editarCampo(campo, e.target.value, texto => {
                        setLineas(prev => {
                          const cambio = { ...prev[idLinea], [k]: texto }
                          if (texto === previos[k]) delete cambio[k]
                          const siguiente = { ...prev, [idLinea]: cambio }
                          if (!Object.keys(cambio).length) delete siguiente[idLinea]
                          return siguiente
                        })
                      })} />
                  </Field>
                }) : <div className="space-y-2 text-sm text-slate sm:col-span-2">
                  <p>{permiso?.motivo || 'Esta línea tiene una recepción registrada.'}</p>
                  {lineas[idLinea] && <Button size="sm" variant="secondary" onClick={() => {
                    setLineas(prev => { const siguiente = { ...prev }; delete siguiente[idLinea]; return siguiente })
                  }}>Quitar cambios de esta línea</Button>}
                </div>}
              </fieldset>
            })}
          </fieldset>}
        </>}
        <Field label="Motivo del cambio" htmlFor={id + '-motivo'} required error={error?.campo === 'motivo' ? error.mensaje : undefined}
          errorId={id + '-error'}>
          <TextareaInput {...atributos('motivo')} maxLength={500} rows={3} required value={motivo}
            onChange={e => editarCampo('motivo', e.target.value, setMotivo)} />
        </Field>
      </fieldset>
      {error && !error.campo && <div id={id + '-aviso'} tabIndex={-1}>
        <p role="alert" className="text-sm text-danger">{error.mensaje}</p>
      </div>}
      <BarraAcciones fija className="justify-end">
        <Button variant="secondary" onClick={cerrar} disabled={ocupado}>Cancelar</Button>
        {desactualizada && <Button onClick={() => void releer()} disabled={ocupado}>Revisar estado actualizado</Button>}
        {!desactualizada && <Button type="submit" disabled={ocupado || Boolean(motivoBloqueo) || capturaBloqueada || !hayCambios}>
          {ocupado ? 'Guardando…' : incierto ? 'Volver a intentar' : editaLinea ? 'Confirmar cambio de destino' : 'Guardar cambios'}
        </Button>}
      </BarraAcciones>
    </form>
  </FormDialog>
}

function ImpactoLinea({ id, linea, unidad, confirmada, confirmar, error }: {
  id: string; linea: LineaEdicionCompra; unidad?: string | null; confirmada: boolean
  confirmar: (confirmada: boolean) => void; error?: string
}) {
  return <>
    <InfoNote tone="warning">
      <dl>
        <dt>Cantidad que saldrá del inventario</dt>
        <dd className="font-semibold tabular-nums">{cantidadVisible(linea.cantidadRecibidaExacta ?? linea.cantidadRecibida)} · {unidadCompra(unidad)}</dd>
      </dl>
      <p>Esta cantidad dejará de estar disponible en inventario. Se conserva el historial del ingreso.</p>
    </InfoNote>
    {linea.compensaciones.length > 0 && <ul className="divide-y divide-line rounded-lg border border-line px-3 text-sm">
      {linea.compensaciones.map(fila => <li key={fila.ingresoLineaId} className="py-2 wrap-anywhere">
        <p><strong>{cantidadVisible(fila.cantidadExacta ?? fila.cantidad)}</strong> · Ingreso {fila.ingresoId}{fila.producto && ' · ' + fila.producto}</p>
        <p className="text-slate">{[fila.bodega, fila.estante, fila.lote && 'Lote ' + fila.lote, fila.serie && 'Serie ' + fila.serie].filter(Boolean).join(' · ')}</p>
      </li>)}
    </ul>}
    <label className="flex items-start gap-2 text-sm">
      <CheckboxInput id={id + '-impacto'} checked={confirmada} onChange={e => confirmar(e.target.checked)}
        aria-required="true" aria-invalid={Boolean(error)} aria-describedby={error ? id + '-impacto-error' : undefined} />
      Confirmo la salida de estas unidades del inventario.
    </label>
    {error && <p id={id + '-impacto-error'} role="alert" className="text-sm text-danger">{error}</p>}
  </>
}
