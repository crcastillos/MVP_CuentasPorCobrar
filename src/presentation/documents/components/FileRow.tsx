import type { DteFileEntry } from '../../../domain/documents/dte'
import { Badge } from '../../ui/Card'
import { IconButton } from '../../ui/Button'
import { getTemplate } from '../../../application/documents/registry'
import { AlertIcon, CheckIcon, FileIcon, TrashIcon } from '../../ui/Icons'
import { formatPdfSize } from '../../../shared/format'
import { Button } from '@/presentation/shadcn/ui/button'

interface FileRowProps {
  entry: DteFileEntry
  selected: boolean
  onSelect: () => void
  onRemove: () => void
}

export function FileRow({ entry, selected, onSelect, onRemove }: FileRowProps) {
  const document = entry.document
  const template = document
    ? getTemplate(document.identificacion.tipoDte, document.identificacion.version)
    : null
  const valido = Boolean(document && !entry.error)

  return (
    <li
      className={`group relative rounded-xl border transition-colors ${
        selected
          ? 'border-navy/30 bg-navy/[0.035]'
          : 'border-line bg-white hover:border-sky-line hover:bg-surface-alt'
      }`}
    >
      <div className="flex items-start gap-3 p-3">
        <Button unstyled
          type="button"
          onClick={onSelect}
          className="flex min-w-0 flex-1 items-start gap-3 text-left"
          aria-pressed={selected}
        >
          <span
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
              valido ? 'bg-teal-soft text-teal' : 'bg-danger-soft text-danger'
            }`}
          >
            {valido ? <CheckIcon className="h-4 w-4" /> : <AlertIcon className="h-4 w-4" />}
          </span>

          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <FileIcon className="h-3.5 w-3.5 shrink-0 text-slate" />
              <span className="truncate text-[12.5px] font-medium text-ink">{entry.fileName}</span>
            </span>

            <span className="mt-1 flex flex-wrap items-center gap-1.5">
              {template ? (
                <>
                  <Badge tone="navy">{template.shortName}</Badge>
                  <Badge tone="sky">Ver. {template.version}</Badge>
                </>
              ) : document ? (
                <Badge tone="danger">Tipo {document.identificacion.tipoDte}</Badge>
              ) : null}
              <span className="text-xs text-slate">{formatPdfSize(entry.size)}</span>
            </span>

            {!valido && entry.error ? (
              <span className="mt-1.5 line-clamp-2 block whitespace-pre-line text-xs leading-relaxed text-danger">
                {entry.error}
              </span>
            ) : null}
          </span>
        </Button>

        <IconButton label={`Quitar ${entry.fileName}`} onClick={onRemove} className="mt-0.5 h-7 w-7 hover:bg-danger-soft hover:text-danger">
          <TrashIcon className="h-3.5 w-3.5" />
        </IconButton>
      </div>

      {selected && document && !template ? (
        <p className="border-t border-line px-3 py-2 text-xs leading-relaxed text-danger">
          No existe una plantilla para esta combinación de tipo y versión de DTE. Plantillas disponibles: DTE-01 Ver.
          2, DTE-03 Ver. 3, DTE-03 Ver. 4 y DTE-05 Ver. 4.
        </p>
      ) : null}
    </li>
  )
}
