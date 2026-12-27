import { useRef, useState, type ReactNode } from 'react'
import type { PaymentTermsInput } from '../../application/payments/paymentTermsTypes'
import type { PaymentCondition, PaymentModality } from '../../domain/payments/paymentTypes'
import {
  addDays,
  calculateDaysFromDueDate,
  calculateDueDateFromDays,
  daysBetween,
  getSundayAlternatives,
  isSunday,
  normalizeIsoDate,
  validateCreditDays,
  validateDueDate,
} from '../../domain/payments/paymentTerms'
import { formatIsoDateLong } from './paymentTermsDisplay'
import { Button } from '../ui/Button'
import { DatePicker } from '../ui/DatePicker'
import { FormDialog } from '../ui/FormDialog'
import { AlertIcon, SpinnerIcon } from '../ui/Icons'
import { CreditDaysInput } from './CreditDaysInput'
import { PaymentConditionSelector } from './PaymentConditionSelector'
import { PaymentTermsPreview } from './PaymentTermsPreview'
import { SundayWarning } from './SundayWarning'
import { RadioGroup, RadioGroupItem } from '@/presentation/shadcn/ui/radio-group'

const MODALITIES: Array<{ value: PaymentModality; label: string; description: string }> = [
  { value: 'DIAS', label: 'Por días de crédito', description: 'Suma los días a la fecha de emisión.' },
  { value: 'FECHA', label: 'Por fecha de vencimiento', description: 'Selecciona directamente la fecha.' },
]

/**
 * Diálogo único para seleccionar la condición de pago al crear un documento
 * o para asignarla a un documento histórico. Nunca preselecciona la condición.
 */
