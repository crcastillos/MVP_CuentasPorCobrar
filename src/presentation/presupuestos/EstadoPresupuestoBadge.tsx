import type { EstadoPresupuesto } from '../../infrastructure/http/presupuestos'
import { Badge } from '../ui/Card'
import { AlertIcon, CheckIcon } from '../ui/Icons'
import { estadosPresupuesto, tonoEstadoPresupuesto } from './estadosPresupuesto'

export function EstadoPresupuestoBadge({ estado }: { estado: EstadoPresupuesto }) {
  return (
    <Badge tone={tonoEstadoPresupuesto[estado]}>
      {estado === 'aprobado' ? <CheckIcon className="h-3.5 w-3.5" /> : null}
      {estadosPresupuesto[estado]}
    </Badge>
  )
}

export function BadgeVencido() {
  return <Badge tone="warn"><AlertIcon className="size-3.5 shrink-0" />Vencido</Badge>
}
