import { useCallback } from 'react'
import { buscarClientesResumen, type FiltrosResumenVentas } from '../../infrastructure/http/reportes'
import { Field } from '../ui/Field'
import { Select2, type OpcionSelect2 } from '../ui/Select2'

export function ClienteSelect2({ id, ambiente, valor, alCambiar }: {
  id: string
  ambiente: FiltrosResumenVentas['ambiente']
  valor: OpcionSelect2 | null
  alCambiar: (opcion: OpcionSelect2 | null) => void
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
      <Select2 id={id} etiqueta="Cliente" placeholder="Todos los clientes" valor={valor} alCambiar={alCambiar} buscar={buscar} />
    </Field>
  )
}
