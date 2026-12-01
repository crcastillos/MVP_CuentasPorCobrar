import { useState } from 'react'
import { IconButton } from '../../ui/Button'
import { Badge } from '../../ui/Card'
import { CheckIcon, CopyIcon, SaveIcon, SpinnerIcon, TrashIcon } from '../../ui/Icons'
import { money } from '../../../shared/format'
import { formatIsoDateShort, paymentTermsSummary } from '../../payments/paymentTermsDisplay'
import type { PaymentCondition } from '../../../domain/payments/paymentTypes'
import { PaymentConditionBadge } from '../../payments/PaymentConditionBadge'

export interface DteCardData {
  id: string | number
  tipoDte: string
  version?: number
  identificador: string
  cliente: string
  importe: number | null
  saldo?: number | null
  moneda?: string | null
  nota?: string
  fechaEmision?: string
  condicionPago?: PaymentCondition | null
  fechaVencimiento?: string | null
  diasCredito?: number | null
}

interface DteCardProps {
  item: DteCardData
  selected: boolean
  saving?: boolean
  deleting: boolean
  onSave?: () => void
  onSelect: () => void
  onDelete: () => void
  onSaldo?: () => void
}

export function DteCard({ item, selected, saving = false, deleting, onSave, onSelect, onDelete, onSaldo }: DteCardProps) {
  const [copied, setCopied] = useState(false)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(item.identificador)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = item.identificador
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <li
      className={`flex items-center gap-1 rounded-xl border px-1 transition-colors ${
        selected
          ? 'border-navy/40 bg-navy/[0.04] ring-1 ring-navy/10'
          : 'border-line bg-white hover:border-line-strong hover:bg-[#fbfdff]'
      }`}
    >
      <div className="relative min-w-0 flex-1 px-2 py-2">
        <button type="button" onClick={onSelect} aria-pressed={selected}
          className="absolute inset-0 rounded-lg focus-visible:outline-2 focus-visible:outline-navy">
          <span className="sr-only">{item.identificador}</span>
        </button>
        <div className="pointer-events-none relative flex flex-wrap items-center justify-between gap-2">
          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
            {item.tipoDte ? (
              <>
                <Badge tone="navy">DTE-{item.tipoDte}</Badge>
                {item.version != null ? <Badge tone="sky">Ver. {item.version}</Badge> : null}
              </>
            ) : (
              <Badge tone="neutral">Archivo</Badge>
            )}
            {item.condicionPago !== undefined ? (
              <PaymentConditionBadge condition={item.condicionPago} />
            ) : null}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <span className="whitespace-nowrap text-[13px] font-semibold tabular-nums text-navy">
              {item.saldo != null ? <span className="mr-1 text-[10px] font-medium text-slate">Total</span> : null}
              {item.importe != null ? `$${money(item.importe)}` : '—'}
            </span>
            {onSaldo && item.saldo != null ? (
              <button type="button" aria-haspopup="dialog"
                onClick={(event) => {
                  event.currentTarget.focus({ preventScroll: true })
                  onSaldo()
                }}
                aria-label={`Ver saldo de ${item.identificador}: ${item.moneda ?? 'USD'} ${money(item.saldo)}`}
                className="pointer-events-auto whitespace-nowrap rounded-lg bg-sky-soft px-2.5 py-1 text-xs font-semibold text-navy hover:underline focus-visible:outline-2 focus-visible:outline-navy">
                Saldo {item.moneda && item.moneda !== 'USD' ? `${item.moneda} ` : '$'}{money(item.saldo)}
              </button>
            ) : null}
          </span>
        </div>
        <div className="mt-1.5 truncate font-mono text-[12px] text-ink" title={item.identificador}>
          {item.identificador}
        </div>
        <div className="mt-0.5 truncate text-[11.5px] text-slate" title={item.cliente}>
          {item.cliente || 'Sin cliente'}
        </div>
        {item.fechaEmision && item.condicionPago !== undefined ? (
          <div className="mt-0.5 truncate text-[10.5px] text-slate-soft">
            Emite {formatIsoDateShort(item.fechaEmision)} ·{' '}
            {paymentTermsSummary({
              condicionPago: item.condicionPago,
              fechaVencimiento: item.fechaVencimiento ?? null,
              diasCredito: item.diasCredito ?? null,
            })}
          </div>
        ) : null}
        {item.nota ? (
          <div className="mt-0.5 truncate text-[11px] text-danger" title={item.nota}>
            {item.nota}
          </div>
        ) : null}
      </div>

      {onSave ? (
        <IconButton
          label="Guardar en servidor"
          onClick={onSave}
          disabled={saving}
          tone="teal"
          className="shrink-0"
        >
          {saving ? <SpinnerIcon className="h-4 w-4" /> : <SaveIcon className="h-4 w-4" />}
        </IconButton>
      ) : null}

      <IconButton
        label="Copiar identificador"
        title={copied ? 'Copiado' : 'Copiar identificador'}
        onClick={() => void copiar()}
        tone="sky"
        className="shrink-0"
      >
        {copied ? <CheckIcon className="h-4 w-4 text-teal" /> : <CopyIcon className="h-4 w-4" />}
      </IconButton>
      <IconButton
        label={`Eliminar ${item.identificador}`}
        onClick={onDelete}
        disabled={deleting}
        tone="danger"
        className="shrink-0"
      >
        {deleting ? <SpinnerIcon className="h-4 w-4" /> : <TrashIcon className="h-4 w-4" />}
      </IconButton>
    </li>
  )
}
