import { useRef, useState } from 'react'
import {
  addDays,
  calculateDaysFromDueDate,
  isSunday,
  normalizeIsoDate,
  validateDueDate,
} from '../../domain/payments/paymentTerms'
import { formatIsoDateLong } from './paymentTermsDisplay'
import { Button } from '../ui/Button'
import { DatePicker } from '../ui/DatePicker'
import { FormDialog } from '../ui/FormDialog'
import { AlertIcon, CalendarIcon, SpinnerIcon } from '../ui/Icons'
import { SundayWarning } from './SundayWarning'

/**
 * Modificación del vencimiento de un documento al crédito.
 * Solo permite cambiar la fecha (DatePicker); los días se recalculan.
 */
export function EditDueDateDialog({
  open,
  fileName,
  documentLabel,
  contexto,
  fechaEmision,
  fechaVencimientoActual,
  saving,
  serverError,
  onCancel,
  onConfirm,
}: {
  open: boolean
  fileName?: string
  documentLabel?: string
  /** Cliente e importe del documento. */
  contexto?: string
  fechaEmision: string
  fechaVencimientoActual: string | null
  saving: boolean
  serverError: string | null
  onCancel: () => void
  onConfirm: (fechaVencimiento: string) => void
}) {
  const [fechaInput, setFechaInput] = useState(() => normalizeIsoDate(fechaVencimientoActual) ?? '')
  const [sundayConfirmed, setSundayConfirmed] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const fechaRef = useRef<HTMLInputElement | null>(null)

  const emision = normalizeIsoDate(fechaEmision)
  const emisionError = emision ? null : 'No se pudo determinar la fecha de emisión del documento.'
  const fechaError = fechaInput ? validateDueDate(fechaInput, emision ?? '') : null
  const nuevaFecha = fechaInput !== '' && fechaError === null ? normalizeIsoDate(fechaInput) : null
  const diasNuevos = emision && nuevaFecha ? calculateDaysFromDueDate(emision, nuevaFecha) : null
  const sunday = nuevaFecha ? isSunday(nuevaFecha) : false
  const valido = nuevaFecha !== null && (!sunday || sundayConfirmed)

  const confirmar = () => {
    if (saving || !valido || !nuevaFecha) return
    onConfirm(nuevaFecha)
  }

  return (
    <FormDialog
      open={open}
      title="Modificar fecha de vencimiento"
      subtitle={[contexto, fileName ?? documentLabel].filter(Boolean).join(' · ')}
      tono="atencion"
      saving={saving}
      onClose={onCancel}
      footer={
        confirming ? (
          <>
            <Button
              variant="secondary"
              onClick={() => setConfirming(false)}
              disabled={saving}
              className="w-full sm:w-auto"
            >
              Volver
            </Button>
            <Button onClick={confirmar} disabled={saving} className="w-full sm:w-auto">
              {saving ? (
                <>
                  <SpinnerIcon className="h-4 w-4" />
                  Guardando…
                </>
              ) : (
                'Confirmar y guardar'
              )}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onCancel} disabled={saving} className="w-full sm:w-auto">
              Cancelar
            </Button>
            <Button
              onClick={() => setConfirming(true)}
              disabled={!valido || saving}
              className="w-full sm:w-auto"
            >
              Guardar cambios
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-surface-soft px-3 py-2.5">
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-slate">Documento</p>
          <p className="mt-0.5 truncate font-mono text-xs text-ink">{documentLabel ?? fileName ?? '—'}</p>
          <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-[0.06em] text-slate">Fecha de emisión</dt>
              <dd className="mt-0.5 text-[12px] font-medium text-ink">{formatIsoDateLong(fechaEmision)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-[0.06em] text-slate">Vencimiento actual</dt>
              <dd className="mt-0.5 text-[12px] font-medium text-ink">
                {fechaVencimientoActual ? formatIsoDateLong(fechaVencimientoActual) : '—'}
              </dd>
            </div>
          </dl>
        </div>

        <DatePicker
          label="Nueva fecha de vencimiento"
          value={fechaInput}
          onChange={(value) => {
            setFechaInput(value)
            setSundayConfirmed(false)
            setConfirming(false)
          }}
          min={emision ? addDays(emision, 1) ?? undefined : undefined}
          hint="Solo fecha, sin hora. Debe ser posterior a la fecha de emisión."
          error={fechaError}
          disabled={saving}
          required
          inputRef={fechaRef}
        />

        {nuevaFecha ? (
          <p className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs text-slate">
            <CalendarIcon className="h-4 w-4 shrink-0 text-link" />
            <span>
              Nuevo vencimiento: <strong className="font-medium text-navy">{formatIsoDateLong(nuevaFecha)}</strong>
              {diasNuevos !== null ? ` · ${diasNuevos} día${diasNuevos === 1 ? '' : 's'} de crédito` : null}
            </span>
          </p>
        ) : null}

        {sunday && nuevaFecha && emision ? (
          <SundayWarning
            mode="FECHA"
            fechaVencimiento={nuevaFecha}
            fechaEmision={emision}
            confirmed={sundayConfirmed}
            disabled={saving}
            onChooseFriday={() => {}}
            onChooseMonday={() => {}}
            onEditDays={() => {}}
            onEditDate={() => fechaRef.current?.focus()}
            onKeepDate={() => setSundayConfirmed(true)}
          />
        ) : null}

        {confirming ? (
          <div className="rounded-xl border border-sky/25 bg-sky-soft/60 px-3.5 py-3">
            <p className="text-[12px] font-semibold text-navy">¿Confirmar el nuevo vencimiento?</p>
            <p className="mt-1 text-xs leading-relaxed text-slate">
              Vencimiento anterior: <strong className="font-medium text-ink">{formatIsoDateLong(fechaVencimientoActual)}</strong>
              <br />
              Nuevo vencimiento: <strong className="font-medium text-ink">{formatIsoDateLong(nuevaFecha)}</strong>
              {diasNuevos !== null ? ` · ${diasNuevos} día${diasNuevos === 1 ? '' : 's'} de crédito` : null}
            </p>
          </div>
        ) : null}

        {emisionError ? (
          <div role="alert" className="flex gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs text-danger">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{emisionError}</p>
          </div>
        ) : null}

        {serverError ? (
          <div
            role="alert"
            className="flex gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs leading-relaxed text-danger"
          >
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{serverError}</p>
          </div>
        ) : null}
      </div>
    </FormDialog>
  )
}
