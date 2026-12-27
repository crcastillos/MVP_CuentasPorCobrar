import { useCallback, useMemo, useState, type FormEvent } from 'react'
import { desfasesValidos, horaLocalRegistrada, indicarDesfase } from '../../domain/payments/fechaCobro'
import {
  catalogosCobros, guardarCobro, previsualizarRetencion, retencionDocumento,
  type Cobro, type FormaCobro, type GuardarCobro, type ResumenFinanciero, type ResultadoFinanciero,
} from '../../infrastructure/http/cobros'
import { Button } from '../ui/Button'
import { ErrorState, LoadingState } from '../ui/States'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { RetencionCampos } from './RetencionCampos'
import {
  centavos, confirmarCambio, controlFinanciero, esConflicto, importeSeleccionado, mensajeError,
  monto, seleccionVacia, useClaveOperacion, useLecturaFinanciera,
} from './finanzasUi'
import { SelectInput } from '../ui/SelectInput'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { Input } from '@/presentation/shadcn/ui/input'
import { DateTimeInput } from '../ui/DateTimeInput'
import { ApiError } from '../../infrastructure/http/client'

function fechaInicial(cobro?: Cobro) {
  const ahora = new Date()
  const desfase = cobro?.desfaseMinutos ?? -ahora.getTimezoneOffset()
  return {
    pared: horaLocalRegistrada(cobro?.fechaUtc ?? ahora.toISOString(), desfase),
    zona: cobro?.zonaHoraria ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    desfase,
  }
}

