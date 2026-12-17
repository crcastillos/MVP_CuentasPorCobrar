import type { ComponentType, ReactNode } from 'react'
import { Badge } from '@/presentation/shadcn/ui/badge'
import { claseTono, type TonoEstado } from './estados'
import './estados.css'

/** Insignia de estado: el icono y el texto acompañan siempre al color (WCAG 1.4.1). */
export function InsigniaEstado({ tono, icono: Icono, children }: {
  tono: TonoEstado; icono: ComponentType<{ 'aria-hidden'?: boolean | 'true' }>; children: ReactNode
}) {
  return <Badge variant="outline" className={`insignia-estado ${claseTono[tono]}`}>
    <Icono aria-hidden="true" />{children}
  </Badge>
}
