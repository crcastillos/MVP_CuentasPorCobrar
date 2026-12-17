import { Toggle } from '@/presentation/shadcn/ui/toggle'

export interface OpcionEstado {
  valor: string
  texto: string
  /** Cuántos registros tendría el listado con este filtro y los demás ya aplicados. */
  cantidad?: number
}

/** Filtro por estado en botones, con la cantidad de cada uno cuando se conoce. */
export function FiltroEstados({ etiqueta, opciones, valor, alCambiar }: {
  etiqueta: string
  opciones: OpcionEstado[]
  valor: string
  alCambiar: (valor: string) => void
}) {
  return <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-2">
    {opciones.map(opcion => <Toggle key={opcion.valor} pressed={valor === opcion.valor}
      onPressedChange={() => alCambiar(opcion.valor)}
      className="min-h-11 gap-1.5 rounded-full border border-line bg-white px-4 text-[13px] font-semibold text-ink data-[state=on]:border-navy data-[state=on]:bg-navy data-[state=on]:text-white sm:min-h-9">
      {opcion.texto}
      {opcion.cantidad === undefined ? null : <span className="font-normal tabular-nums">{opcion.cantidad}</span>}
    </Toggle>)}
  </div>
}
