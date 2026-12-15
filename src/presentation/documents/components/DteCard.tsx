import { useState } from 'react'
import { Button, IconButton } from '../../ui/Button'
import { Badge } from '../../ui/Card'
import { CashIcon, CheckIcon, ChevronRightIcon, CopyIcon, FileIcon, ResumenGeneralIcon, RetencionesIcon, SaveIcon, SpinnerIcon, TrashIcon } from '../../ui/Icons'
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
  retencion?: number | null
  moneda?: string | null
  nota?: string
  fechaEmision?: string
  condicionPago?: PaymentCondition | null
  fechaVencimiento?: string | null
  diasCredito?: number | null
  /** El documento ya existe en el servidor: no se ofrece la acción de guardar. */
  alreadyStored?: boolean
}

interface DteCardProps {
  item: DteCardData
  registered?: boolean
  enTabla?: boolean
  selected: boolean
  saving?: boolean
  deleting: boolean
  onSave?: () => void
  onGuardarCliente?: () => void
  onSelect: () => void
  onDelete: () => void
  onSaldo?: (trigger: HTMLButtonElement) => void
}

export function DteCard({ item, registered = false, enTabla = false, selected, saving = false, deleting, onSave, onGuardarCliente, onSelect, onDelete, onSaldo }: DteCardProps) {
  const [copied, setCopied] = useState(false)
  const moneda = item.moneda ?? 'USD'
  const importe = (valor: number) => `${moneda === 'USD' ? '$' : `${moneda} `}${money(valor)}`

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

  const estado = <>
    {item.tipoDte ? (
      <>
        <Badge tone={registered ? 'sky' : 'navy'}>DTE-{item.tipoDte}</Badge>
        {item.version != null ? <Badge tone={registered ? 'neutral' : 'sky'}>Ver. {item.version}</Badge> : null}
      </>
    ) : (
      <Badge tone="neutral">Archivo</Badge>
    )}
    {item.condicionPago !== undefined ? (
      registered && item.condicionPago === 'CREDITO'
        ? <Badge tone="warn">Crédito</Badge>
        : <PaymentConditionBadge condition={item.condicionPago} />
    ) : null}
    {item.alreadyStored ? <Badge tone="teal">Registrado</Badge> : null}
  </>
  const acciones = <>
    {onSave && !item.alreadyStored ? (
      <IconButton label="Guardar en servidor" onClick={onSave} disabled={saving} tone="teal" revealTone={registered}>
        {saving ? <SpinnerIcon className="size-4" /> : <SaveIcon className="size-4" />}
      </IconButton>
    ) : null}
    {onGuardarCliente ? <IconButton label="Guardar como cliente" onClick={onGuardarCliente} tone="teal" revealTone>
      <ResumenGeneralIcon className="size-4" />
    </IconButton> : null}
    <IconButton label="Copiar identificador" title={copied ? 'Copiado' : 'Copiar identificador'}
          onClick={() => void copiar()} tone="sky" revealTone={registered}>
      {copied ? <CheckIcon className="size-4 text-teal" /> : <CopyIcon className="size-4" />}
    </IconButton>
    <IconButton label={`Eliminar ${item.identificador}`} onClick={onDelete} disabled={deleting} tone="danger" revealTone={registered}>
      {deleting ? <SpinnerIcon className="size-4" /> : <TrashIcon className="size-4" />}
    </IconButton>
  </>
  const importes = <>
    <Badge tone="neutral" className="min-h-8 min-w-0 rounded-lg">
      <FileIcon className="size-3.5 shrink-0" />
      <span className="min-w-0 wrap-anywhere">Total <strong className={registered ? 'whitespace-nowrap' : undefined}>{item.importe != null ? importe(item.importe) : '—'}</strong></span>
    </Badge>
    {item.retencion != null ? (
      <Badge tone="warn" className="min-h-8 min-w-0 rounded-lg">
        <RetencionesIcon className="size-3.5 shrink-0" />
        <span className="min-w-0 wrap-anywhere">Retención <strong className={registered ? 'whitespace-nowrap' : undefined}>{importe(item.retencion)}</strong></span>
      </Badge>
    ) : null}
    {onSaldo && item.saldo != null ? (
      <button type="button" aria-haspopup="dialog"
        onClick={(event) => {
          const trigger = event.currentTarget
          trigger.focus({ preventScroll: true })
          onSaldo(trigger)
        }}
        aria-label={`Ver saldo de ${item.identificador}: ${moneda} ${money(item.saldo)}`}
        className="pointer-events-auto ml-auto inline-flex min-h-8 min-w-0 cursor-pointer items-center gap-1 rounded-lg border border-sky/60 bg-sky-soft px-2 text-xs font-semibold text-navy transition-colors hover:border-sky hover:bg-sky/15 focus-visible:outline-2 focus-visible:outline-navy">
        <CashIcon className="size-3.5 shrink-0" />
        <span className="min-w-0 wrap-anywhere">Saldo <strong className={registered ? 'whitespace-nowrap' : undefined}>{importe(item.saldo)}</strong></span>
        <ChevronRightIcon className="size-3 shrink-0" />
      </button>
    ) : item.saldo != null ? (
      <Badge tone="sky" className="ml-auto min-h-8 min-w-0 rounded-lg">
        <CashIcon className="size-3.5 shrink-0" />
        <span className="min-w-0 wrap-anywhere">Saldo <strong className={registered ? 'whitespace-nowrap' : undefined}>{importe(item.saldo)}</strong></span>
      </Badge>
    ) : null}
  </>
  const detalle = <Button size="sm" variant="secondary" className="shrink-0 whitespace-nowrap" onClick={onSelect} aria-pressed={selected}
    aria-label={'Ver detalle de ' + item.identificador}>Ver detalle</Button>

  if (enTabla) return <tr className={selected ? 'bg-sky-soft' : undefined}>
    <td className="p-3 align-top font-mono text-xs">{item.identificador}</td>
    <th scope="row" className="p-3 align-top">{item.cliente || 'Sin cliente identificado'}</th>
    <td className="p-3 align-top space-y-1">
      {item.fechaEmision && <p>Emitido el {formatIsoDateShort(item.fechaEmision)}</p>}
      {item.condicionPago !== undefined && <p>{paymentTermsSummary({
        condicionPago: item.condicionPago,
        fechaVencimiento: item.fechaVencimiento ?? null,
        diasCredito: item.diasCredito ?? null,
      })}</p>}
      {item.nota && <p className="text-danger">{item.nota}</p>}
      <div className="flex flex-wrap gap-1">{importes}</div>
    </td>
    <td className="p-3 align-top"><div className="flex flex-wrap gap-1">{estado}</div></td>
    <td className="p-3 align-top"><div className="flex flex-wrap items-center gap-1">{detalle}{acciones}</div></td>
  </tr>

  return (
    <li
      className={`relative grid grid-cols-[minmax(0,1fr)_auto] items-center rounded-xl border bg-white transition-colors ${
        registered ? 'gap-x-2 gap-y-2.5 px-3 py-3 sm:px-4' : 'gap-x-1 px-3 py-2'
      } ${
        selected
          ? registered ? 'border-sky ring-1 ring-sky shadow-sm' : 'border-navy/40 bg-navy/[0.04] ring-1 ring-navy/10'
          : 'border-line hover:border-line-strong hover:bg-surface-alt'
      }`}
    >
      {!registered && <button type="button" onClick={onSelect} aria-pressed={selected}
        className="absolute inset-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-navy">
        <span className="sr-only">{item.identificador}</span>
      </button>}
      <div className="pointer-events-none relative col-start-1 row-start-1 flex flex-wrap items-center justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
          {estado}
        </span>
        {!registered && item.saldo == null ? (
          <span className="whitespace-nowrap text-[13px] font-semibold tabular-nums text-navy">
            {item.importe != null ? importe(item.importe) : '—'}
          </span>
        ) : null}
      </div>
      <div className={`relative col-start-2 row-start-1 flex items-center gap-1 ${registered ? 'self-start' : 'row-span-2'}`}>
        {acciones}
      </div>
      <div className={`pointer-events-none relative col-start-1 row-start-2 min-w-0 ${registered ? 'col-span-2 space-y-1.5' : 'mt-1.5'}`}>
        <div className={`font-mono text-[12px] ${registered ? 'wrap-anywhere font-medium text-slate' : 'truncate text-ink'}`} title={item.identificador}>
          {item.identificador}
        </div>
        <div className={registered ? 'break-words text-[14px] font-semibold text-ink' : 'mt-0.5 truncate text-xs text-slate'} title={item.cliente}>
          {item.cliente || 'Sin cliente identificado'}
        </div>
        {item.fechaEmision && item.condicionPago !== undefined ? (
          <div className={registered ? 'text-xs text-slate' : 'mt-0.5 truncate text-xs text-slate'}>
            Emitido el {formatIsoDateShort(item.fechaEmision)} ·{' '}
            {paymentTermsSummary({
              condicionPago: item.condicionPago,
              fechaVencimiento: item.fechaVencimiento ?? null,
              diasCredito: item.diasCredito ?? null,
            })}
          </div>
        ) : null}
        {item.nota ? (
          <div className="mt-0.5 truncate text-xs text-danger" title={item.nota}>{item.nota}</div>
        ) : null}
      </div>
      {registered && <div className="relative col-span-2">{detalle}</div>}
      {registered || item.saldo != null ? (
        <div className={`pointer-events-none relative flex min-w-0 flex-wrap items-center gap-1 tabular-nums ${registered ? 'col-span-2 border-t border-line pt-2.5' : 'mt-2'}`}>
          {importes}
        </div>
      ) : null}
    </li>
  )
}
