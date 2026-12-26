// Same-origin: en dev usa el proxy de Vite (/api → backend); en producción la SPA y la API
// comparten dominio vía reverse proxy. Déjalo vacío para usar rutas relativas.
const BASE_URL = import.meta.env.VITE_API_URL ?? ''

export const SESSION_EXPIRED_EVENT = 'auth:session-expired'

let accessToken: string | null = null
let accessExpiresAt: number | null = null
let sessionVersion = 0
let refreshFlight: { version: number; promise: Promise<boolean> } | undefined
let authQueue: Promise<unknown> = Promise.resolve()
const expiryListeners = new Set<() => void>()

export function setAccessToken(token: string | null, expiresAt?: number | null) {
  accessToken = token
  const nextExpiry = token ? expiresAt ?? null : null
  if (accessExpiresAt !== nextExpiry) {
    accessExpiresAt = nextExpiry
    expiryListeners.forEach((listener) => listener())
  }
}

export function getAccessTokenExpiresAt(): number | null {
  return accessExpiresAt
}

export function subscribeAccessTokenExpiry(listener: () => void): () => void {
  expiryListeners.add(listener)
  return () => expiryListeners.delete(listener)
}

export function clearAccessSession(): void {
  sessionVersion++
  setAccessToken(null)
}

export function runAuthOperation<T>(operation: () => Promise<T>): Promise<T> {
  // Serializa las operaciones que modifican la cookie compartida por las pestañas.
  const result = authQueue.then(() => navigator.locks
    ? navigator.locks.request('tributo-auth-cookie', operation)
    : operation())
  authQueue = result.catch(() => {})
  return result
}

function isAuthPath(path: string): boolean {
  return path.startsWith('/api/auth/')
}

export class ApiError extends Error {
  readonly status: number
  readonly codigo?: string
  readonly campo?: string
  readonly recursoId?: number
  readonly errors?: Record<string, string[]>
  readonly referenciaCompartida?: {
    comprobante: string; presupuestos: { referencia: number; version: number }[]
  }
  readonly coincidencias?: { pagoId: number; referencia: string | null; identificadorMovimiento: string | null; importe: string; porAplicar: string; documentos: string[] }[]
  readonly comprobanteReferenciaCompartida?: string
  readonly compra?: { tipo: string; numeroDocumento: string; fechaEmision: string; moneda: string; total: number | string; totalExacto?: string
    origen: 'json' | 'manual'; seriePeriodo?: string | null }

  constructor(message: string, status: number, codigo?: string, campo?: string, recursoId?: number, errors?: Record<string, string[]>,
    compra?: ApiError['compra'], referenciaCompartida?: ApiError['referenciaCompartida'], coincidencias?: ApiError['coincidencias'], comprobanteReferenciaCompartida?: string) {
    super(message)
    this.status = status
    this.codigo = codigo
    this.campo = campo
    this.recursoId = recursoId
    this.errors = errors
    this.compra = compra
    this.referenciaCompartida = referenciaCompartida
    this.coincidencias = coincidencias
    this.comprobanteReferenciaCompartida = comprobanteReferenciaCompartida
  }
}

function buildHeaders(init: RequestInit): Headers {
  const headers = new Headers(init.headers)
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  return headers
}

async function performRefresh(version: number): Promise<boolean> {
  if (version !== sessionVersion) return false
  const res = await fetch(`${BASE_URL}/api/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    signal: AbortSignal.timeout(15000),
  })

  if (!res.ok) return false

  const data = (await res.json()) as { accessToken: string; expiresAt: string }
  if (version !== sessionVersion) return false
  setAccessToken(data.accessToken, new Date(data.expiresAt).getTime())
  return true
}

/** Renueva el access token con un único intento compartido (single-flight). */
export function refreshAccessToken(): Promise<boolean> {
  const version = sessionVersion
  if (refreshFlight?.version !== version) {
    const promise = runAuthOperation(() => performRefresh(version)).finally(() => {
      if (refreshFlight?.promise === promise) refreshFlight = undefined
    })
    refreshFlight = { version, promise }
  }
  return refreshFlight.promise
}

async function apiRequest(path: string, init: RequestInit, signal?: AbortSignal): Promise<Response> {
  const sentToken = accessToken
  const sentVersion = sessionVersion
  let res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: buildHeaders(init),
    signal,
    credentials: 'include',
  })

  // Ante un 401 en un endpoint protegido, se refresca una vez y se reintenta.
  if (res.status === 401 && sentToken && sentVersion === sessionVersion && !isAuthPath(path)) {
    const renewed = (accessToken !== sentToken && accessToken !== null)
      || await refreshAccessToken().catch(() => false)

    if (renewed && sentVersion === sessionVersion) {
      res = await fetch(`${BASE_URL}${path}`, {
        ...init,
        headers: buildHeaders(init),
        signal,
        credentials: 'include',
      })
    } else if (!renewed && sentVersion === sessionVersion) {
      clearAccessSession()
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    }
  }

  if (!res.ok) {
    let message = `Error ${res.status}`
    let codigo: string | undefined
    let campo: string | undefined
    let recursoId: number | undefined
    let errors: Record<string, string[]> | undefined
    let compra: ApiError['compra']
    let referenciaCompartida: ApiError['referenciaCompartida']
    let coincidencias: ApiError['coincidencias']
    let comprobanteReferenciaCompartida: string | undefined
    try {
      const problem = (await res.json()) as {
        detail?: string; title?: string; codigo?: string; campo?: string; recursoId?: number; errors?: Record<string, string[]>
        compra?: ApiError['compra']
        referenciaCompartida?: ApiError['referenciaCompartida']
        coincidencias?: ApiError['coincidencias']
        comprobanteReferenciaCompartida?: string
      }
      message = problem.detail ?? problem.title ?? message
      codigo = problem.codigo ?? undefined
      campo = problem.campo ?? undefined
      recursoId = problem.recursoId
      errors = problem.errors
      compra = problem.compra
      referenciaCompartida = problem.referenciaCompartida
      coincidencias = problem.coincidencias
      comprobanteReferenciaCompartida = problem.comprobanteReferenciaCompartida
    } catch {
      // sin cuerpo JSON; se conserva el mensaje genérico
    }
    throw new ApiError(message, res.status, codigo, campo, recursoId, errors, compra, referenciaCompartida, coincidencias, comprobanteReferenciaCompartida)
  }

  return res
}

export async function apiFetch<T>(path: string, init: RequestInit = {}, signal?: AbortSignal): Promise<T> {
  const respuesta = await apiRequest(path, init, signal)
  if (respuesta.status === 204) return undefined as T
  return (await respuesta.json()) as T
}

export async function apiBlob(path: string, signal?: AbortSignal): Promise<Blob> {
  return (await apiRequest(path, {}, signal)).blob()
}
