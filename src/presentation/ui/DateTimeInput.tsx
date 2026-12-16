/** Fecha y hora: calendario shadcn más hora. Entrega `aaaa-mm-ddThh:mm:ss`, como `datetime-local`. */
import { useState } from 'react'
import { Input } from '@/presentation/shadcn/ui/input'
import { cn } from '@/presentation/shadcn/utils'
import { controlClassName } from './controls'
import { DateInput } from './DateInput'

const separar = (valor: string) => {
  const [dia = '', hora = ''] = valor.split('T')
  return { dia, hora }
}

export function DateTimeInput({ id, value, onChange, required, className = '' }: {
  id: string
  value: string
  onChange: (evento: { target: { value: string } }) => void
  required?: boolean
  className?: string
}) {
  const [partes, setPartes] = useState(() => separar(value))
  const [visto, setVisto] = useState(value)
  if (visto !== value) {
    setVisto(value)
    if (value) setPartes(separar(value))
  }

  function cambiar(dia: string, hora: string) {
    setPartes({ dia, hora })
    const completo = dia && hora ? `${dia}T${hora}` : ''
    setVisto(completo)
    onChange({ target: { value: completo } })
  }

  return (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_9rem]">
      <DateInput id={id} required={required} className={className} value={partes.dia}
        onChange={e => cambiar(e.target.value, partes.hora)} />
      <Input type="time" step="1" required={required} aria-label="Hora" value={partes.hora}
        className={cn(controlClassName, 'h-auto tabular-nums', className)}
        onChange={e => cambiar(partes.dia, e.target.value)} />
    </div>
  )
}
