import { useState } from 'react'
import { Button, IconButton } from '../../ui/Button'
import { Badge } from '../../ui/Card'
import { AlertIcon, CashIcon, CheckIcon, ChevronRightIcon, CopyIcon, FileIcon, ResumenGeneralIcon, RetencionesIcon, SaveIcon, SpinnerIcon, TrashIcon } from '../../ui/Icons'
import { Badge as EstadoBadge } from '../../shadcn/ui/badge'
import { estadoCobro } from './estadoCobro'
import { formatMoney } from '../../../shared/format'
import { formatIsoDateShort, paymentTermsSummary } from '../../payments/paymentTermsDisplay'
import type { PaymentCondition } from '../../../domain/payments/paymentTypes'
import { PaymentConditionBadge } from '../../payments/PaymentConditionBadge'
import { Button as BotonBase } from '@/presentation/shadcn/ui/button'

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
  const importe = (valor: number | null | undefined) => formatMoney(valor, moneda)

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

  const acciones = <>
    {onSave && !item.alreadyStored ? (
      <IconButton label={`Guardar DTE ${item.identificador}`} onClick={onSave} disabled={saving} tone="teal" revealTone={registered}>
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

  // Registrados: un foco por registro (cliente y saldo) y un solo estado; el resto es metadato atenuado.
  if (registered) {
    const estado = estadoCobro(item)
    const vencido = estado?.texto === 'Vencido'
    const porVencerHoy = estado?.texto === 'Vence hoy'
    const conSaldo = item.saldo != null && item.saldo > 0

    const documento = <p className="truncate text-xs text-muted-foreground" title={item.identificador}>
      {item.tipoDte ? `DTE-${item.tipoDte}` : 'Archivo'}{item.version != null ? ` · v${item.version}` : ''}
    </p>
    const identificador = <p className="break-all font-mono text-[11px] tabular-nums text-muted-foreground" title={item.identificador}>
      {item.identificador}
    </p>
    const condicion = item.condicionPago !== undefined ? paymentTermsSummary({
      condicionPago: item.condicionPago,
      fechaVencimiento: item.fechaVencimiento ?? null,
      diasCredito: item.diasCredito ?? null,
    }) : null
    const plazo = <div className="min-w-0 space-y-0.5">
      {condicion && <p className={`text-[13px] ${vencido ? 'font-semibold text-destructive' : porVencerHoy ? 'font-semibold text-warning' : 'text-foreground'}`}>{condicion}</p>}
      {item.fechaEmision && <p className="text-xs text-muted-foreground">Emitido el {formatIsoDateShort(item.fechaEmision)}</p>}
      {item.nota && <p className="text-xs text-destructive">{item.nota}</p>}
    </div>
    const insignia = estado && <EstadoBadge variant={estado.variante}>
      {estado.variante === 'success' ? <CheckIcon aria-hidden="true" />
        : estado.variante === 'info' ? <CashIcon aria-hidden="true" /> : <AlertIcon aria-hidden="true" />}
      {estado.texto}
    </EstadoBadge>
    const claseSaldo = `whitespace-nowrap tabular-nums ${conSaldo ? 'text-lg font-bold text-foreground' : 'text-sm font-medium text-muted-foreground'}`
    const saldo = item.saldo == null ? <span className="text-sm text-muted-foreground">—</span>
      : onSaldo ? <BotonBase unstyled type="button" aria-haspopup="dialog"
          onClick={(event) => {
            const trigger = event.currentTarget
            trigger.focus({ preventScroll: true })
            onSaldo(trigger)
          }}
          aria-label={`Ver saldo de ${item.identificador}: ${formatMoney(item.saldo, moneda)}`}
          className={`pointer-events-auto -mr-1.5 inline-flex min-h-8 cursor-pointer items-center gap-0.5 rounded-lg px-1.5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary ${claseSaldo}`}>
          {importe(item.saldo)}
          <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground" />
        </BotonBase>
      : <span className={claseSaldo}>{importe(item.saldo)}</span>
    const total = item.importe != null ? importe(item.importe) : '—'
    const retencion = item.retencion != null ? `Retención ${importe(item.retencion)}` : null
    const detalle = <Button size="sm" variant="secondary" className="shrink-0 whitespace-nowrap" onClick={onSelect} aria-pressed={selected}
      aria-label={'Ver detalle de ' + item.identificador}>Ver detalle</Button>

    if (enTabla) return <tr className={`align-top transition-colors ${selected ? 'bg-sky-soft/60' : 'hover:bg-muted/50'}`}>
      <th scope="row" className={`min-w-0 px-3 py-4 text-left font-normal ${selected ? 'shadow-[inset_4px_0_0_var(--primary)]' : ''}`}>
        <p className="mb-1 text-[15px] font-semibold leading-snug text-foreground">{item.cliente || 'Sin cliente identificado'}</p>
        {identificador}
        {documento}
      </th>
      <td className="px-3 py-4">{plazo}</td>
      <td className="px-3 py-4 text-right tabular-nums">
        <p className="whitespace-nowrap text-sm text-foreground">{total}</p>
        {retencion && <p className="text-xs text-muted-foreground">{retencion}</p>}
      </td>
      <td className="px-3 py-4 text-right">{saldo}</td>
      <td className="px-3 py-4">{insignia}</td>
      <td className="px-3 py-3"><div className="flex items-center justify-end gap-1">{detalle}{acciones}</div></td>
    </tr>

    return <li className={`relative space-y-2.5 rounded-xl border bg-card p-3 transition-colors sm:px-4 ${selected
      ? 'border-primary shadow-[inset_4px_0_0_var(--primary)] ring-1 ring-primary'
      : 'border-border hover:border-sky-line hover:bg-surface-alt'}`}>
      {/* Todo el cuerpo selecciona; el control accesible es «Ver detalle». */}
      <BotonBase unstyled type="button" onClick={onSelect} tabIndex={-1} aria-hidden="true" className="absolute inset-0 cursor-pointer rounded-xl" />
      <div className="pointer-events-none relative flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <p className="min-w-40 flex-1 break-words text-[15px] font-semibold leading-snug text-foreground">{item.cliente || 'Sin cliente identificado'}</p>
        <div className="ml-auto text-right">
          <p className="text-xs text-muted-foreground">Saldo</p>
          {saldo}
        </div>
      </div>
      <div className="pointer-events-none relative min-w-0">{identificador}{documento}</div>
      <div className="pointer-events-none relative flex flex-wrap items-end justify-between gap-2">
        {plazo}
        <div className="ml-auto text-right text-xs tabular-nums text-muted-foreground">
          <p>Total <span className="text-foreground">{total}</span></p>
          {retencion && <p>{retencion}</p>}
        </div>
      </div>
      <div className="pointer-events-none relative flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
        <span>{insignia}</span>
        <div className="pointer-events-auto ml-auto flex items-center gap-1">{detalle}{acciones}</div>
      </div>
    </li>
  }

  return (
    <li
      className={`relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 rounded-xl border bg-white px-3 py-2 transition-colors ${
        selected ? 'border-navy/40 bg-navy/[0.04] ring-1 ring-navy/10' : 'border-line hover:border-sky-line hover:bg-surface-alt'
      }`}
    >
      <BotonBase unstyled type="button" onClick={onSelect} aria-pressed={selected}
        className="absolute inset-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-navy">
        <span className="sr-only">{item.identificador}</span>
      </BotonBase>
      <div className="pointer-events-none relative col-start-1 row-start-1 flex flex-wrap items-center justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
          {item.tipoDte ? (
            <>
              <Badge tone="navy">DTE-{item.tipoDte}</Badge>
              {item.version != null ? <Badge tone="sky">Ver. {item.version}</Badge> : null}
            </>
          ) : (
            <Badge tone="neutral">Archivo</Badge>
          )}
          <PaymentConditionBadge condition={item.condicionPago} />
          {item.alreadyStored ? <Badge tone="success">Registrado</Badge> : null}
        </span>
        {item.saldo == null ? (
          <span className="whitespace-nowrap text-[13px] font-semibold tabular-nums text-navy">
            {item.importe != null ? importe(item.importe) : '—'}
          </span>
        ) : null}
      </div>
      <div className="relative col-start-2 row-span-2 row-start-1 flex items-center gap-1">
        {acciones}
      </div>
      <div className="pointer-events-none relative col-start-1 row-start-2 mt-1.5 min-w-0">
        <div className="truncate font-mono text-[12px] text-ink" title={item.identificador}>
          {item.identificador}
        </div>
        <div className="mt-0.5 truncate text-xs text-slate" title={item.cliente}>
          {item.cliente || 'Sin cliente identificado'}
        </div>
        {item.fechaEmision && item.condicionPago !== undefined ? (
          <div className="mt-0.5 truncate text-xs text-slate">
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
      {item.saldo != null ? (
        <div className="pointer-events-none relative mt-2 flex min-w-0 flex-wrap items-center gap-1 tabular-nums">
          <Badge tone="neutral" className="min-h-8 min-w-0 rounded-lg">
            <FileIcon className="size-3.5 shrink-0" />
            <span className="min-w-0 wrap-anywhere">Total <strong>{item.importe != null ? importe(item.importe) : '—'}</strong></span>
          </Badge>
          {item.retencion != null ? (
            <Badge tone="neutral" className="min-h-8 min-w-0 rounded-lg">
              <RetencionesIcon className="size-3.5 shrink-0" />
              <span className="min-w-0 wrap-anywhere">Retención <strong>{importe(item.retencion)}</strong></span>
            </Badge>
          ) : null}
          <Badge tone="sky" className="ml-auto min-h-8 min-w-0 rounded-lg">
            <CashIcon className="size-3.5 shrink-0" />
            <span className="min-w-0 wrap-anywhere">Saldo <strong>{importe(item.saldo)}</strong></span>
          </Badge>
        </div>
      ) : null}
    </li>
  )
}
