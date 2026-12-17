import type { ReactNode } from 'react'
import { Tabs as Raiz, TabsList, TabsTrigger } from '@/presentation/shadcn/ui/tabs'

/** Lista de pestañas (shadcn). El panel lo pinta quien la usa, con `panelId` y `panelId-<pestaña>`. */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  panelId,
  ariaLabel,
  className = '',
}: {
  items: Array<{ id: T; label: ReactNode; disabled?: boolean }>
  value: T
  onChange: (id: T) => void
  panelId: string
  ariaLabel?: string
  className?: string
}) {
  return (
    // Activación manual: las flechas recorren y Enter abre, sin cargar paneles al pasar.
    <Raiz value={value} onValueChange={id => onChange(id as T)} activationMode="manual" className={className}>
      <TabsList aria-label={ariaLabel}>
        {items.map(item => (
          <TabsTrigger key={item.id} value={item.id} disabled={item.disabled}
            id={`${panelId}-${item.id}`} aria-controls={panelId}>
            {item.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Raiz>
  )
}
