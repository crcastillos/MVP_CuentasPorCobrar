/** Sección plegable (shadcn Collapsible). El contenido sigue montado al cerrarse, como en `<details>`. */
import { useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/presentation/shadcn/ui/collapsible'
import { cn } from '@/presentation/shadcn/utils'

export function Plegable({ titulo, abrir = false, className, tituloClassName, children }: {
  titulo: ReactNode
  /** Fuerza la sección abierta (por ejemplo, si contiene errores). */
  abrir?: boolean
  className?: string
  tituloClassName?: string
  children: ReactNode
}) {
  const [abierto, setAbierto] = useState(false)
  return (
    <Collapsible open={abierto || abrir} onOpenChange={setAbierto} className={className}>
      <CollapsibleTrigger className={cn('group flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md text-left font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:min-h-8', tituloClassName)}>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-90 motion-reduce:transition-none" />
        {titulo}
      </CollapsibleTrigger>
      <CollapsibleContent forceMount className="data-[state=closed]:hidden">{children}</CollapsibleContent>
    </Collapsible>
  )
}
