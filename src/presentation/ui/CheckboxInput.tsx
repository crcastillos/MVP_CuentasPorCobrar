/** Casilla (shadcn Checkbox) con la misma forma de uso que `<input type="checkbox">`. */
import type { ComponentProps } from 'react'
import { Checkbox } from '@/presentation/shadcn/ui/checkbox'

export function CheckboxInput({ onChange, ...props }:
  Omit<ComponentProps<typeof Checkbox>, 'onChange' | 'onCheckedChange' | 'checked'> & {
    checked: boolean
    onChange: (evento: { target: { checked: boolean } }) => void
  }) {
  return <Checkbox {...props} onCheckedChange={marcado => onChange({ target: { checked: marcado === true } })} />
}
