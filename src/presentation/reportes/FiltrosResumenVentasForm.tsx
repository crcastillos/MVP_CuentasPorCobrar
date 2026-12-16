import { useState, type FormEvent } from 'react'
import { getMonthRange } from '../../application/documents/dateRange'
import type { FiltrosResumenVentas } from '../../infrastructure/http/reportes'
import { controlFinanciero } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import type { OpcionCombobox } from '../ui/Combobox'
import { CamposPeriodoReporte } from './FiltrosPeriodoReporte'
import { ClienteCombobox } from './ClienteCombobox'
import { Input } from '@/presentation/shadcn/ui/input'

export function FiltrosResumenVentasForm({ filtros, aplicar }: {
  filtros: FiltrosResumenVentas
  aplicar: (filtros: FiltrosResumenVentas) => void
}) {
  const [borrador, setBorrador] = useState(filtros)
  const [cliente, setCliente] = useState<OpcionCombobox | null>(null)

  function buscar(evento: FormEvent) {
    evento.preventDefault()
    aplicar({
      desde: borrador.desde,
      hasta: borrador.hasta,
      ambiente: borrador.ambiente,
      clienteId: cliente ? Number(cliente.id) : null,
      nitCliente: borrador.nitCliente?.trim(),
      numeroControl: borrador.numeroControl?.trim(),
    })
  }

  function restablecer() {
    const iniciales: FiltrosResumenVentas = { ...getMonthRange(), ambiente: '01' }
    setBorrador(iniciales)
    setCliente(null)
    aplicar(iniciales)
  }

  return (
    <form onSubmit={buscar} className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <CamposPeriodoReporte prefijo="general" periodo={borrador} actualizar={(cambios) => {
          if (cambios.ambiente && cambios.ambiente !== borrador.ambiente) setCliente(null)
          setBorrador((anterior) => ({ ...anterior, ...cambios }))
        }} />
        <ClienteCombobox id="general-cliente" ambiente={borrador.ambiente} valor={cliente} alCambiar={setCliente} />
        <Field label="NIT del cliente" htmlFor="general-nit">
          <Input id="general-nit" className={controlFinanciero} maxLength={25} pattern="[0-9\- ]*"
            value={borrador.nitCliente ?? ''} onChange={(e) => setBorrador({ ...borrador, nitCliente: e.target.value })} />
        </Field>
        <Field label="Número de control" htmlFor="general-numero">
          <Input id="general-numero" className={controlFinanciero} maxLength={150} value={borrador.numeroControl ?? ''}
            onChange={(e) => setBorrador({ ...borrador, numeroControl: e.target.value })} />
        </Field>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={restablecer}>Restablecer</Button>
        <Button type="submit">Consultar período</Button>
      </div>
    </form>
  )
}
