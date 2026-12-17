import { useRef, useState, type DragEvent } from 'react'
import { Button } from '../../ui/Button'
import { Card, CardHeader } from '../../ui/Card'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { ConfirmActionDialog } from '../../ui/ConfirmActionDialog'
import { UploadDetailDialog } from './UploadDetailDialog'
import { LoadingDialog } from '../../ui/LoadingDialog'
import { DocumentList } from './DocumentList'
import { type DteCardData } from './DteCard'
import { FolderIcon, SpinnerIcon, UploadIcon, FileIcon } from '../../ui/Icons'
import { removeFromListConfirmText } from '../deleteMessages'
import type { DteFileEntry } from '../../../domain/documents/dte'
import { Input } from '@/presentation/shadcn/ui/input'

interface UploadPanelProps {
  entries: DteFileEntry[]
  discarded: string[]
  notice: string | null
  isReading: boolean
  selectedName: string | null
  savingName?: string | null
  storedCodes: ReadonlySet<string>
  onFiles: (files: File[]) => void
  onSelect: (fileName: string) => void
  onSaveEntry?: (fileName: string) => void
  onRemove: (fileName: string) => void
  onClear: () => void
}

const toCardData = (entry: DteFileEntry, storedCodes: ReadonlySet<string>): DteCardData => ({
  id: entry.fileName,
  tipoDte: entry.document?.identificacion.tipoDte ?? '',
  version: entry.document?.identificacion.version,
  identificador: entry.document?.identificacion.numeroControl ?? entry.fileName,
  cliente: entry.document?.receptor.nombre ?? '',
  importe: entry.document?.resumen.totalPagar ?? null,
  nota: entry.error ?? undefined,
  alreadyStored: entry.document
    ? storedCodes.has(entry.document.identificacion.codigoGeneracion)
    : false,
})

interface DirEntry {
  kind: 'file' | 'directory'
  getFile?: () => Promise<File>
  values?: () => AsyncIterable<DirEntry>
}

async function readDirectory(handle: DirEntry, out: File[] = []): Promise<File[]> {
  if (!handle.values) return out
  for await (const entry of handle.values()) {
    if (entry.kind === 'file' && entry.getFile) {
      out.push(await entry.getFile())
    } else if (entry.kind === 'directory') {
      await readDirectory(entry, out)
    }
  }
  return out
}

