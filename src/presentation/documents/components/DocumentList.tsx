import type { ReactNode } from 'react'
import { DteCard, type DteCardData } from './DteCard'
import { Pagination } from './Pagination'
import { AlertIcon } from '../../ui/Icons'
import { Table, TableHeader, TableBody, TableRow, TableHead } from '@/presentation/shadcn/ui/table'
import { Button } from '@/presentation/shadcn/ui/button'
import { Skeleton } from '@/presentation/shadcn/ui/skeleton'

export function DocumentList({
  items,
  total,
  loading,
  error,
  selectedId,
  savingId,
  deletingId,
  page,
  pageSize,
  hasFilters = false,
  registered = false,
  compacta = false,
  emptyState,
  onSelect,
  onSaldo,
  onSave,
  accionCliente,
  onDelete,
  onPageChange,
  onPageSizeChange,
  onRetry,
}: {
  items: DteCardData[]
  total: number
  loading: boolean
  error: string | null
  selectedId: string | number | null
  savingId?: string | number | null
  deletingId: string | number | null
  page: number
  pageSize: number
  hasFilters?: boolean
  registered?: boolean
  compacta?: boolean
  emptyState?: ReactNode
  onSelect: (item: DteCardData) => void
  onSaldo?: (item: DteCardData, trigger: HTMLButtonElement) => void
  onSave?: (item: DteCardData) => void
  accionCliente?: (item: DteCardData) => (() => void) | undefined
  onDelete: (item: DteCardData) => void
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  onRetry: () => void
}) {
  if (error) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger-soft text-danger">
          <AlertIcon className="h-5 w-5" />
        </span>
        <p className="text-[12.5px] text-danger">{error}</p>
        <Button type="button" size="sm" onClick={onRetry}>
          Reintentar
        </Button>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="space-y-1.5 p-4" aria-busy="true">
        <p className="sr-only" role="status">Cargando documentos…</p>
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-[78px] rounded-xl border border-line bg-mist" />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      emptyState ?? (
        <div className="px-4 py-10 text-center">
          <p className="text-[12px] text-slate">
            {hasFilters ? 'No se encontraron documentos con esos filtros.' : 'No hay documentos.'}
          </p>
        </div>
      )
    )
  }

  const documentos = (enTabla = false) => items.map(item => <DteCard
    key={item.id}
    item={item}
    registered={registered}
    enTabla={enTabla}
    compacta={compacta}
    selected={selectedId === item.id}
    saving={savingId === item.id}
    deleting={deletingId === item.id}
    onSave={onSave ? () => onSave(item) : undefined}
    onGuardarCliente={accionCliente?.(item)}
    onSelect={() => onSelect(item)}
    onSaldo={onSaldo ? trigger => onSaldo(item, trigger) : undefined}
    onDelete={() => onDelete(item)}
  />)
  const contenido = (
    <>
      {registered && <>
        <div className="hidden px-4 py-3 @[64rem]:block">
          <Table aria-label="DTE registrados" className="w-full table-fixed text-left text-sm [overflow-wrap:anywhere]">
            <TableHeader className="bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground"><TableRow>
              <TableHead scope="col" className="px-3 py-3">Cliente y documento</TableHead>
              <TableHead scope="col" className="w-[17%] px-3 py-3">Condición</TableHead>
              <TableHead scope="col" className="w-[11%] px-3 py-3 text-center">Total DTE</TableHead>
              <TableHead scope="col" className="w-[13%] px-3 py-3 text-center">Saldo</TableHead>
              <TableHead scope="col" className="w-[13%] px-3 py-3 text-center">Estado</TableHead>
              <TableHead scope="col" className="w-[17.5rem] px-3 py-3 text-center">Acciones</TableHead>
            </TableRow></TableHeader>
            <TableBody className="divide-y divide-border">{documentos(true)}</TableBody>
          </Table>
        </div>
      </>}
      <div className={registered ? 'p-4 @[64rem]:hidden' : 'max-h-none overflow-visible p-4 lg:max-h-[520px] lg:overflow-y-auto'}>
        <ul aria-label={registered ? 'DTE registrados' : undefined}
          className={registered ? 'grid grid-cols-1 gap-3' : 'space-y-1.5'}>{documentos()}</ul>
      </div>

      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />
    </>
  )
  return registered ? <div className="@container min-w-0">{contenido}</div> : contenido
}
