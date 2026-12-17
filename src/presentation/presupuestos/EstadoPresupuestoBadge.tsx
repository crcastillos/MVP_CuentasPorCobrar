import { Check, CircleDashed, Clock, MessageSquareWarning, PencilLine, X } from 'lucide-react'
import type { EstadoPresupuesto } from '../../infrastructure/http/presupuestos'
import { InsigniaEstado } from '../ui/InsigniaEstado'
import { estadosPresupuesto, tonoEstado } from './estadosPresupuesto'

const iconos = { borrador: PencilLine, enRevision: CircleDashed, observado: MessageSquareWarning, aprobado: Check, rechazado: X }

export function EstadoPresupuestoBadge({ estado }: { estado: EstadoPresupuesto }) {
  return <InsigniaEstado tono={tonoEstado[estado]} icono={iconos[estado]}>{estadosPresupuesto[estado]}</InsigniaEstado>
}

export function BadgeVencido({ texto = 'Vencido' }: { texto?: string }) {
  return <InsigniaEstado tono="vencido" icono={Clock}>{texto}</InsigniaEstado>
}
