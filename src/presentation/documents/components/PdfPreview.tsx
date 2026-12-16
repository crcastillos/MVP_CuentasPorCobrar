import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { descargarBlob, imprimirBlob } from '../../../infrastructure/pdf/pdfFiles'
import { Button, IconButton } from '../../ui/Button'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  FileIcon,
  PrintIcon,
  SpinnerIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from '../../ui/Icons'
import type { PdfVariant } from '../hooks/useGeneratedPdf'
import { Button as BotonBase } from '@/presentation/shadcn/ui/button'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type PdfPreviewVariant = 'estandar' | 'institucional'

type PdfPreviewProps = {
  title: string
  subtitle: string
  /** Oculta la identidad del documento cuando el contenedor ya la muestra en su cabecera. */
  mostrarInfo?: boolean
} & ({
  variants: Record<PdfPreviewVariant, PdfVariant>
  fileName: string
} | {
  archivo: PdfVariant
  ocupado: boolean
  bloqueoExportacion?: string
  ejecutar: (accion: 'imprimir' | 'descargar' | 'abrir') => void
})

const MIN_ZOOM = 0.6
const MAX_ZOOM = 2.4
const STEP = 0.2

const DISEÑOS: Array<{ id: PdfPreviewVariant; label: string }> = [
  { id: 'institucional', label: 'Institucional' },
  { id: 'estandar', label: 'Estándar' },
]