export function CobroDialog({ resumen, cliente, cobro, cerrar, alGuardar, actualizar }: {
  resumen: ResumenFinanciero
  cliente?: string
  cobro?: Cobro
  cerrar: () => void
  alGuardar: (resultado: ResultadoFinanciero) => void
  actualizar: () => void
}) {
  const [inicial] = useState(() => fechaInicial(cobro))
  const [fecha, setFecha] = useState(inicial.pared)
  const [desfase, setDesfase] = useState<number | undefined>(inicial.desfase)
  const [formaId, setFormaId] = useState(cobro?.formaPagoId ?? 0)
  const [banco, setBanco] = useState(cobro?.institucionBancariaId ?? 0)
  const [cuentaOrigen, setCuentaOrigen] = useState(cobro?.cuentaOrigen ?? '')
  const [importe, setImporte] = useState(cobro ? String(cobro.importe) : '')
  const [referencia, setReferencia] = useState(cobro?.referencia ?? '')
  const [otro, setOtro] = useState(cobro?.otroMedio ?? '')
  const [comentario, setComentario] = useState(cobro?.comentario ?? '')
  const [motivo, setMotivo] = useState('')
  const [posibleAnticipo, setPosibleAnticipo] = useState(false)
  const [justificacion, setJustificacion] = useState('')
  const [aplicarRetencion, setAplicarRetencion] = useState(false)
  const [seleccion, setSeleccion] = useState(seleccionVacia)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { documentoId, moneda } = resumen
  const leerCatalogos = useCallback((signal: AbortSignal) => catalogosCobros(false, signal), [])
  const catalogos = useLecturaFinanciera(leerCatalogos)
  const leerRetencion = useCallback((signal: AbortSignal) => retencionDocumento(documentoId, signal), [documentoId])
  const retencion = useLecturaFinanciera(aplicarRetencion ? leerRetencion : null)
  const opcionesDesfase = useMemo(() => desfasesValidos(fecha, inicial.zona), [fecha, inicial.zona])
  const clave = useClaveOperacion()

  const formas = catalogos.data?.formas ?? []
  const formaOriginal: FormaCobro | undefined = cobro ? {
    id: cobro.formaPagoId, codigo: cobro.formaCodigo, nombre: cobro.formaNombre, activo: cobro.formaActiva,
    banco: cobro.banco, referenciaObligatoria: cobro.referenciaObligatoria, otroMedioObligatorio: cobro.otroMedioObligatorio,
    cuentaOrigenObligatoria: cobro.cuentaOrigenObligatoria,
  } : undefined
  const forma = formas.find((item) => item.id === formaId) ?? (formaOriginal?.id === formaId ? formaOriginal : undefined)
  const bancos = catalogos.data?.bancos ?? []
  const bancoAnterior = cobro?.institucionBancariaId && !bancos.some((item) => item.id === cobro.institucionBancariaId)
    ? cobro.institucionBancaria : null
  const admiteRetencion = !cobro && !resumen.tieneRetencion
  const selecciona = aplicarRetencion && admiteRetencion
  const retencionNueva = selecciona ? importeSeleccionado(retencion.data, seleccion.itemIds) : 0
  const maximo = (centavos(resumen.saldo) + centavos(cobro?.importe ?? 0) - centavos(retencionNueva)) / 100
  const importeNumero = Number(importe)
  const despues = (centavos(maximo) - centavos(importeNumero || 0)) / 100

  function cambiarForma(id: number) {
    const opcion = formas.find((item) => item.id === id) ?? (formaOriginal?.id === id ? formaOriginal : undefined)
    setFormaId(id)
    if (opcion?.banco === 'noAplica') setBanco(0)
    if (!opcion?.otroMedioObligatorio) setOtro('')
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setError(null)
    if (!/^\d+(?:\.\d{1,2})?$/.test(importe) || Number(importe) <= 0) {
      setError('Ingresa un importe positivo con hasta dos decimales.')
      return
    }
    if (cobro && !motivo.trim()) {
      setError('Indica el motivo del cambio.')
      return
    }
    if (posibleAnticipo && !justificacion.trim()) {
      setError('Explica por qué este cobro es distinto del anticipo aplicado.')
      return
    }
    const desfaseValido = opcionesDesfase.length === 1 ? opcionesDesfase[0] : desfase
    if (desfaseValido === undefined || !opcionesDesfase.includes(desfaseValido)) {
      setError('La hora no es válida para la zona de la venta. Selecciona una hora y su desfase UTC.')
      return
    }
    if (!forma || !Number.isFinite(importeNumero) || importeNumero <= 0 || importeNumero > maximo) {
      setError(maximo <= 0 ? 'La retención debe dejar saldo para un cobro positivo.' : 'El importe debe ser mayor que 0 y no superar el saldo disponible.')
      return
    }
    if (forma.cuentaOrigenObligatoria && !cuentaOrigen.trim()) {
      setError('Escribe la cuenta de origen de la transferencia.')
      return
    }
    if (selecciona && retencionNueva <= 0) {
      setError('Selecciona ítems con una retención positiva o continúa sin retención.')
      return
    }

    setSaving(true)
    try {
      if (selecciona) {
        const vista = await previsualizarRetencion(documentoId, seleccion.itemIds)
        if (vista.revision !== resumen.revision || vista.total !== retencionNueva) {
          actualizar()
          setError('El saldo cambió. Revisa los importes y vuelve a confirmar.')
          return
        }
      }
      const titulo = cobro ? 'Guardar cambios del cobro' : 'Confirmar cobro'
      const detalle = `Saldo anterior ${monto(resumen.saldo, moneda)}. Cobro ${monto(importeNumero, moneda)}.`
      const ajuste = selecciona ? ` Retención ${monto(retencionNueva, moneda)}.` : ''
      if (!await confirmarCambio(titulo, `${detalle}${ajuste} Saldo resultante ${monto(despues, moneda)}.`,
        cobro ? 'Guardar cambios' : 'Registrar cobro')) return

      const data: GuardarCobro = {
        ...(cobro ? { motivo: motivo.trim() } : {}),
        ...(posibleAnticipo ? { justificacion: justificacion.trim() } : {}),
        formaPagoId: formaId, institucionBancariaId: banco || null, cuentaOrigen: cuentaOrigen.trim() || null,
        importe: importeNumero, fecha: `${fecha}${indicarDesfase(desfaseValido)}`, zonaHoraria: inicial.zona,
        referencia: referencia.trim() || null, otroMedio: otro.trim() || null, comentario: comentario.trim() || null,
        retencion: selecciona ? seleccion : null,
      }
      const revision = resumen.revision
      const resultado = await guardarCobro(documentoId, cobro?.id, revision, clave({ revision, data }), data)
      alGuardar(resultado)
    } catch (causa) {
      if (causa instanceof ApiError && causa.codigo === 'ANTICIPO_POR_CONCILIAR') {
        setPosibleAnticipo(true)
        setError('Este cobro podría repetir un anticipo aplicado. Revisa los movimientos antes de continuar.')
        return
      }
      if (esConflicto(causa)) actualizar()
      setError(mensajeError(causa))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormDialog open title={cobro ? 'Editar cobro' : 'Registrar cobro'} subtitle={cliente} tono="correcto" size="lg" onClose={cerrar} saving={saving} footer={
      <>
        <Button variant="secondary" onClick={cerrar} disabled={saving}>Cancelar</Button>
        <Button type="submit" form="form-cobro" disabled={saving || !catalogos.data}>Revisar cobro</Button>
      </>
    }>
      <form id="form-cobro" className="space-y-4" onSubmit={(e) => void guardar(e)}>
        <div className="rounded-lg bg-surface-soft p-3 text-sm text-navy">
          Saldo actual <strong>{monto(resumen.saldo, moneda)}</strong> · Máximo para este cobro <strong>{monto(Math.max(0, maximo), moneda)}</strong>
        </div>
        {admiteRetencion ? (
          <>
            <Field label="¿Aplicar retención de renta en este cobro?" htmlFor="cobro-retencion">
              <SelectInput id="cobro-retencion" className={controlFinanciero} value={aplicarRetencion ? 'si' : 'no'}
                onChange={(e) => {
                  const si = e.target.value === 'si'
                  setAplicarRetencion(si)
                  if (!si) setSeleccion(seleccionVacia)
                }}>
                <option value="no">No</option><option value="si">Sí</option>
              </SelectInput>
            </Field>
            {selecciona && retencion.data
              ? <RetencionCampos consulta={retencion.data} valor={seleccion} onChange={setSeleccion} moneda={moneda} />
              : selecciona ? (retencion.error
                ? <ErrorState message={retencion.error} />
                : <LoadingState label="Cargando ítems…" />) : null}
          </>
        ) : resumen.tieneRetencion ? <p className="text-sm text-slate">Retención vigente {monto(resumen.totalRetenido, moneda)}</p> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Forma de pago" htmlFor="cobro-forma" required>
            <SelectInput id="cobro-forma" className={controlFinanciero} required value={formaId || ''}
              onChange={(e) => cambiarForma(Number(e.target.value))}>
              <option value="">Selecciona una forma</option>
              {formas.map((item) => <option key={item.id} value={item.id}>{item.codigo} · {item.nombre}</option>)}
              {formaOriginal && !formas.some((item) => item.id === formaOriginal.id)
                ? <option value={formaOriginal.id}>{formaOriginal.nombre} (inactiva)</option> : null}
            </SelectInput>
          </Field>
          <Field label={`Importe (${moneda})`} htmlFor="cobro-importe" required>
            <Input id="cobro-importe" className={controlFinanciero} type="text"
              inputMode="decimal" required value={importe} onChange={(e) => setImporte(e.target.value)} />
          </Field>
          {forma && forma.banco !== 'noAplica' ? (
            <Field label="Institución bancaria" htmlFor="cobro-banco" required={forma.banco === 'obligatorio'}
              hint={forma.banco === 'obligatorio' && bancos.length === 0 && !bancoAnterior
                ? 'Un administrador debe habilitar una institución en Configuraciones.' : undefined}>
              <SelectInput id="cobro-banco" className={controlFinanciero} required={forma.banco === 'obligatorio'}
                value={banco || ''} onChange={(e) => setBanco(Number(e.target.value))}>
                <option value="">Selecciona una institución</option>
                {bancos.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
                {bancoAnterior ? <option value={cobro!.institucionBancariaId ?? ''}>{bancoAnterior} (inactiva)</option> : null}
              </SelectInput>
            </Field>
          ) : null}
          <Field label="Cuenta de origen" htmlFor="cobro-cuenta-origen"
            required={forma?.cuentaOrigenObligatoria}
            hint={forma?.cuentaOrigenObligatoria ? 'Obligatoria para transferencias y depósitos bancarios.' : undefined}>
            <Input id="cobro-cuenta-origen" className={controlFinanciero} maxLength={150}
              required={forma?.cuentaOrigenObligatoria} value={cuentaOrigen}
              onChange={(e) => setCuentaOrigen(e.target.value)} />
          </Field>
          <Field label="Referencia" htmlFor="cobro-referencia" required={forma?.referenciaObligatoria}>
            <Input id="cobro-referencia" className={controlFinanciero} maxLength={150}
              required={forma?.referenciaObligatoria} value={referencia} onChange={(e) => setReferencia(e.target.value)} />
          </Field>
          {forma?.otroMedioObligatorio ? (
            <Field label="Describe el medio de pago" htmlFor="cobro-otro" required>
              <Input id="cobro-otro" className={controlFinanciero} required maxLength={150} value={otro} onChange={(e) => setOtro(e.target.value)} />
            </Field>
          ) : null}
          <Field label="Fecha y hora del cobro" htmlFor="cobro-fecha" hint={inicial.zona} required>
            <DateTimeInput id="cobro-fecha" className={controlFinanciero} required
              value={fecha} onChange={(e) => { setFecha(e.target.value); setDesfase(undefined) }} />
          </Field>
          {opcionesDesfase.length > 1 ? (
            <Field label="Desfase de la hora seleccionada" htmlFor="cobro-desfase" required>
              <SelectInput id="cobro-desfase" className={controlFinanciero} required value={desfase ?? ''}
                onChange={(e) => setDesfase(e.target.value === '' ? undefined : Number(e.target.value))}>
                <option value="">Selecciona el desfase</option>
                {opcionesDesfase.map((offset) => <option key={offset} value={offset}>UTC{indicarDesfase(offset)}</option>)}
              </SelectInput>
            </Field>
          ) : null}
        </div>
        <Field label="Comentario" htmlFor="cobro-comentario">
          <Textarea id="cobro-comentario" className={controlFinanciero} rows={2} maxLength={500}
            value={comentario} onChange={(e) => setComentario(e.target.value)} />
        </Field>
        {cobro && <Field label="Motivo del cambio" htmlFor="cobro-motivo" required>
          <Textarea id="cobro-motivo" rows={4} maxLength={150} required value={motivo} onChange={e => setMotivo(e.target.value)}
            aria-describedby="cobro-motivo-restante" />
          <p id="cobro-motivo-restante" className="text-xs text-slate">{150 - motivo.length}/150</p>
        </Field>}
        {posibleAnticipo && <Field label="Por qué es un pago distinto" htmlFor="cobro-justificacion" required>
          <Textarea id="cobro-justificacion" rows={4} maxLength={150} required value={justificacion}
            onChange={e => setJustificacion(e.target.value)} aria-describedby="cobro-justificacion-restante" />
          <p id="cobro-justificacion-restante" className="text-xs text-slate">{150 - justificacion.length}/150</p>
        </Field>}
        {error || catalogos.error ? <ErrorState message={error ?? catalogos.error ?? ''} /> : null}
      </form>
    </FormDialog>
  )
}
