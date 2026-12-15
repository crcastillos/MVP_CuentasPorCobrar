import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { CloseIcon, FileIcon } from '../ui/Icons'

export function DialogoVistaPrevia({ version, subtitulo, origen, cerrar, children }: {
  version: number; subtitulo?: string; origen?: HTMLButtonElement; cerrar: () => void; children: ReactNode
}) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const desdeFondo = useRef(false)

  useLayoutEffect(() => {
    const elemento = dialogo.current
    if (!elemento || !origen) return
    elemento.showModal()
    return () => elemento.close()
  }, [origen])

  return <dialog
    ref={dialogo}
    aria-label="Vista previa del presupuesto"
    className="m-auto max-h-[94vh] w-[calc(100%-1.5rem)] max-w-[1120px] overflow-hidden rounded-2xl border border-stitch-line bg-white p-0 shadow-2xl backdrop:bg-stitch-navy/45 backdrop:backdrop-blur-sm sm:w-[calc(100%-3rem)]"
    onPointerDown={event => { desdeFondo.current = event.target === event.currentTarget }}
    onClick={event => {
      if (desdeFondo.current && event.target === event.currentTarget) event.currentTarget.close()
      desdeFondo.current = false
    }}
    onClose={event => {
      if (!origen || event.currentTarget.open || !event.currentTarget.isConnected) return
      cerrar()
      origen.focus()
    }}
  >
    <div className="flex max-h-[94vh] flex-col">
      <header className="flex items-start justify-between gap-3 border-b border-stitch-line px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-stitch-surface-soft text-stitch-navy">
            <FileIcon className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-stitch-navy">Vista previa del presupuesto</h2>
            <p className="mt-0.5 text-xs text-stitch-muted">{subtitulo ?? `Versión ${version}`}</p>
          </div>
        </div>
        <form method="dialog">
          <button type="submit" aria-label="Cerrar"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stitch-line-strong text-stitch-muted transition-colors hover:bg-stitch-surface-soft hover:text-stitch-navy">
            <CloseIcon className="h-4 w-4" />
          </button>
        </form>
      </header>
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain">{children}</div>
    </div>
  </dialog>
}