export function PdfPreview(props: PdfPreviewProps) {
  const { title, subtitle, mostrarInfo = true } = props
  const [vista, setVista] = useState<PdfPreviewVariant>('institucional')
  const unico = 'archivo' in props
  const activo = unico ? props.archivo : props.variants[vista]
  const exportacionDeshabilitada = unico && (props.ocupado || Boolean(props.bloqueoExportacion))

  const [documento, setDocumento] = useState<pdfjs.PDFDocumentProxy | null>(null)
  const [pageCount, setPageCount] = useState(0)
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [width, setWidth] = useState(0)
  const [rendering, setRendering] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const renderTaskRef = useRef<pdfjs.RenderTask | null>(null)

  useEffect(() => {
    let cancelled = false
    setDocumento(null)
    setPageCount(0)
    setPage(1)
    setError(null)

    const loadingTask = pdfjs.getDocument({ url: activo.url })
    loadingTask.promise
      .then((loaded) => {
        if (cancelled) return
        setDocumento(loaded)
        setPageCount(loaded.numPages)
      })
      .catch(() => {
        if (!cancelled) setError('No se pudo leer el PDF generado para la vista previa.')
      })

    return () => {
      cancelled = true
      loadingTask.destroy()
    }
  }, [activo.url])

  useEffect(() => {
    const node = viewportRef.current
    if (!node) return
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) setWidth(entry.contentRect.width)
    })
    observer.observe(node)
    setWidth(node.clientWidth)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false

    async function renderPage() {
      if (!documento) return
      const current = await documento.getPage(page)
      if (cancelled) return
      const canvas = canvasRef.current
      if (!canvas) return

      const baseWidth = Math.max(width - 2, 200)
      const baseScale = baseWidth / current.getViewport({ scale: 1 }).width
      const scale = baseScale * zoom
      const viewport = current.getViewport({ scale })
      const dpr = Math.min(window.devicePixelRatio || 1, 2)

      renderTaskRef.current?.cancel()
      setRendering(true)

      canvas.width = Math.floor(viewport.width * dpr)
      canvas.height = Math.floor(viewport.height * dpr)
      canvas.style.width = `${Math.floor(viewport.width)}px`
      canvas.style.height = `${Math.floor(viewport.height)}px`

      const task = current.render({
        canvas,
        viewport,
        transform: dpr === 1 ? undefined : [dpr, 0, 0, dpr, 0, 0],
      })
      renderTaskRef.current = task

      try {
        await task.promise
        if (!cancelled) setRendering(false)
      } catch (renderError) {
        if (!cancelled && (renderError as { name?: string })?.name !== 'RenderingCancelledException') {
          setError('No se pudo dibujar la página del PDF.')
          setRendering(false)
        }
      }
    }

    renderPage()
    return () => {
      cancelled = true
    }
  }, [documento, page, zoom, width])

  const zoomLabel = useMemo(() => `${Math.round(zoom * 100)}%`, [zoom])

  const cambiarZoom = useCallback((delta: number) => {
    setZoom((current) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((current + delta) * 100) / 100)))
  }, [])

  function descargar(id: PdfPreviewVariant) {
    if (unico) return
    const nombre = id === 'institucional' ? props.fileName.replace(/\.pdf$/i, '-institucional.pdf') : props.fileName
    descargarBlob(props.variants[id].blob, nombre)
  }

  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        {mostrarInfo && <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy/5 text-navy">
            <FileIcon className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-[13px] font-semibold text-navy">{title}</p>
            <p className="truncate text-xs text-slate">{subtitle}</p>
          </div>
        </div>}

        <div className="flex flex-wrap items-center gap-2">
          {!unico && <div className="flex items-center gap-0.5 rounded-lg border border-line-strong bg-white p-0.5" role="group" aria-label="Diseño del PDF">
            {DISEÑOS.map((diseno) => (
              <BotonBase unstyled
                key={diseno.id}
                type="button"
                aria-pressed={vista === diseno.id}
                onClick={() => setVista(diseno.id)}
                className={`h-7 rounded-md px-2 text-xs font-medium transition-colors ${
                  vista === diseno.id ? 'bg-navy text-white' : 'text-slate hover:bg-navy/5'
                }`}
              >
                {diseno.label}
              </BotonBase>
            ))}
          </div>}

          <div className="flex items-center rounded-lg border border-line-strong bg-white">
            <IconButton
              label="Página anterior"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1}
              className="h-8 rounded-r-none"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </IconButton>
            <span className="min-w-14 px-1 text-center font-mono text-xs text-slate">
              {pageCount ? `${page} / ${pageCount}` : '— / —'}
            </span>
            <IconButton
              label="Página siguiente"
              onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
              disabled={page >= pageCount}
              className="h-8 rounded-l-none"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </IconButton>
          </div>

          <div className="flex items-center rounded-lg border border-line-strong bg-white">
            <IconButton label="Reducir" onClick={() => cambiarZoom(-STEP)} disabled={zoom <= MIN_ZOOM} className="h-8">
              <ZoomOutIcon className="h-4 w-4" />
            </IconButton>
            <span className="min-w-11 text-center font-mono text-xs text-slate">{zoomLabel}</span>
            <IconButton label="Ampliar" onClick={() => cambiarZoom(STEP)} disabled={zoom >= MAX_ZOOM}
              className={unico ? 'h-8 min-w-max gap-1.5 px-2 sm:min-w-0 sm:px-0' : 'h-8'}>
              <ZoomInIcon className="h-4 w-4" />
              {unico && <span className="text-xs sm:hidden">Ampliar</span>}
            </IconButton>
          </div>

          <Button variant="secondary" size="sm" className="h-8" aria-label="Imprimir"
            disabled={exportacionDeshabilitada}
            onClick={() => unico ? props.ejecutar('imprimir') : void imprimirBlob(activo.blob)}>
            <PrintIcon className="h-4 w-4" />
            <span className={unico ? undefined : 'hidden sm:inline'}>Imprimir</span>
          </Button>
          {unico ? <>
            <Button size="sm" className="h-8" disabled={exportacionDeshabilitada} onClick={() => props.ejecutar('descargar')}>
              <DownloadIcon className="h-4 w-4" /> Descargar PDF
            </Button>
            <Button size="sm" variant="secondary" className="h-8" disabled={exportacionDeshabilitada} onClick={() => props.ejecutar('abrir')}>
              Abrir PDF para imprimir
            </Button>
          </> : <><Button
            variant="secondary"
            size="sm"
            onClick={() => descargar('estandar')}
            className="h-8"
            aria-label="Descargar PDF estándar"
            title="Descargar PDF estándar"
          >
            <DownloadIcon className="h-4 w-4" />
            <span className="hidden md:inline">Estándar</span>
          </Button>
          <Button
            size="sm"
            onClick={() => descargar('institucional')}
            className="h-8"
            aria-label="Descargar PDF institucional"
            title="Descargar PDF institucional"
          >
            <DownloadIcon className="h-4 w-4" />
            <span className="hidden md:inline">Institucional</span>
          </Button></>}
          {unico && props.bloqueoExportacion &&
            <p className="basis-full text-xs text-slate" role="status">{props.bloqueoExportacion}</p>}
        </div>
      </div>

      <div
        ref={viewportRef}
        className="scrollbar-thin relative overflow-auto rounded-b-2xl bg-surface-muted px-3 py-5 sm:px-6 sm:py-7"
        style={{ maxHeight: 'min(78vh, 900px)' }}
      >
        <div className="mx-auto w-fit">
          <div className="relative mx-auto overflow-hidden rounded-[3px] bg-white shadow-[0_18px_50px_-24px_rgba(15,47,99,0.55)] ring-1 ring-black/5">
            <canvas ref={canvasRef} className="block" aria-label="Vista previa del PDF generado" />
            {rendering && !error ? (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70">
                <SpinnerIcon className="h-6 w-6 text-navy" />
              </div>
            ) : null}
          </div>
        </div>

        {error ? (
          <p className="mx-auto mt-4 max-w-md rounded-lg bg-danger-soft px-3 py-2 text-center text-[12px] text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  )
}
