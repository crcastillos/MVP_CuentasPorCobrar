import type { ReactNode } from 'react'

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className = '',
}: {
  items: Array<{ id: T; label: ReactNode; disabled?: boolean }>
  value: T
  onChange: (id: T) => void
  ariaLabel?: string
  className?: string
}) {
  return (
    <nav aria-label={ariaLabel} className={className}>
      <div className="flex gap-1 overflow-x-auto border-b border-line">
        {items.map(item => (
          <button key={item.id} type="button" onClick={() => onChange(item.id)} disabled={item.disabled}
            aria-pressed={value === item.id}
            className={`relative whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              value === item.id
                ? 'border-navy text-navy'
                : 'border-transparent text-slate hover:border-line-strong hover:text-navy'
            }`}>
            {item.label}
          </button>
        ))}
      </div>
    </nav>
  )
}
