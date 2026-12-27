import { lazy, Suspense, useCallback, useState } from 'react'
import { useDteWorkspace } from '../hooks/useDteWorkspace'
import { useDteExistencias } from '../hooks/useDteExistencias'
import { useGeneratedPdf } from '../hooks/useGeneratedPdf'
import { UploadPanel } from '../components/UploadPanel'
import { DocumentSummary } from '../components/DocumentSummary'
import { Card } from '../../ui/Card'
import { Button } from '../../ui/Button'
import { InfoNote, PageHeader } from '../../ui/Layout'
import { Steps } from '../../ui/Steps'
import { AlertIcon, CheckIcon, FileIcon, SpinnerIcon } from '../../ui/Icons'
import { AlertDialog } from '../../ui/AlertDialog'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { PaymentConditionDialog } from '../../payments/PaymentConditionDialog'
import { removeFromListConfirmText } from '../deleteMessages'
import { formatIsoDateLong, PAYMENT_CONDITION_LABELS } from '../../payments/paymentTermsDisplay'
import { getTemplate } from '../../../application/documents/registry'
import { nombreArchivoPdf } from '../../../infrastructure/pdf/pdfFiles'
import { uploadDocument } from '../../../infrastructure/http/dte'
import { ApiError } from '../../../infrastructure/http/client'
import { mensajeConflictoDte } from '../conflictosDte'
import { ConsultaConflictoDte } from '../ConsultaConflictoDte'
import { ClienteDesdeVenta } from '../../clientes/ClienteDesdeVenta'
import type { PaymentTermsInput } from '../../../application/payments/paymentTermsTypes'
import type { DteFileEntry } from '../../../domain/documents/dte'

const PdfPreview = lazy(() =>
  import('../components/PdfPreview').then((module) => ({ default: module.PdfPreview })),
)

const PASOS = ['Carga el JSON', 'Revisa el resumen', 'Guarda con su condición']

