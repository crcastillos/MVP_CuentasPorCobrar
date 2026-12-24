import { useId } from 'react'
import { Field } from '../ui/Field'
import { Input } from '@/presentation/shadcn/ui/input'
import { controlClassName } from '../ui/controls'
import { mostrarUnidadesDistribucion, unidadesDistribucion, type DestinoDistribucion } from './distribucion'

/** Captura explícita de cantidades; quien usa el componente decide cuándo y cómo guardar. */
export function DistribucionCantidades({ capacidad, unidad, destinos, valores, cambiar, deshabilitado = false, modo }: {
  capacidad: string
  unidad: string
  destinos: DestinoDistribucion[]
  valores: Record<string, string>
  cambiar: (id: string, cantidad: string) => void
  deshabilitado?: boolean
  modo: 'asignacion' | 'recepcion'
}) {
  const id = useId()
  const capacidadExacta = unidadesDistribucion(capacidad)
  const cantidades = destinos.map(d => ({ destino: d, texto: valores[d.id] ?? '', limite: unidadesDistribucion(d.limite) }))
  const invalidas = cantidades.some(x => x.texto.trim() && unidadesDistribucion(x.texto.trim()) === null)
  const total = cantidades.reduce((suma, x) => suma + (unidadesDistribucion(x.texto.trim()) ?? 0n), 0n)
  const excedida = capacidadExacta !== null && total > capacidadExacta
  const errorTotal = `${id}-total-error`

  return <fieldset disabled={deshabilitado} className="min-w-0 space-y-3" aria-describedby={excedida ? errorTotal : undefined}>
    <legend className="font-semibold text-navy">{modo === 'asignacion' ? 'Distribución de la compra' : 'Destino de esta recepción'}</legend>
    <p className="text-sm text-slate">{modo === 'asignacion'
      ? 'Indica la cantidad para cada presupuesto y para inventario general. Distribuir no reserva existencias.'
      : 'Indica qué cantidades recibidas corresponden a cada destino. No se asignan automáticamente.'}</p>
    <p className="text-sm tabular-nums"><strong>{modo === 'asignacion' ? 'Cantidad de la línea' : 'Cantidad de esta recepción'}:</strong> {capacidad} {unidad}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {cantidades.map(({ destino, texto, limite }, indice) => {
        const cantidad = texto.trim() ? unidadesDistribucion(texto.trim()) : null
        const incorrecta = Boolean(texto.trim()) && cantidad === null
        const supera = cantidad !== null && limite !== null && cantidad > limite
        const mensaje = incorrecta ? 'Usa una cantidad con hasta cuatro decimales.' : supera ? 'La cantidad supera lo disponible para este destino.' : undefined
        const campoId = `${id}-destino-${indice}`
        return <Field key={destino.id} label={destino.nombre} htmlFor={campoId} error={mensaje} errorId={`${campoId}-error`}>
          <Input id={campoId} className={controlClassName} type="text" inputMode="decimal" value={texto}
            aria-invalid={Boolean(mensaje)} aria-describedby={mensaje ? `${campoId}-error` : undefined}
            onChange={e => cambiar(destino.id, e.target.value)} />
          <p className="text-xs text-slate">Disponible para este destino: {destino.limite} {unidad}</p>
        </Field>
      })}
    </div>
    {invalidas ? <p className="text-sm text-slate">Completa las cantidades válidas para revisar el total.</p>
      : capacidadExacta !== null && <p className="text-sm tabular-nums"><strong>Distribuido:</strong> {mostrarUnidadesDistribucion(total)} {unidad}
        {!excedida && <> · <strong>Por distribuir:</strong> {mostrarUnidadesDistribucion(capacidadExacta - total)} {unidad}</>}</p>}
    {excedida && <p id={errorTotal} role="alert" className="text-sm text-danger">La distribución supera la cantidad disponible. Revisa los destinos.</p>}
  </fieldset>
}
