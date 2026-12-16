/**
 * Fecha con calendario shadcn y escritura en dd/mm/aaaa. Entrega y recibe `aaaa-mm-dd`,
 * igual que `<input type="date">`. Las fechas se construyen en hora local, sin pasar por UTC.
 */
import { useEffect, useRef, useState, type ComponentProps, type Ref } from 'react'
import { CalendarDays, X } from 'lucide-react'
import { Button } from '@/presentation/shadcn/ui/button'
import { Calendar } from '@/presentation/shadcn/ui/calendar'
import { Input } from '@/presentation/shadcn/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/presentation/shadcn/ui/popover'
import { cn } from '@/presentation/shadcn/utils'
import { controlClassName } from './controls'
import { aFecha, aIso, aTexto, leerTexto } from './fechas'

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'type' | 'min' | 'max' | 'ref'> & {
  value: string
  onChange: (evento: { target: { value: string } }) => void
  min?: string
  max?: string
  ref?: Ref<HTMLInputElement>
}

export function DateInput({ value, onChange, min, max, required, disabled, className = '', ref, ...props }: Props) {
  const campo = useRef<HTMLInputElement>(null)
  const [abierto, setAbierto] = useState(false)
  const [tocado, setTocado] = useState(false)
  const [estado, setEstado] = useState({ valor: value, texto: aTexto(value) })
  // Un cambio externo (limpiar, restablecer) reemplaza lo escrito.
  if (estado.valor !== value) setEstado({ valor: value, texto: aTexto(value) })

  const incompleta = estado.texto !== '' && !value
  const problema = incompleta ? 'Escribe una fecha válida como dd/mm/aaaa.'
    : value && min && value < min ? `La fecha no puede ser anterior al ${aTexto(min)}.`
      : value && max && value > max ? `La fecha no puede ser posterior al ${aTexto(max)}.` : ''
  useEffect(() => { campo.current?.setCustomValidity(problema) }, [problema])
  const mostrarProblema = Boolean(problema) && (tocado || !incompleta)

  function fijar(valor: string, texto = aTexto(valor)) {
    setEstado({ valor, texto })
    if (valor !== value) onChange({ target: { value: valor } })
  }

  function unir(nodo: HTMLInputElement | null) {
    campo.current = nodo
    if (typeof ref === 'function') ref(nodo)
    else if (ref) ref.current = nodo
  }

  const elegida = aFecha(value)
  const desde = aFecha(min ?? '')
  const hasta = aFecha(max ?? '')
  const anio = new Date().getFullYear()
  const limpiable = !required && !disabled && estado.texto !== ''

  return (
    <div className="min-w-0">
      <div className="relative">
        <Input {...props} ref={unir} type="text" inputMode="numeric" autoComplete="off" placeholder="dd/mm/aaaa" maxLength={10}
          value={estado.texto} required={required} disabled={disabled}
          aria-invalid={mostrarProblema || props['aria-invalid'] || undefined}
          className={cn(controlClassName, 'h-auto tabular-nums', className, limpiable ? 'pr-24' : 'pr-12')}
          onBlur={() => setTocado(true)}
          onChange={evento => {
            const { texto, valor } = leerTexto(evento.target.value, estado.texto)
            fijar(valor, texto)
          }} />
        <div className="absolute inset-y-0 right-0 flex items-center">
          {limpiable && (
            <Button variant="ghost" size="icon" className="size-11 sm:size-9" aria-label="Limpiar fecha"
              onClick={() => { fijar(''); campo.current?.focus() }}>
              <X aria-hidden="true" />
            </Button>
          )}
          <Popover open={abierto && !disabled} onOpenChange={setAbierto}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="size-11 sm:size-9" disabled={disabled} aria-label="Abrir calendario">
                <CalendarDays aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" collisionPadding={8}
              className="max-h-(--radix-popover-content-available-height) w-auto max-w-[calc(100vw-1rem)] overflow-auto p-0">
              <Calendar mode="single" autoFocus captionLayout="dropdown"
                startMonth={desde ?? new Date(anio - 15, 0)} endMonth={hasta ?? new Date(anio + 10, 11)}
                defaultMonth={elegida ?? desde}
                selected={elegida}
                disabled={[...(desde ? [{ before: desde }] : []), ...(hasta ? [{ after: hasta }] : [])]}
                onSelect={fecha => { if (fecha) { fijar(aIso(fecha)); setAbierto(false) } }} />
            </PopoverContent>
          </Popover>
        </div>
      </div>
      {mostrarProblema && <p role="alert" className="mt-1 text-xs text-destructive">{problema}</p>}
    </div>
  )
}