export function LeerDte() {
  const workspace = useDteWorkspace()
  const storedCodes = useDteExistencias(workspace.entries)
  const selected = workspace.selected
  const document = selected?.document ?? null
  const selectedStored = document ? storedCodes.has(document.identificacion.codigoGeneracion) : false
  const template = document ? getTemplate(document.identificacion.tipoDte, document.identificacion.version) : null
  const pdf = useGeneratedPdf(document && template ? document : null)

  const [saveTarget, setSaveTarget] = useState<DteFileEntry | null>(null)
  const [saving, setSaving] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [conflictoConsulta, setConflictoConsulta] = useState(false)
  const [saveResult, setSaveResult] = useState<{
    kind: 'success' | 'duplicate' | 'cancelled'
    message: string
    ventaId?: number
  } | null>(null)
  const [duplicateName, setDuplicateName] = useState<string | null>(null)
  const [pendingDuplicateRemove, setPendingDuplicateRemove] = useState<string | null>(null)
  const [mostrarPdf, setMostrarPdf] = useState(false)

  const abrirGuardado = useCallback(
    (fileName: string) => {
      const entry = workspace.entries.find((item) => item.fileName === fileName)
      if (!entry?.document) return
      setSaveTarget(entry)
      setDialogError(null)
      setConflictoConsulta(false)
      setSaveResult(null)
      setDuplicateName(null)
    },
    [workspace.entries],
  )

  const confirmarGuardado = useCallback(
    async (terms: PaymentTermsInput) => {
      const target = saveTarget
      if (!target?.document) return

      setSaving(true)
      setDialogError(null)
      setConflictoConsulta(false)
      try {
        const saved = await uploadDocument(target.raw, terms)
        workspace.removeEntry(target.fileName)
        setSaveTarget(null)
        const condicion = PAYMENT_CONDITION_LABELS[saved.condicionPago]
        const vencimiento = saved.fechaVencimiento
          ? `, con vencimiento el ${formatIsoDateLong(saved.fechaVencimiento)}`
          : ''
        setSaveResult({
          kind: 'success',
          ventaId: ['01', '03'].includes(saved.tipoDte) ? saved.id : undefined,
          message: `«${target.fileName}» se guardó con condición de pago ${condicion}${vencimiento}.`,
        })
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          setConflictoConsulta(true)
          setDialogError(mensajeConflictoDte(err) ?? 'El documento ya está registrado. Revisa Cuentas por cobrar → DTE registrados. Tu archivo sigue en la lista.')
          return
        }
        const mensaje = mensajeConflictoDte(err)
        if (mensaje) { setDialogError(mensaje); return }
        const { message, duplicado } = clasificarErrorGuardado(err)
        if (duplicado) {
          setSaveTarget(null)
          setSaveResult({ kind: 'duplicate', message })
          setDuplicateName(target.fileName)
        } else {
          setDialogError(message)
        }
      } finally {
        setSaving(false)
      }
    },
    [saveTarget, workspace],
  )

  const cancelarGuardado = useCallback(() => {
    const target = saveTarget
    setSaveTarget(null)
    setDialogError(null)
    if (target) {
      setSaveResult({
        kind: 'cancelled',
        message: `No se guardó «${target.fileName}». La operación se canceló antes de confirmar la condición de pago.`,
      })
    }
  }, [saveTarget])

  return (
    <>
      <PageHeader
        eyebrow="Documentos"
        title="Leer DTE"
        description="Valida documentos desde JSON y guárdalos con su condición de pago."
      />
      <div className="mb-4">
        <Steps current={selected ? 2 : 1} items={PASOS} />
      </div>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <UploadPanel
          entries={workspace.entries}
          discarded={workspace.discarded}
          notice={workspace.notice}
          isReading={workspace.isReading}
          selectedName={workspace.selectedName}
          savingName={saving ? saveTarget?.fileName ?? null : null}
          storedCodes={storedCodes}
          onFiles={workspace.addFiles}
          onSelect={workspace.select}
          onSaveEntry={abrirGuardado}
          onRemove={workspace.removeEntry}
          onClear={workspace.clear}
        />
      </div>

      <div className="space-y-5 lg:col-span-8">
        {!selected ? (
          <EmptyState />
        ) : selected.error ? (
          <EntryError entry={selected} />
        ) : !document || !template ? (
          <EntryError entry={selected} />
        ) : (
          <>
            <DocumentSummary entry={selected} />

            <div className="space-y-3 lg:sticky lg:top-16">
              {selectedStored ? (
                <InfoNote tone="success">
                  Este documento ya está almacenado en el servidor. No es necesario guardarlo de nuevo.
                </InfoNote>
              ) : (
                <Card className="px-4 py-2.5 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium text-navy">Guardar DTE</p>
                      <p className="mt-0.5 truncate text-xs text-slate">
                        <span className="font-mono">{selected.fileName}</span> · Se solicitará la condición de pago.
                      </p>
                    </div>
                    <Button size="sm" onClick={() => abrirGuardado(selected.fileName)} disabled={saving}>
                      {saving ? 'Guardando…' : 'Guardar DTE'}
                    </Button>
                  </div>
                </Card>
              )}

              <Card className="px-4 py-2.5 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-navy">Representación gráfica</p>
                    <p className="mt-0.5 text-xs text-slate">
                      {pdf.status === 'loading'
                        ? 'Generando el PDF…'
                        : 'Abre la vista previa, imprime o descarga el documento.'}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setMostrarPdf((valor) => !valor)}
                    disabled={pdf.status !== 'ready'}
                  >
                    {mostrarPdf ? 'Ocultar vista previa' : 'Ver representación'}
                  </Button>
                </div>
              </Card>
            </div>

            {mostrarPdf ? (
              pdf.status === 'loading' ? (
                <Card className="flex min-h-[260px] flex-col items-center justify-center gap-3 px-6 py-12">
                  <SpinnerIcon className="h-6 w-6 text-navy" />
                  <p className="text-[12.5px] font-medium text-navy">Generando la representación gráfica…</p>
                  <p className="text-xs text-slate">
                    Plantilla {template.shortName} Ver. {template.version}
                  </p>
                </Card>
              ) : pdf.status === 'error' ? (
                <Card className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger-soft text-danger">
                    <AlertIcon className="h-5 w-5" />
                  </span>
                  <p className="text-[13px] font-semibold text-navy">No se pudo generar el PDF</p>
                  <p className="max-w-md text-xs leading-relaxed text-slate">{pdf.error}</p>
                </Card>
              ) : pdf.status === 'ready' && pdf.estandar && pdf.institucional ? (
                <div data-sin-color>
                <Card className="overflow-hidden">
                  <Suspense
                    fallback={
                      <div className="flex min-h-[280px] items-center justify-center">
                        <SpinnerIcon className="h-6 w-6 text-navy" />
                      </div>
                    }
                  >
                    <PdfPreview
                      variants={{ estandar: pdf.estandar, institucional: pdf.institucional }}
                      fileName={nombreArchivoPdf(document)}
                      title="Representación gráfica del DTE"
                      subtitle={`${template.name} · ${template.shortName} Ver. ${template.version}`}
                    />
                  </Suspense>
                </Card>
                </div>
              ) : null
            ) : null}
          </>
        )}
      </div>
    </div>

      {saveResult?.ventaId ? <ClienteDesdeVenta key={saveResult.ventaId} id={saveResult.ventaId}
        mensaje={saveResult.message} cerrar={() => setSaveResult(null)} /> : null}
      <AlertDialog
        open={saveResult !== null && !saveResult.ventaId}
        title={
          saveResult?.kind === 'success'
            ? 'DTE guardado'
            : saveResult?.kind === 'cancelled'
              ? 'Documento no almacenado'
              : 'No se pudo guardar'
        }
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
        title={removeFromListConfirmText.title}
        message={removeFromListConfirmText.message}
        onCancel={() => setPendingDuplicateRemove(null)}
        onConfirm={() => {
          if (pendingDuplicateRemove) workspace.removeEntry(pendingDuplicateRemove)
          setPendingDuplicateRemove(null)
        }}
      />

      {saveTarget ? (
        <PaymentConditionDialog
          key={saveTarget.fileName}
          open
          mode="create"
          fileName={saveTarget.fileName}
          documentLabel={saveTarget.document?.identificacion.numeroControl}
          fechaEmision={saveTarget.document?.identificacion.fecEmi ?? ''}
          saving={saving}
          serverError={dialogError}
          consultaConflicto={conflictoConsulta ? <ConsultaConflictoDte /> : undefined}
          onCancel={cancelarGuardado}
          onConfirm={(terms) => void confirmarGuardado(terms)}
        />
      ) : null}
    </>
  )
}

