import { useCallback } from 'react'
import { buscarClientesResumen, type FiltrosResumenVentas } from '../../infrastructure/http/reportes'
import { Field } from '../ui/Field'
import { Combobox, type OpcionCombobox } from '../ui/Combobox'

export function ClienteCombobox({ id, ambiente, valor, alCambiar }: {
  id: string
  ambiente: FiltrosResumenVentas['ambiente']
  valor: OpcionCombobox | null
  alCambiar: (opcion: OpcionCombobox | null) => void
}) {
  const buscar = useCallback(async (nombre: string, pagina: number, signal: AbortSignal) => {
    const datos = await buscarClientesResumen(ambiente, nombre, pagina, signal)
    return {
      results: datos.clientes.map((cliente) => ({
        id: String(cliente.id),
        text: cliente.nit ? `${cliente.nombre} · ${cliente.nit}` : cliente.nombre,
      })),
      pagination: { more: datos.hayMas },
    }
  }, [ambiente])

  return (
    <Field label="Cliente" htmlFor={id}>
      <Combobox id={id} etiqueta="Cliente" placeholder="Todos los clientes" valor={valor} alCambiar={alCambiar} buscar={buscar} />
    </Field>
  )
}
