import type { ReactNode } from 'react'
import type { DestinoCompra, EstadoRecepcion as Estado } from '../../infrastructure/http/compras'
import type { ApiError } from '../../infrastructure/http/client'
import { Badge } from '../ui/Card'
import { AlertIcon, CheckIcon, EditIcon, FileIcon, FolderIcon, InfoIcon } from '../ui/Icons'
import { Money } from '../ui/Money'
import { fechaCompra } from './formatCompra'
import { SelectInput } from '../ui/SelectInput'

export function OrigenCompra({ manual }: { manual: boolean }) {
  const Icon = manual ? EditIcon : FileIcon
  return <Badge className="bg-white">
    <Icon aria-hidden="true" className="size-3.5 shrink-0" />
    {manual ? 'Captura manual' : 'JSON'}
  </Badge>
}

export function DestinoLinea({ destino }: { destino?: DestinoCompra | null }) {
  const Icon = destino === 'inventario' ? FolderIcon : destino === 'gasto' ? FileIcon : AlertIcon
  return <Badge tone={destino === 'inventario' ? 'sky' : destino === 'gasto' ? 'neutral' : 'warn'}>
    <Icon aria-hidden="true" className="size-3.5 shrink-0" />
    {destino === 'inventario' ? 'Inventario' : destino === 'gasto' ? 'Consumo o gasto' : 'Sin clasificar'}
  </Badge>
}

export function EstadoRecepcion({ texto, tono = 'neutral' }: { texto: string; tono?: 'neutral' | 'warn' | 'success' | 'danger' }) {
  const Icon = tono === 'success' ? CheckIcon : tono === 'neutral' ? InfoIcon : AlertIcon
  return <Badge tone={tono}><Icon aria-hidden="true" className="size-3.5 shrink-0" />{texto}</Badge>
}

const estados: Record<Estado, [string, 'neutral' | 'warn' | 'success']> = {
  sin_clasificar: ['Sin clasificar', 'warn'],
  no_requiere_recepcion: ['No requiere recepción', 'neutral'],
  por_recibir: ['Por recibir', 'neutral'],
  parcial: ['Recepción parcial', 'warn'],
  recibida: ['Recibida', 'success'],
  requiere_revision: ['Ingreso por revisar', 'warn'],
}

export function RecepcionCompra({ estado }: { estado?: Estado }) {
  const [texto, tono] = estados[estado ?? 'sin_clasificar'] ?? estados.sin_clasificar
  return <EstadoRecepcion texto={texto} tono={tono} />
}

export function DatosCompra({ campos, total, moneda }: {
  campos: [string, ReactNode][]; total: number | string; moneda: string
}) {
  return <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
    <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">
      {campos.map(([nombre, valor]) => <div key={nombre} className="min-w-0 wrap-anywhere">
        <dt className="text-xs font-semibold text-slate">{nombre}</dt><dd>{valor}</dd>
      </div>)}
    </dl>
    <dl className="self-start rounded-lg border border-line bg-surface-soft px-4 py-3 text-navy">
      <dt className="text-xs font-semibold">Total documentado</dt>
      <dd className="text-xl font-semibold wrap-anywhere"><Money value={total} moneda={moneda} /></dd>
    </dl>
  </div>
}

export function CoincidenciaCompra({ compra }: { compra: NonNullable<ApiError['compra']> }) {
  return <div className="space-y-1 rounded-lg border border-warn-line bg-warn-soft p-3 text-sm text-navy wrap-anywhere">
    <h3 className="font-semibold">Compra existente</h3>
    <p>{compra.origen === 'json' ? 'DTE-' + compra.tipo : compra.tipo} · {compra.numeroDocumento}</p>
    {compra.seriePeriodo && <p>Serie o período {compra.seriePeriodo}</p>}
    <p>{fechaCompra(compra.fechaEmision)} · <Money value={compra.totalExacto ?? compra.total} moneda={compra.moneda} /></p>
    <OrigenCompra manual={compra.origen === 'manual'} />
  </div>
}

export function SelectorDestino({ id, valor, cambiar, error }: {
  id: string; valor: DestinoCompra | ''; cambiar: (valor: DestinoCompra | '') => void; error?: string
}) {
  return <SelectInput id={id} className="h-10 w-full min-w-0 rounded-lg border border-line-strong bg-white px-3 text-sm"
    aria-required="true" aria-invalid={Boolean(error)} aria-describedby={error ? id + '-error' : undefined}
    value={valor} onChange={e => cambiar(e.target.value as DestinoCompra | '')}>
    <option value="">Selecciona un destino</option>
    <option value="inventario">Inventario</option>
    <option value="gasto">Consumo o gasto</option>
  </SelectInput>
}
