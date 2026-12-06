import type { ReactNode } from 'react'
import type { DteFileEntry } from '../../../domain/documents/dte'
import { Badge, Card } from '../../ui/Card'
import { getTemplate } from '../../../application/documents/registry'
import { formatDate, formatNit, money } from '../../../shared/format'
import { nombreCondicionOperacion, TIPO_DTE_LABELS } from '../../../infrastructure/catalogs/dteLabels'
import { AlertIcon, ShieldIcon } from '../../ui/Icons'

export function DocumentSummary({ entry, accionReceptor }: { entry: DteFileEntry; accionReceptor?: ReactNode }) {
  const document = entry.document
  if (!document) return null
  const template = getTemplate(document.identificacion.tipoDte, document.identificacion.version)
  const { identificacion, emisor, receptor, resumen } = document
  const tipo = TIPO_DTE_LABELS[identificacion.tipoDte]?.nombre ?? `DTE ${identificacion.tipoDte}`

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="navy">DTE-{identificacion.tipoDte}</Badge>
            <Badge tone="sky">Ver. {identificacion.version}</Badge>
            {template ? <Badge tone="teal">{template.layout}</Badge> : <Badge tone="danger">Sin plantilla</Badge>}
            <Badge tone="neutral">Ambiente {identificacion.ambiente}</Badge>
          </div>
          <h2 className="mt-1.5 font-display text-[16px] font-semibold leading-tight tracking-[-0.015em] text-navy">
            {tipo}
          </h2>
          <p className="mt-0.5 truncate font-mono text-[11px] text-slate">{identificacion.numeroControl}</p>
        </div>

        <div className="text-right">
          <p className="text-[10px] font-medium uppercase tracking-[0.09em] text-slate">Total a pagar</p>
          <p className="font-display text-[20px] font-semibold leading-tight text-navy">${money(resumen.totalPagar)}</p>
          <p className="text-[10.5px] text-slate" title="Condición declarada en el JSON original del DTE">
            Condición declarada: {nombreCondicionOperacion(resumen.condicionOperacion) ?? '—'}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 px-4 py-3 sm:grid-cols-3 sm:px-5">
        <div className="min-w-0">
          <dt className="text-[10px] font-medium uppercase tracking-[0.08em] text-slate">Emisor</dt>
          <dd className="truncate text-[12px] font-medium text-ink">{emisor.nombre}</dd>
          <dd className="truncate font-mono text-[10.5px] text-slate">
            {emisor.nit ? `NIT ${formatNit(emisor.nit)}` : 'Sin NIT'} {emisor.nrc ? `· NRC ${emisor.nrc}` : ''}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-[10px] font-medium uppercase tracking-[0.08em] text-slate">Receptor</dt>
          <dd className="truncate text-[12px] font-medium text-ink">{receptor.nombre}</dd>
          <dd className="truncate font-mono text-[10.5px] text-slate">
            {receptor.tipoDocumento === '13' ? 'DUI' : 'NIT'} {receptor.numDocumento ?? receptor.nit ?? '—'}
          </dd>
          {accionReceptor ? <dd className="mt-2">{accionReceptor}</dd> : null}
        </div>

        <div className="min-w-0">
          <dt className="text-[10px] font-medium uppercase tracking-[0.08em] text-slate">Emisión</dt>
          <dd className="font-mono text-[11px] text-ink">
            {formatDate(identificacion.fecEmi)} · {identificacion.horEmi}
          </dd>
        </div>
      </dl>

      <details className="mx-4 mb-3 rounded-lg border border-line bg-[#fbfdff] px-3 py-2 sm:mx-5">
        <summary className="cursor-pointer text-[11px] font-medium text-link">Ver datos completos</summary>
        <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-[10px] font-medium uppercase tracking-[0.08em] text-slate">Código de generación</dt>
            <dd className="break-all font-mono text-[10.5px] text-ink">{identificacion.codigoGeneracion}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-[10px] font-medium uppercase tracking-[0.08em] text-slate">Número de control</dt>
            <dd className="break-all font-mono text-[10.5px] text-ink">{identificacion.numeroControl}</dd>
          </div>
        </dl>
      </details>

      {entry.warnings.length ? (
        <div className="mx-4 mb-4 flex gap-2 rounded-lg border border-warn/20 bg-warn-soft px-3 py-2 text-[11.5px] leading-relaxed text-warn sm:mx-5">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <ul className="space-y-0.5">
            {entry.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mx-4 mb-4 flex items-center gap-2 rounded-lg border border-teal/20 bg-teal-soft px-3 py-2 text-[11.5px] text-[#0a7c6c] sm:mx-5">
          <ShieldIcon className="h-4 w-4 shrink-0" />
          DTE válido: incluye identificación, emisor, receptor, ítems y resumen.
        </div>
      )}
    </Card>
  )
}
