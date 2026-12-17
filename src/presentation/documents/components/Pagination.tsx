import type { ReactNode } from 'react'
import { SelectInput } from '../../ui/SelectInput'
import { Button } from '@/presentation/shadcn/ui/button'

const PAGE_SIZES = [10, 20, 50]

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  const numbers = pageNumbers(page, totalPages)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3.5">
      <p className="text-sm text-slate tabular-nums">
        Mostrando{' '}
        <span className="font-medium text-navy">
          {from}–{to}
        </span>{' '}
        de <span className="font-medium text-navy">{total}</span>
      </p>

      <div className="flex min-w-0 flex-wrap items-center gap-1">
        <PageBtn disabled={page <= 1} onClick={() => onPageChange(page - 1)} ariaLabel="Página anterior">
          ‹
        </PageBtn>
        {numbers.map((n, index) =>
          n === '…' ? (
            <span key={`e-${index}`} className="px-1 text-xs text-slate">
              …
            </span>
          ) : (
            <PageBtn key={n} active={n === page} onClick={() => onPageChange(n)}>
              {n}
            </PageBtn>
          ),
        )}
        <PageBtn disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} ariaLabel="Página siguiente">
          ›
        </PageBtn>
      </div>

      <label className="flex items-center gap-1.5 text-sm text-slate">
        Por página
        <SelectInput
          value={pageSize}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
          className="h-8 rounded-lg border border-line-strong bg-white px-2 text-sm text-ink focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/15"
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </SelectInput>
      </label>
    </div>
  )
}

function PageBtn({
  active = false,
  disabled = false,
  onClick,
  children,
  ariaLabel,
}: {
  active?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
  ariaLabel?: string
}) {
  return (
    <Button unstyled
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-current={active ? 'page' : undefined}
      className={`flex h-8 min-w-8 items-center justify-center rounded-lg border px-1.5 text-sm font-medium tabular-nums transition-colors ${
        active
          ? 'border-navy bg-navy text-white'
          : disabled
            ? 'cursor-not-allowed border-line text-slate-soft'
            : 'border-line-strong text-navy hover:border-navy/40 hover:bg-surface-soft'
      }`}
    >
      {children}
    </Button>
  )
}

function pageNumbers(current: number, totalPages: number): (number | '…')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const pages: (number | '…')[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(totalPages - 1, current + 1)

  if (start > 2) pages.push('…')
  for (let page = start; page <= end; page++) pages.push(page)
  if (end < totalPages - 1) pages.push('…')
  pages.push(totalPages)

  return pages
}
