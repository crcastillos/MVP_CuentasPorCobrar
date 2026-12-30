/** Piezas visuales compartidas por los reportes: cabecera, cifras, exportación y carga. */
import { useEffect, useState, type ReactNode } from 'react'
import { FileSpreadsheet, FileText, TriangleAlert } from 'lucide-react'
import { Skeleton } from '../shadcn/ui/skeleton'
import { Button } from '../ui/Button'

export function CabeceraResultado({ titulo, children, acciones }: { titulo: ReactNode; children?: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 space-y-0.5 text-xs break-words text-muted-foreground">
        <h2 className="text-lg font-semibold leading-snug tabular-nums text-foreground">{titulo}</h2>
        {children}
      </div>
      {acciones}
    </div>
  )
}

export function Exportar({ descarga, bloqueado = false, excel, pdf }: {
  descarga: 'xlsx' | 'pdf' | null
  bloqueado?: boolean
  excel: () => void
  pdf: () => void
}) {
  return (
    <div className="flex w-full flex-wrap gap-2 sm:w-auto">
      <Button size="sm" variant="secondary" className="flex-1 max-sm:min-h-11 sm:flex-none" aria-label="Descargar Excel"
        disabled={descarga !== null || bloqueado} onClick={excel}>
        <FileSpreadsheet aria-hidden="true" className="size-4" />
        {descarga === 'xlsx' ? 'Preparando Excel…' : 'Descargar Excel'}
      </Button>
      <Button size="sm" variant="secondary" className="flex-1 max-sm:min-h-11 sm:flex-none" aria-label="Descargar PDF"
        disabled={descarga !== null || bloqueado} onClick={pdf}>
        <FileText aria-hidden="true" className="size-4" />
        {descarga === 'pdf' ? 'Preparando PDF…' : 'Descargar PDF'}
      </Button>
    </div>
  )
}

const tonos = {
  normal: 'border-border bg-card',
  principal: 'border-primary/40 bg-accent',
  /** Lo cobrado o a favor. */
  positivo: 'border-success-line bg-success-soft',
  alerta: 'border-destructive/40 bg-destructive-soft',
}

export function Cifra({ etiqueta, valor, tono = 'normal', nota }: {
  etiqueta: string
  valor: ReactNode
  tono?: keyof typeof tonos
  nota?: ReactNode
}) {
  return (
    <div className={`min-w-0 rounded-xl border px-4 py-3 ${tonos[tono]}`}>
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {tono === 'alerta' && <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0 text-destructive" />}
        {etiqueta}
      </dt>
      <dd className={`mt-1 break-words font-bold tabular-nums ${tono === 'normal' || tono === 'positivo' ? 'text-lg' : 'text-2xl'} ${tono === 'alerta' ? 'text-destructive' : 'text-foreground'}`}>
        {valor}
      </dd>
      {nota && <dd className="mt-0.5 text-xs text-muted-foreground">{nota}</dd>}
    </div>
  )
}

/** Pares etiqueta/importe alineados a la derecha; `fuerte` marca la cifra que decide. */
export function Importes({ filas }: { filas: { etiqueta: string; valor: ReactNode; fuerte?: boolean; nota?: string }[] }) {
  return (
    <dl className="max-w-xs space-y-0.5 tabular-nums">
      {filas.map(({ etiqueta, valor, fuerte, nota }) => (
        <div key={etiqueta} className={`flex items-baseline justify-between gap-3 ${fuerte ? 'mt-1 border-t border-border pt-1' : ''}`}>
          <dt className={fuerte ? 'font-semibold text-foreground' : 'text-muted-foreground'}>
            {etiqueta}{nota && <span className="ml-1 text-xs">{nota}</span>}
          </dt>
          <dd className={`whitespace-nowrap text-right text-foreground ${fuerte ? 'text-base font-bold' : ''}`}>{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Anuncia la consulta de inmediato; el esqueleto aparece solo si tarda más de 300 ms. */
export function CargandoReporte({ label }: { label: string }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setVisible(true), 300)
    return () => window.clearTimeout(id)
  }, [])
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">{label}</p>
      {visible && (
        <div aria-hidden="true" className="space-y-3">
          <Skeleton className="h-10 w-2/3" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((n) => <Skeleton key={n} className="h-20" />)}
          </div>
          {[0, 1, 2].map((n) => <Skeleton key={n} className="h-16 w-full" />)}
        </div>
      )}
    </div>
  )
}
