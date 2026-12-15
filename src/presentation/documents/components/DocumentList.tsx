import type { ReactNode } from 'react'
import { DteCard, type DteCardData } from './DteCard'
import { Pagination } from './Pagination'
import { AlertIcon } from '../../ui/Icons'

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
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-line px-3 py-1.5 text-[12px] text-navy hover:bg-navy/5"
        >
          Reintentar
        </button>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="space-y-1.5 p-4">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-[78px] animate-pulse rounded-xl border border-line bg-mist" />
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
        <p className="px-4 pt-3 text-sm text-slate" role="status">{total} {total === 1 ? 'resultado' : 'resultados'}</p>
        <div className="hidden px-4 py-3 @[52rem]:block">
          <table aria-label="DTE registrados" className="w-full table-fixed text-left text-sm [overflow-wrap:anywhere]">
            <thead className="bg-surface-soft text-xs text-slate"><tr>
              <th scope="col" className="w-[17%] p-3">Identificador</th>
              <th scope="col" className="p-3">Cliente</th>
              <th scope="col" className="w-[28%] p-3">Documento e importes</th>
              <th scope="col" className="w-[15%] p-3">Estado</th>
              <th scope="col" className="w-[20%] p-3">Acciones</th>
            </tr></thead>
            <tbody className="divide-y divide-line">{documentos(true)}</tbody>
          </table>
        </div>
      </>}
      <div className={registered ? 'p-4 @[52rem]:hidden' : 'max-h-none overflow-visible p-4 lg:max-h-[520px] lg:overflow-y-auto'}>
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
