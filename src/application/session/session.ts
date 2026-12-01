// Lógica pura de la sesión: tiempos, cuenta regresiva y umbrales.
// Se mantiene sin dependencias de React para poder probarla en scripts de Node.

const env = (import.meta as unknown as { env?: Record<string, string> }).env

const DEFAULT_IDLE_TIMEOUT_MS = 30 * 60 * 1000
const DEFAULT_WARNING_BEFORE_MS = 3 * 60 * 1000
const DEFAULT_ACCESS_REFRESH_LEAD_MS = 3 * 60 * 1000

function envMs(name: string, fallback: number): number {
  const raw = env?.[name]
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? value : fallback
}

/** Tiempo máximo de inactividad antes de cerrar la sesión. */
export const IDLE_TIMEOUT_MS = envMs('VITE_IDLE_TIMEOUT_MS', DEFAULT_IDLE_TIMEOUT_MS)

/** Antelación con la que se muestra el aviso antes del cierre. */
export const WARNING_BEFORE_MS = envMs('VITE_WARNING_BEFORE_MS', DEFAULT_WARNING_BEFORE_MS)

/** Antelación con la que se renueva en silencio el access token. */
export const ACCESS_REFRESH_LEAD_MS = envMs('VITE_ACCESS_REFRESH_LEAD_MS', DEFAULT_ACCESS_REFRESH_LEAD_MS)

const pad = (value: number) => String(value).padStart(2, '0')

/** Formatea un tiempo en milisegundos como mm:ss. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${pad(minutes)}:${pad(seconds)}`
}

/** Milisegundos restantes hasta un deadline (nunca negativo). */
export function remainingMs(deadlineMs: number): number {
  return Math.max(0, deadlineMs - Date.now())
}

/** True cuando corresponde mostrar el aviso de inactividad. */
export function shouldShowWarning(idleDeadlineMs: number): boolean {
  return idleDeadlineMs - Date.now() <= WARNING_BEFORE_MS
}

/** True cuando el plazo de inactividad se agotó. */
export function hasExpired(idleDeadlineMs: number): boolean {
  return idleDeadlineMs - Date.now() <= 0
}

/** Retardo (ms) para renovar en silencio el access token antes de su vencimiento. */
export function nextAccessRefreshDelayMs(accessExpiresAtMs: number, now = Date.now()): number {
  return Math.max(0, accessExpiresAtMs - now - ACCESS_REFRESH_LEAD_MS)
}
