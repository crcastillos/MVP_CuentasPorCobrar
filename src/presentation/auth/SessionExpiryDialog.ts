import Swal from 'sweetalert2'
import { formatCountdown, remainingMs } from '../../application/session/session'

export function showSessionExpiryWarning({
  deadline,
  onContinue,
  onLogout,
}: {
  deadline: number
  onContinue: () => void
  onLogout: () => void
}) {
  let popup: HTMLElement | null = null
  let interval: number | undefined

  const clearCountdown = () => window.clearInterval(interval)
  void Swal.fire({
    title: 'Tu sesión está por expirar',
    html:
      '<p class="swal-session-text">Por tu seguridad, cerraremos tu sesión en ' +
      `<strong data-session-countdown>${formatCountdown(remainingMs(deadline))}</strong>.</p>` +
      '<p class="swal-session-hint">Selecciona <strong>Continuar sesión</strong> para seguir trabajando ' +
      'o <strong>Cerrar sesión</strong> para salir.</p>',
    icon: 'info',
    confirmButtonText: 'Continuar sesión',
    denyButtonText: 'Cerrar sesión',
    showDenyButton: true,
    allowOutsideClick: false,
    allowEscapeKey: false,
    returnFocus: false,
    customClass: {
      popup: 'session-swal-popup',
      title: 'session-swal-title',
      confirmButton: 'session-swal-confirm',
      denyButton: 'session-swal-deny',
    },
    willOpen: (element) => {
      popup = element
    },
    didOpen: (element) => {
      const countdown = element.querySelector('[data-session-countdown]')
      if (!countdown) return
      interval = window.setInterval(() => {
        countdown.textContent = formatCountdown(remainingMs(deadline))
      }, 1000)
    },
    willClose: clearCountdown,
    didDestroy: clearCountdown,
  }).then((result) => {
    if (result.isConfirmed) onContinue()
    if (result.isDenied) onLogout()
  })

  return {
    handles(event: Event) {
      const target = event.target
      if (!(target instanceof Element) || !popup?.contains(target)) return false
      if (event instanceof KeyboardEvent) {
        return ['Enter', ' ', 'Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)
      }
      return (event.type === 'pointerdown' || event.type === 'touchstart') && target.closest('button') !== null
    },
    close: () => {
      clearCountdown()
      if (popup && Swal.getPopup() === popup) Swal.close()
    },
  }
}