export function UploadPanel({
  entries,
  discarded,
  notice,
  isReading,
  selectedName,
  savingName,
  storedCodes,
  onFiles,
  onSelect,
  onSaveEntry,
  onRemove,
  onClear,
}: UploadPanelProps) {
  const fileInput = useRef<HTMLInputElement | null>(null)
  const folderInput = useRef<HTMLInputElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [pendingRemove, setPendingRemove] = useState<string | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)
  const [pendingFiles, setPendingFiles] = useState<File[] | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const total = entries.length
  const start = (page - 1) * pageSize
  const cardData = entries.slice(start, start + pageSize).map((entry) => toCardData(entry, storedCodes))

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    const files = Array.from(event.dataTransfer.files ?? [])
    if (files.length) setPendingFiles(files)
  }

  // Usa el selector de directorios moderno (sin el aviso nativo de "cargar N archivos").
  // Si el navegador no lo soporta, cae al input clásico con webkitdirectory.
  const handleFolderClick = async () => {
    const picker = (
      window as unknown as { showDirectoryPicker?: () => Promise<DirEntry> }
    ).showDirectoryPicker

    if (typeof picker === 'function') {
      try {
        const handle = await picker.call(window)
        const files = await readDirectory(handle)
        if (files.length) setPendingFiles(files)
      } catch {
        // el usuario canceló el selector
      }
      return
    }

    folderInput.current?.click()
  }

  return (
    <Card>
      <CardHeader
        title="Documentos DTE"
        description="Arrastra archivos o selecciona una carpeta."
        action={
          entries.length ? (
            <Button variant="ghost" size="sm" onClick={onClear}>
              Limpiar
            </Button>
          ) : null
        }
      />

      <div className="space-y-3 p-4 sm:p-5">
        <div
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
            dragging ? 'border-teal bg-teal-soft/60' : 'border-line-strong bg-surface-soft'
          }`}
        >
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-navy/[0.07] text-navy">
            {isReading ? <SpinnerIcon className="h-5 w-5" /> : <UploadIcon className="h-5 w-5" />}
          </div>
          <p className="mt-2 font-display text-[13px] font-semibold text-navy">
            {isReading ? 'Leyendo archivos…' : 'Arrastra aquí tus archivos JSON'}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate">
            Solo se procesan archivos <code className="font-mono">.json</code>.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Button size="sm" variant={entries.length ? 'secondary' : 'primary'} onClick={() => fileInput.current?.click()} disabled={isReading}>
              <UploadIcon className="h-4 w-4" />
              Seleccionar archivos
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleFolderClick()} disabled={isReading}>
              <FolderIcon className="h-4 w-4" />
              Seleccionar carpeta
            </Button>
          </div>
        </div>

        <Input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          multiple
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? [])
            event.target.value = ''
            if (files.length) setPendingFiles(files)
          }}
        />
        <Input
          ref={folderInput}
          type="file"
          multiple
          className="hidden"
          // @ts-expect-error Atributos no estándar soportados por Chromium/WebKit
          webkitdirectory="true"
          directory="true"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? [])
            event.target.value = ''
            if (files.length) onFiles(files)
          }}
        />

        {notice || entries.length || discarded.length ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-soft px-3 py-2">
            <p className="min-w-0 text-xs text-slate">{notice ?? 'Revisa el detalle de la carga.'}</p>
            {entries.length || discarded.length ? (
              <Button variant="secondary" size="sm" onClick={() => setDetailOpen(true)}>
                <FileIcon className="h-4 w-4" />
                Detalle de la carga
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {entries.length > 0 ? (
        <>
          <div className="flex items-center justify-between border-t border-line px-4 pb-2 pt-3 sm:px-5">
            <p className="text-xs font-medium uppercase tracking-[0.08em] text-slate">
              Archivos cargados ({entries.length})
            </p>
            <p className="text-xs text-slate">
              {entries.filter((entry) => !entry.error).length} listos para guardar
            </p>
          </div>
          <DocumentList
            items={cardData}
            total={total}
            loading={false}
            error={null}
            selectedId={selectedName}
            savingId={savingName ?? null}
            deletingId={null}
            page={page}
            pageSize={pageSize}
            hasFilters={false}
            onSelect={(card: DteCardData) => onSelect(String(card.id))}
            onSave={onSaveEntry ? (card: DteCardData) => onSaveEntry(String(card.id)) : undefined}
            onDelete={(card: DteCardData) => setPendingRemove(String(card.id))}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            onRetry={() => {}}
          />
        </>
      ) : !isReading ? (
        <p className="px-4 pb-4 text-xs leading-relaxed text-slate sm:px-5">
          Aún no hay documentos. Carga los JSON originales de tus DTE.
        </p>
      ) : null}

      <ConfirmDialog
        open={pendingRemove !== null}
        title={removeFromListConfirmText.title}
        message={removeFromListConfirmText.message}
        onCancel={() => setPendingRemove(null)}
        onConfirm={() => {
          if (pendingRemove) onRemove(pendingRemove)
          setPendingRemove(null)
        }}
      />

      <UploadDetailDialog
        open={detailOpen}
        entries={entries}
        discarded={discarded}
        onClose={() => setDetailOpen(false)}
      />

      <ConfirmActionDialog
        open={pendingFiles !== null}
        title={`¿Cargar ${pendingFiles?.length ?? 0} ${(pendingFiles?.length ?? 0) === 1 ? 'archivo' : 'archivos'}?`}
        message="Se leerán y validarán los archivos seleccionados. Solo se procesarán los .json."
        confirmLabel="Cargar JSON"
        cancelLabel="Cancelar"
        onCancel={() => setPendingFiles(null)}
        onConfirm={() => {
          if (pendingFiles) onFiles(pendingFiles)
          setPendingFiles(null)
        }}
      />

      <LoadingDialog
        open={isReading}
        title="Procesando archivos…"
        message="Estamos leyendo y validando los archivos seleccionados. Solo se procesarán los .json."
      />
    </Card>
  )
}