function clasificarErrorGuardado(err: unknown): { message: string; duplicado: boolean } {
  const message = err instanceof Error ? err.message : 'No se pudo guardar el documento.'
  return { message, duplicado: /ya existe/i.test(message) }
}

function EmptyState() {
  return (
    <Card className="flex flex-wrap items-center gap-4 px-5 py-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-soft text-navy">
        <FileIcon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-[15px] font-semibold text-navy">Carga un DTE para comenzar</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-slate">
          Selecciona archivos JSON o una carpeta. Validaremos la estructura y generaremos la representación gráfica.
        </p>
        <p className="mt-1 text-xs text-slate">Compatible con DTE-01, DTE-03 y DTE-05.</p>
      </div>
    </Card>
  )
}

function EntryError({ entry }: { entry: DteFileEntry }) {
  const mensaje = entry.error ?? 'No se pudo interpretar el documento.'
  return (
    <Card className="overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line bg-danger-soft/60 px-4 py-4 sm:px-5">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-danger">
          <AlertIcon className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-[14px] font-semibold text-navy">El archivo no puede representarse</h2>
          <p className="truncate font-mono text-xs text-slate">{entry.fileName}</p>
        </div>
      </div>

      <div className="px-4 py-4 sm:px-5">
        <p className="whitespace-pre-line text-[12px] leading-relaxed text-danger">{mensaje}</p>
        <div className="mt-4 rounded-lg border border-line bg-surface-alt px-3 py-2.5">
          <p className="text-xs font-medium text-navy">¿Qué puedes revisar?</p>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate">
            <li>Que el archivo tenga extensión .json y contenido JSON válido.</li>
            <li>Que corresponda a la estructura de un DTE emitido en El Salvador.</li>
            <li>Que su tipo y versión cuenten con plantilla de representación.</li>
          </ul>
        </div>
      </div>
    </Card>
  )
}
