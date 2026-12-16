import { abrirAvisoSesion } from '../ui/notificar'

export function showSessionExpiryWarning({
  deadline,
  onContinue,
  onLogout,
}: {
  deadline: number
  onContinue: () => void
  onLogout: () => void
}) {
  const close = abrirAvisoSesion({ deadline, continuar: onContinue, salir: onLogout })

  return {
    /** Las pulsaciones dentro del aviso no cuentan como actividad: las resuelven sus botones. */
    handles(event: Event) {
      const target = event.target
      if (!(target instanceof Element) || !target.closest('[data-aviso-sesion]')) return false
      if (event instanceof KeyboardEvent) {
        return ['Enter', ' ', 'Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
      }
      return (event.type === 'pointerdown' || event.type === 'touchstart') && target.closest('button') !== null
    },
    close,
  }
}
