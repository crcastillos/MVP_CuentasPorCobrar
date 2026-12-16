/**
 * Lista desplegable (shadcn Select) con la misma forma de uso que un `<select>`:
 * `value`, `onChange(e.target.value)` e hijos `<option>`.
 */
import { Children, isValidElement, type ReactElement, type ReactNode, type SelectHTMLAttributes } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/presentation/shadcn/ui/select'
import { controlClassName } from './controls'

/** Radix no admite valores vacíos; este representa la opción `value=""`. */
const VACIO = '__vacio__'

interface Opcion { valor: string; texto: ReactNode; disabled?: boolean }
type PropsOpcion = { value?: string | number; disabled?: boolean; children?: ReactNode }

function leerOpciones(hijos: ReactNode): Opcion[] {
  return Children.toArray(hijos).flatMap(hijo => {
    if (!isValidElement(hijo)) return []
    const { props, type } = hijo as ReactElement<PropsOpcion>
    if (type !== 'option') return leerOpciones(props.children)
    const texto = Children.toArray(props.children)
    const unido = texto.every(t => typeof t === 'string' || typeof t === 'number') ? texto.join('') : props.children
    return [{ valor: String(props.value ?? unido), texto: unido, disabled: props.disabled }]
  })
}

export function SelectInput({ value, onChange, children, className = '', required, disabled, name, ...props }:
  Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value' | 'multiple'> & {
    value: string | number
    onChange: (evento: { target: { value: string } }) => void
  }) {
  const opciones = leerOpciones(children)
  const actual = String(value)
  const vacia = opciones.find(o => o.valor === '')
  // Obligatorio y sin elegir: valor vacío real, para que el formulario lo rechace.
  const interno = actual === '' ? (required || !vacia ? '' : VACIO) : actual
  return (
    <Select value={interno} required={required} disabled={disabled} name={name}
      onValueChange={nuevo => { if (nuevo !== '') onChange({ target: { value: nuevo === VACIO ? '' : nuevo } }) }}>
      <SelectTrigger {...(props as object)} data-value={actual}
        className={`${controlClassName} focus-visible:ring-2 disabled:cursor-not-allowed ${className}`}>
        <SelectValue placeholder={vacia?.texto} />
      </SelectTrigger>
      <SelectContent>
        {opciones.map(o => (
          <SelectItem key={o.valor} value={o.valor === '' ? VACIO : o.valor} data-valor={o.valor} disabled={o.disabled}>{o.texto}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
