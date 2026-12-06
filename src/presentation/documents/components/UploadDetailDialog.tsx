import { Modal } from '../../ui/Modal'
import { AlertIcon, CheckIcon, FileIcon } from '../../ui/Icons'
import type { DteFileEntry } from '../../../domain/documents/dte'

export function UploadDetailDialog({
  open,
  entries,
  discarded,
  onClose,
}: {
  open: boolean
  entries: DteFileEntry[]
  discarded: string[]
  onClose: () => void
}) {
  const validos = entries.filter((entry) => entry.document && !entry.error)
  const conObservaciones = entries.filter((entry) => entry.error)

  return (
    <Modal
      open={open}
      title="Detalle de la carga"
      subtitle="Archivos leídos y archivos omitidos en esta carga."
      onClose={onClose}
    >
      <div className="space-y-5 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <SummaryChip label="Leídos" value={entries.length} tone="navy" />
          <SummaryChip label="Válidos" value={validos.length} tone="teal" />
          <SummaryChip label="Con observaciones" value={conObservaciones.length} tone="warn" />
          <SummaryChip label="Descartados" value={discarded.length} tone="slate" />
        </div>

        <section>
          <h3 className="text-[12.5px] font-semibold text-navy">Leídos ({entries.length})</h3>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate">
            Archivos JSON que se procesaron correctamente.
          </p>

          {entries.length ? (
            <ul className="mt-2 space-y-1.5">
              {entries.map((entry) => {
                const ok = Boolean(entry.document && !entry.error)
                return (
                  <li key={entry.fileName} className="flex items-start gap-2 rounded-lg border border-line px-3 py-2">
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                        ok ? 'bg-teal-soft text-teal' : 'bg-warn-soft text-warn'
                      }`}
                    >
                      {ok ? <CheckIcon className="h-3.5 w-3.5" /> : <AlertIcon className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-[11.5px] text-ink" title={entry.fileName}>
                        {entry.fileName}
                      </p>
                      {entry.error ? (
                        <p className="mt-0.5 text-[11px] leading-relaxed text-warn">{entry.error}</p>
                      ) : null}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-medium ${
                        ok ? 'bg-teal-soft text-teal' : 'bg-warn-soft text-warn'
                      }`}
                    >
                      {ok ? 'Válido' : 'Con observaciones'}
                    </span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="mt-2 rounded-lg border border-dashed border-line px-3 py-4 text-center text-[11.5px] text-slate">
              No se leyó ningún archivo JSON en esta carga.
            </p>
          )}
        </section>

        <section>
          <h3 className="text-[12.5px] font-semibold text-navy">Descartados ({discarded.length})</h3>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate">
            Archivos que se omitieron porque no son JSON; no se leyeron.
          </p>

          {discarded.length ? (
            <ul className="mt-2 space-y-1.5">
              {discarded.map((name) => (
                <li key={name} className="flex items-start gap-2 rounded-lg border border-line px-3 py-2">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-mist text-slate">
                    <FileIcon className="h-3.5 w-3.5" />
                  </span>
                  <p className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-slate" title={name}>
                    {name}
                  </p>
                  <span className="shrink-0 rounded-full bg-mist px-2 py-0.5 text-[10.5px] font-medium text-slate">
                    No es JSON
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 rounded-lg border border-dashed border-line px-3 py-4 text-center text-[11.5px] text-slate">
              No se descartó ningún archivo.
            </p>
          )}
        </section>

        <p className="rounded-lg border border-sky/20 bg-sky-soft px-3 py-2 text-[11px] leading-relaxed text-link">
          Solo se procesan archivos <code className="font-mono">.json</code>. Los archivos descartados no afectan tu
          carga y puedes ignorarlos.
        </p>
      </div>
    </Modal>
  )
}

function SummaryChip({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone: 'navy' | 'teal' | 'warn' | 'slate'
}) {
  const tones: Record<'navy' | 'teal' | 'warn' | 'slate', string> = {
    navy: 'bg-navy/5 text-navy',
    teal: 'bg-teal-soft text-teal',
    warn: 'bg-warn-soft text-warn',
    slate: 'bg-mist text-slate',
  }

  return (
    <div className={`rounded-lg px-3 py-2 ${tones[tone]}`}>
      <p className="text-[16px] font-semibold leading-none">{value}</p>
      <p className="mt-1 text-[10.5px] font-medium uppercase tracking-[0.05em] opacity-80">{label}</p>
    </div>
  )
}
