import { lazy, Suspense, useCallback, useState } from 'react'
import { useDteWorkspace } from '../hooks/useDteWorkspace'
import { useGeneratedPdf } from '../hooks/useGeneratedPdf'
import { UploadPanel } from '../components/UploadPanel'
import { DocumentSummary } from '../components/DocumentSummary'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { AlertIcon, CheckIcon, FileIcon, SpinnerIcon } from '../components/ui/Icons'
import { AlertDialog } from '../components/ui/AlertDialog'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { deleteConfirmText } from '../lib/deleteMessages'
import { getTemplate } from '../pdf/registry'
import { nombreArchivoPdf } from '../lib/pdfFiles'
import { uploadDocument } from '../api/dte'
import type { DteFileEntry } from '../types/dte'

const PdfPreview = lazy(() =>
  import('../components/PdfPreview').then((module) => ({ default: module.PdfPreview })),
)

export function LeerDte() {
  const workspace = useDteWorkspace()
  const selected = workspace.selected
  const document = selected?.document ?? null
  const template = document ? getTemplate(document.identificacion.tipoDte, document.identificacion.version) : null
  const pdf = useGeneratedPdf(document && template ? document : null)

  const [saving, setSaving] = useState(false)
  const [savingName, setSavingName] = useState<string | null>(null)
  const [saveResult, setSaveResult] = useState<{
    kind: 'success' | 'error' | 'duplicate'
    message: string
  } | null>(null)
  const [duplicateName, setDuplicateName] = useState<string | null>(null)
  const [pendingDuplicateRemove, setPendingDuplicateRemove] = useState<string | null>(null)

  const guardarEntrada = useCallback(
    async (fileName: string) => {
      const entry = workspace.entries.find((item) => item.fileName === fileName)
      if (!entry?.document) return
      setSavingName(fileName)
      setSaveResult(null)
      setDuplicateName(null)
      try {
        await uploadDocument(entry.raw)
        workspace.removeEntry(fileName)
        setSaveResult({ kind: 'success', message: `«${fileName}» se guardó en tu cuenta.` })
      } catch (err) {
        const { message, duplicado } = clasificarErrorGuardado(err)
        setSaveResult({ kind: duplicado ? 'duplicate' : 'error', message })
        if (duplicado) setDuplicateName(fileName)
      } finally {
        setSavingName(null)
      }
    },
    [workspace],
  )

  const guardar = useCallback(async () => {
    if (!selected?.document) return
    setSaving(true)
    setSaveResult(null)
    setDuplicateName(null)
    try {
      await uploadDocument(selected.raw)
      workspace.removeEntry(selected.fileName)
      setSaveResult({ kind: 'success', message: `«${selected.fileName}» se guardó en tu cuenta.` })
    } catch (err) {
      const { message, duplicado } = clasificarErrorGuardado(err)
      setSaveResult({ kind: duplicado ? 'duplicate' : 'error', message })
      if (duplicado) setDuplicateName(selected.fileName)
    } finally {
      setSaving(false)
    }
  }, [selected, workspace])

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      <div className="lg:col-span-5 xl:col-span-4">
        <UploadPanel
          entries={workspace.entries}
          discarded={workspace.discarded}
          notice={workspace.notice}
          isReading={workspace.isReading}
          selectedName={workspace.selectedName}
          savingName={savingName}
          onFiles={workspace.addFiles}
          onSelect={workspace.select}
          onSaveEntry={(fileName) => void guardarEntrada(fileName)}
          onRemove={workspace.removeEntry}
          onClear={workspace.clear}
        />
      </div>

      <div className="space-y-5 lg:col-span-7 xl:col-span-8">
        {!selected ? (
          <EmptyState />
        ) : selected.error ? (
          <EntryError entry={selected} />
        ) : !document || !template ? (
          <EntryError entry={selected} />
        ) : (
          <>
            <DocumentSummary entry={selected} />

            <Card className="px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-navy">¿Guardar este DTE en tu cuenta?</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate">
                    Se almacenará el JSON original de <span className="font-mono">{selected.fileName}</span> junto con sus
                    datos normalizados.
                  </p>
                </div>
                <Button onClick={() => void guardar()} disabled={saving}>
                  {saving ? 'Guardando…' : 'Guardar en servidor'}
                </Button>
              </div>
            </Card>

            {pdf.status === 'loading' ? (
              <Card className="flex min-h-[260px] flex-col items-center justify-center gap-3 px-6 py-12">
                <SpinnerIcon className="h-6 w-6 text-navy" />
                <p className="text-[12.5px] font-medium text-navy">Generando la representación gráfica…</p>
                <p className="text-[11.5px] text-slate">
                  Plantilla {template.shortName} Ver. {template.version}
                </p>
              </Card>
            ) : pdf.status === 'error' ? (
              <Card className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger-soft text-danger">
                  <AlertIcon className="h-5 w-5" />
                </span>
                <p className="text-[13px] font-semibold text-navy">No fue posible generar el PDF</p>
                <p className="max-w-md text-[11.5px] leading-relaxed text-slate">{pdf.error}</p>
              </Card>
            ) : pdf.status === 'ready' && pdf.url && pdf.blob ? (
              <Card className="overflow-hidden">
                <Suspense
                  fallback={
                    <div className="flex min-h-[280px] items-center justify-center">
                      <SpinnerIcon className="h-6 w-6 text-navy" />
                    </div>
                  }
                >
                  <PdfPreview
                    url={pdf.url}
                    blob={pdf.blob}
                    fileName={nombreArchivoPdf(document)}
                    title="Representación gráfica del DTE"
                    subtitle={`${template.name} · ${template.shortName} Ver. ${template.version}`}
                  />
                </Suspense>
              </Card>
            ) : null}
          </>
        )}
      </div>
    </div>

      <AlertDialog
        open={saveResult !== null}
        title={saveResult?.kind === 'success' ? 'DTE guardado' : 'No se pudo guardar'}
        message={saveResult?.message ?? ''}
        buttonLabel="Entendido"
        secondaryAction={
          saveResult?.kind === 'duplicate' && duplicateName
            ? {
                label: 'Quitar de la lista',
                onClick: () => {
                  setSaveResult(null)
                  setPendingDuplicateRemove(duplicateName)
                },
              }
            : undefined
        }
        illustration={
          saveResult?.kind === 'success' ? (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-soft text-teal">
              <CheckIcon className="h-7 w-7" />
            </span>
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-warn-soft text-warn">
              <AlertIcon className="h-7 w-7" />
            </span>
          )
        }
        onClose={() => setSaveResult(null)}
      />

      <ConfirmDialog
        open={pendingDuplicateRemove !== null}
        title={deleteConfirmText.title}
        message={deleteConfirmText.message}
        onCancel={() => setPendingDuplicateRemove(null)}
        onConfirm={() => {
          if (pendingDuplicateRemove) workspace.removeEntry(pendingDuplicateRemove)
          setPendingDuplicateRemove(null)
        }}
      />
    </>
  )
}

