import { Check, CircleDashed, Clock, MessageSquareWarning, PencilLine, X } from 'lucide-react'
import type { EstadoPresupuesto } from '../../infrastructure/http/presupuestos'
import { Badge } from '@/presentation/shadcn/ui/badge'
import { claseEstado, estadosPresupuesto } from './estadosPresupuesto'

const iconos = { borrador: PencilLine, enRevision: CircleDashed, observado: MessageSquareWarning, aprobado: Check, rechazado: X }

export function EstadoPresupuestoBadge({ estado }: { estado: EstadoPresupuesto }) {
  const Icono = iconos[estado]
  return <Badge variant="outline" className={`insignia-estado ${claseEstado[estado]}`}>
    <Icono aria-hidden="true" />{estadosPresupuesto[estado]}
  </Badge>
}

export function BadgeVencido({ texto = 'Vencido' }: { texto?: string }) {
  return <Badge variant="outline" className="insignia-estado estado-vencido"><Clock aria-hidden="true" />{texto}</Badge>
}