export function PaymentConditionDialog({
  open,
  mode,
  fileName,
  documentLabel,
  contexto,
  fechaEmision,
  saving,
  serverError,
  consultaConflicto,
  onCancel,
  onConfirm,
}: {
  open: boolean
  mode: 'create' | 'assign'
  fileName?: string
  documentLabel?: string
  /** Cliente e importe del documento. */
  contexto?: string
  fechaEmision: string
  saving: boolean
  serverError: string | null
  consultaConflicto?: ReactNode
  onCancel: () => void
  onConfirm: (terms: PaymentTermsInput) => void
}) {
  const [condicion, setCondicion] = useState<PaymentCondition | null>(null)
  const [modalidad, setModalidad] = useState<PaymentModality>('DIAS')
  const [diasInput, setDiasInput] = useState('')
  const [fechaInput, setFechaInput] = useState('')
  const [sundayConfirmed, setSundayConfirmed] = useState(false)

  const diasRef = useRef<HTMLInputElement | null>(null)
  const fechaRef = useRef<HTMLInputElement | null>(null)

  const emision = normalizeIsoDate(fechaEmision)
  const emisionError = emision ? null : 'No se pudo determinar la fecha de emisión del documento.'

  const diasValidation = validateCreditDays(diasInput)
  const diasError = diasInput.trim() ? diasValidation.error : null

  const fechaError = fechaInput ? validateDueDate(fechaInput, emision ?? '') : null

  const computedDue =
    condicion === 'CREDITO' && emision
      ? modalidad === 'DIAS'
        ? calculateDueDateFromDays(emision, diasInput)
        : validateDueDate(fechaInput, emision) === null
          ? normalizeIsoDate(fechaInput)
          : null
      : null

  const computedDays =
    condicion === 'CREDITO' && emision && computedDue
      ? calculateDaysFromDueDate(emision, computedDue)
      : null

  const sunday = computedDue ? isSunday(computedDue) : false
  const needsSundayChoice =
    condicion === 'CREDITO' && sunday && (modalidad === 'DIAS' || !sundayConfirmed)

  const creditoValido =
    !emisionError &&
    (modalidad === 'DIAS'
      ? diasValidation.error === null && computedDue !== null && !needsSundayChoice
      : fechaError === null && fechaInput !== '' && (!sunday || sundayConfirmed))

  const valido = condicion !== null && !emisionError && (condicion === 'CONTADO' || creditoValido)

  const alternativas = computedDue && emision ? getSundayAlternatives(computedDue, emision) : null

  const cambiarModalidad = (next: PaymentModality) => {
    if (next === modalidad) return
    setSundayConfirmed(false)

    if (next === 'FECHA') {
      const due = emision ? calculateDueDateFromDays(emision, diasInput) : null
      setFechaInput(due ?? '')
    } else {
      const days = emision && fechaInput ? calculateDaysFromDueDate(emision, fechaInput) : null
      setDiasInput(days !== null ? String(days) : '')
    }

    setModalidad(next)
  }

  const elegirViernes = () => {
    if (!emision || !alternativas?.friday || !alternativas.fridayValid) return
    const days = daysBetween(emision, alternativas.friday)
    if (days !== null) {
      setDiasInput(String(days))
      setSundayConfirmed(false)
    }
  }

  const elegirLunes = () => {
    if (!emision || !alternativas?.monday || !alternativas.mondayValid) return
    const days = daysBetween(emision, alternativas.monday)
    if (days !== null) {
      setDiasInput(String(days))
      setSundayConfirmed(false)
    }
  }

  const confirmar = () => {
    if (saving || !valido || !condicion) return

    if (condicion === 'CONTADO') {
      onConfirm({ condicionPago: 'CONTADO' })
      return
    }

    if (modalidad === 'DIAS') {
      const { dias } = validateCreditDays(diasInput)
      if (dias === null) return
      onConfirm({ condicionPago: 'CREDITO', modalidad: 'DIAS', diasCredito: dias })
      return
    }

    const fecha = normalizeIsoDate(fechaInput)
    if (!fecha) return
    onConfirm({ condicionPago: 'CREDITO', modalidad: 'FECHA', fechaVencimiento: fecha })
  }

  return (
    <FormDialog
      open={open}
      title={mode === 'create' ? 'Condición de pago' : 'Asignar condición de pago'}
      subtitle={[contexto, fileName ?? documentLabel].filter(Boolean).join(' · ')}
      tono="proceso"
      saving={saving}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={saving} className="w-full sm:w-auto">
            Cancelar
          </Button>
          <Button onClick={confirmar} disabled={!valido || saving} className="w-full sm:w-auto">
            {saving ? (
              <>
                <SpinnerIcon className="h-4 w-4" />
                Guardando…
              </>
            ) : mode === 'create' ? (
              'Guardar documento'
            ) : (
              'Guardar condición'
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-surface-soft px-3 py-2.5">
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-slate">Documento</p>
          <p className="mt-0.5 truncate font-mono text-xs text-ink">{documentLabel ?? fileName ?? '—'}</p>
          <p className="mt-1 text-xs text-slate">
            Fecha de emisión: <span className="font-medium text-navy">{formatIsoDateLong(fechaEmision)}</span>
          </p>
        </div>

        <PaymentConditionSelector
          value={condicion}
          onChange={(value) => {
            setCondicion(value)
            setSundayConfirmed(false)
          }}
          disabled={saving}
        />

        {condicion === 'CREDITO' ? (
          <div className="space-y-3">
            <fieldset className="min-w-0" disabled={saving}>
              <legend className="text-xs font-medium uppercase tracking-[0.06em] text-slate">
                ¿Cómo defines el vencimiento?
              </legend>
              <RadioGroup className="mt-1.5 grid-cols-1 gap-1.5 sm:grid-cols-2" value={modalidad} disabled={saving}
                aria-label="¿Cómo defines el vencimiento?" onValueChange={elegida => cambiarModalidad(elegida as typeof modalidad)}>
                {MODALITIES.map((option) => {
                  const active = modalidad === option.value
                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer gap-2 rounded-lg border px-2.5 py-2 transition-colors focus-within:ring-2 focus-within:ring-sky/40 ${
                        active ? 'border-navy/40 bg-navy/[0.04]' : 'border-line bg-white hover:border-sky-line'
                      } ${saving ? 'cursor-not-allowed opacity-70' : ''}`}
                    >
                      <RadioGroupItem value={option.value} className="mt-0.5" />
                      <span className="min-w-0">
                        <span className="block text-[12px] font-medium text-navy">{option.label}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-slate">{option.description}</span>
                      </span>
                    </label>
                  )
                })}
              </RadioGroup>
            </fieldset>

            {modalidad === 'DIAS' ? (
              <CreditDaysInput
                value={diasInput}
                onChange={setDiasInput}
                dueDate={computedDue}
                error={diasError}
                disabled={saving}
                inputRef={diasRef}
              />
            ) : (
              <DatePicker
                label="Fecha de vencimiento"
                value={fechaInput}
                onChange={(value) => {
                  setFechaInput(value)
                  setSundayConfirmed(false)
                }}
                min={emision ? addDays(emision, 1) ?? undefined : undefined}
                hint="Solo fecha, sin hora. Debe ser posterior a la fecha de emisión."
                error={fechaError}
                disabled={saving}
                required
                inputRef={fechaRef}
              />
            )}

            {sunday && computedDue && emision ? (
              <SundayWarning
                mode={modalidad}
                fechaVencimiento={computedDue}
                fechaEmision={emision}
                confirmed={sundayConfirmed}
                disabled={saving}
                onChooseFriday={elegirViernes}
                onChooseMonday={elegirLunes}
                onEditDays={() => diasRef.current?.focus()}
                onEditDate={() => fechaRef.current?.focus()}
                onKeepDate={() => setSundayConfirmed(true)}
              />
            ) : null}

            <PaymentTermsPreview
              condicionPago={condicion}
              fechaEmision={fechaEmision}
              diasCredito={computedDays}
              fechaVencimiento={computedDue}
            />
          </div>
        ) : condicion === 'CONTADO' ? (
          <PaymentTermsPreview
            condicionPago={condicion}
            fechaEmision={fechaEmision}
            diasCredito={null}
            fechaVencimiento={null}
          />
        ) : null}

        {condicion === 'CONTADO' ? (
          <p className="rounded-lg border border-line bg-white px-3 py-2 text-xs leading-relaxed text-slate">
            El pago de contado registra la condición del documento. Los cobros se registran después, desde Cuenta por cobrar.
          </p>
        ) : null}

        {emisionError ? (
          <div
            role="alert"
            className="flex gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-xs leading-relaxed text-danger"
          >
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
            {consultaConflicto}
          </div>
        ) : null}
      </div>
    </FormDialog>
  )
}