function clasificarErrorGuardado(err: unknown): { message: string; duplicado: boolean } {
  const message = err instanceof Error ? err.message : 'No fue posible guardar el documento.'
  return { message, duplicado: /ya existe/i.test(message) }
}

function EmptyState() {
  return (
    <Card className="flex min-h-[320px] flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-[#f8fbff] text-navy">
        <FileIcon className="h-7 w-7" />
      </span>
      <h2 className="font-display text-[16px] font-semibold text-navy">Carga un DTE para comenzar</h2>
      <p className="max-w-md text-[12px] leading-relaxed text-slate">
        Selecciona archivos JSON o una carpeta completa en el panel izquierdo. Identificaremos el tipo de documento, lo
        validaremos y generaremos su representación gráfica.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-1.5 text-[11px] text-slate-soft">
        <span className="rounded-md border border-line px-2 py-1">DTE-01 · Factura</span>
        <span className="rounded-md border border-line px-2 py-1">DTE-03 · CCF</span>
        <span className="rounded-md border border-line px-2 py-1">DTE-05 · Nota de crédito</span>
      </div>
    </Card>
  )
}

function EntryError({ entry }: { entry: DteFileEntry }) {
  const mensaje = entry.error ?? 'No fue posible interpretar el documento.'
  return (
    <Card className="overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line bg-danger-soft/60 px-4 py-4 sm:px-5">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-danger">
          <AlertIcon className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-[14px] font-semibold text-navy">El archivo no puede representarse</h2>
          <p className="truncate font-mono text-[11px] text-slate">{entry.fileName}</p>
        </div>
      </div>

      <div className="px-4 py-4 sm:px-5">
        <p className="whitespace-pre-line text-[12px] leading-relaxed text-danger">{mensaje}</p>
        <div className="mt-4 rounded-lg border border-line bg-[#fbfdff] px-3 py-2.5">
          <p className="text-[11px] font-medium text-navy">¿Qué puedes revisar?</p>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-slate">
            <li>Que el archivo tenga extensión .json y contenido JSON válido.</li>
            <li>Que corresponda a la estructura de un DTE emitido en El Salvador.</li>
            <li>Que su tipo y versión cuenten con plantilla de representación.</li>
          </ul>
        </div>
      </div>
    </Card>
  )
}
