// Same-origin: en dev usa el proxy de Vite (/api → backend); en producción la SPA y la API
// comparten dominio vía reverse proxy. Déjalo vacío para usar rutas relativas.
const BASE_URL = import.meta.env.VITE_API_URL ?? ''

let accessToken: string | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export async function apiFetch<T>(path: string, init: RequestInit = {}, signal?: AbortSignal): Promise<T> {
  const headers = new Headers(init.headers)
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers, signal, credentials: 'include' })

  if (!res.ok) {
    let message = `Error ${res.status}`
    try {
      const problem = (await res.json()) as { detail?: string; title?: string }
      message = problem.detail ?? problem.title ?? message
    } catch {
      // sin cuerpo JSON; se conserva el mensaje genérico
    }
    throw new Error(message)
  }

  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}
