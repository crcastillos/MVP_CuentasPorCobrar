import { CircleCheck, Clock, TriangleAlert } from 'lucide-react'
import { InsigniaEstado } from '../../ui/InsigniaEstado'
import type { TonoEstado } from '../../ui/estados'

const iconos = { neutro: Clock, proceso: Clock, atencion: TriangleAlert, correcto: CircleCheck, error: TriangleAlert, vencido: TriangleAlert }

export function InsigniaCobro({ tono, texto }: { tono: TonoEstado; texto: string }) {
  return <InsigniaEstado tono={tono} icono={iconos[tono]}>{texto}</InsigniaEstado>
}
