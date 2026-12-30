import type { ReactNode } from 'react'
import type { DteFileEntry } from '../../../domain/documents/dte'
import { Badge, Card } from '../../ui/Card'
import { getTemplate } from '../../../application/documents/registry'
import { formatDate, formatNit } from '../../../shared/format'
import { Money } from '../../ui/Money'
import { nombreCondicionOperacion, TIPO_DTE_LABELS } from '../../../infrastructure/catalogs/dteLabels'
import { AlertIcon, ShieldIcon } from '../../ui/Icons'
import { Plegable } from '../../ui/Plegable'

export function DocumentSummary({ entry, accionReceptor }: { entry: DteFileEntry; accionReceptor?: ReactNode }) {
  const document = entry.document
  if (!document) return null
  const template = getTemplate(document.identificacion.tipoDte, document.identificacion.version)
  const { identificacion, emisor, receptor, resumen } = document
  const tipo = TIPO_DTE_LABELS[identificacion.tipoDte]?.nombre ?? `DTE ${identificacion.tipoDte}`

  return (
    <Card className="overflow-hidden bg-surface-alt shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="navy">DTE-{identificacion.tipoDte}</Badge>
            <Badge tone="sky">Ver. {identificacion.version}</Badge>
            {template ? <Badge tone="neutral">{template.layout}</Badge> : <Badge tone="danger">Sin plantilla</Badge>}
            <Badge tone="neutral">Ambiente {identificacion.ambiente}</Badge>
          </div>
          <h2 className="mt-1.5 font-display text-base font-semibold leading-tight text-navy">
            {tipo}
          </h2>
          <p className="mt-0.5 truncate font-mono text-xs text-slate">{identificacion.numeroControl}</p>
        </div>

        <div className="text-right">
          <p className="text-xs font-medium uppercase tracking-[0.09em] text-slate">Total a pagar</p>
          <p className="font-display text-base font-semibold leading-tight tabular-nums text-navy">
            <Money value={resumen.totalPagar} />
          </p>
          <p className="text-xs text-slate" title="Condición declarada en el JSON original del DTE">
            Condición declarada: {nombreCondicionOperacion(resumen.condicionOperacion) ?? '—'}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 px-4 py-3 sm:grid-cols-3 sm:px-5">
        <div className="min-w-0">
          <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate">Emisor</dt>
          <dd className="truncate text-[12px] font-medium text-ink">{emisor.nombre}</dd>
          <dd className="truncate font-mono text-xs text-slate">
            {emisor.nit ? `NIT ${formatNit(emisor.nit)}` : 'Sin NIT'} {emisor.nrc ? `· NRC ${emisor.nrc}` : ''}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate">Receptor</dt>
          <dd className="truncate text-[12px] font-medium text-ink">{receptor.nombre}</dd>
          <dd className="truncate font-mono text-xs text-slate">
            {receptor.tipoDocumento === '13' ? 'DUI' : 'NIT'} {receptor.numDocumento ?? receptor.nit ?? '—'}
          </dd>
          {accionReceptor ? <dd className="mt-2">{accionReceptor}</dd> : null}
        </div>

        <div className="min-w-0">
          <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate">Emisión</dt>
          <dd className="font-mono text-xs text-ink">
            {formatDate(identificacion.fecEmi)} · {identificacion.horEmi}
          </dd>
        </div>
      </dl>

      <Plegable titulo="Ver datos completos" className="mx-4 mb-3 rounded-lg border border-line bg-surface-alt px-3 py-2 sm:mx-5" tituloClassName="text-xs font-medium text-link">
        <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate">Código de generación</dt>
            <dd className="break-all font-mono text-xs text-ink">{identificacion.codigoGeneracion}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate">Número de control</dt>
            <dd className="break-all font-mono text-xs text-ink">{identificacion.numeroControl}</dd>
          </div>
        </dl>
      </Plegable>

      {entry.warnings.length ? (
        <div className="mx-4 mb-4 flex gap-2 rounded-lg border border-warn/20 bg-warn-soft px-3 py-2 text-xs leading-relaxed text-warn sm:mx-5">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <ul className="space-y-0.5">
            {entry.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mx-4 mb-4 flex items-center gap-2 rounded-lg border border-teal/20 bg-teal-soft px-3 py-2 text-xs text-teal-deep sm:mx-5">
          <ShieldIcon className="h-4 w-4 shrink-0" />
          DTE válido: incluye identificación, emisor, receptor, ítems y resumen.
        </div>
      )}
    </Card>
  )
}
