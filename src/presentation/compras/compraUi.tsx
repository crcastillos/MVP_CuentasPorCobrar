import type { ReactNode } from 'react'
import type { DestinoCompra, EstadoRecepcion as Estado } from '../../infrastructure/http/compras'
import type { ApiError } from '../../infrastructure/http/client'
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import { Badge } from '../ui/Card'
import { AlertIcon, EditIcon, FileIcon, FolderIcon } from '../ui/Icons'
import { InsigniaEstado } from '../ui/InsigniaEstado'
import { Money } from '../ui/Money'
import { datosRecepcion, fechaCompra } from './formatCompra'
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

const tonos = {
  neutral: ['neutro', Info], warn: ['atencion', TriangleAlert], success: ['correcto', CircleCheck], danger: ['error', CircleAlert],
} as const

export function EstadoRecepcion({ texto, tono = 'neutral' }: { texto: string; tono?: keyof typeof tonos }) {
  const [clase, icono] = tonos[tono]
  return <InsigniaEstado tono={clase} icono={icono}>{texto}</InsigniaEstado>
}

export function RecepcionCompra({ estado }: { estado?: Estado }) {
  const { texto, tono, icono } = datosRecepcion(estado)
  return <InsigniaEstado tono={tono} icono={icono}>{texto}</InsigniaEstado>
}

export function DatosCompra({ campos, total, moneda }: {
  campos: [string, ReactNode][]; total?: number | string; moneda?: string
}) {
  return <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
    <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">
      {campos.map(([nombre, valor]) => <div key={nombre} className="min-w-0 wrap-anywhere">
        <dt className="text-xs font-semibold text-slate">{nombre}</dt><dd>{valor}</dd>
      </div>)}
    </dl>
    {total !== undefined && <dl className="self-start rounded-lg border border-line bg-surface-soft px-4 py-3 text-navy">
      <dt className="text-xs font-semibold">Total documentado</dt>
      <dd className="text-xl font-semibold wrap-anywhere"><Money value={total} moneda={moneda} /></dd>
    </dl>}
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
