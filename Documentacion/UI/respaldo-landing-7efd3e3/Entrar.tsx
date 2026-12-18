import type { ComponentProps, ReactNode } from 'react'

/** Con sesión lleva al menú; sin ella despliega el acceso sobre la portada. */
export function Entrar({ conSesion, onAbrir, children, ...props }: Omit<ComponentProps<'button'>, 'onClick' | 'children'> & {
  conSesion: boolean
  onAbrir: (boton: HTMLElement) => void
  children: ReactNode
}) {
  if (conSesion) return <a {...props as ComponentProps<'a'>} href="/">{children}</a>
  return (
    <button {...props} type="button" aria-haspopup="dialog" onClick={evento => onAbrir(evento.currentTarget)}>
      {children}
    </button>
  )
}
