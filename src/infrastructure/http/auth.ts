import { apiFetch, refreshAccessToken, runAuthOperation, setAccessToken } from './client'

export interface AccessTokenResponse {
  accessToken: string
  expiresAt: string
}

export interface MeResponse {
  id: string
  email: string
  nombreCompleto: string | null
  roles: string[]
}

export interface SessionInfo {
  serverTimeUtc: string
  accessTokenExpiresAt: string
  refreshTokenExpiresAt: string | null
  accessTokenRemainingSeconds: number
  refreshTokenRemainingSeconds: number | null
}

function storeToken(res: AccessTokenResponse): void {
  setAccessToken(res.accessToken, new Date(res.expiresAt).getTime())
}

/**
 * Inicia sesión. El refresh token viaja en una cookie HttpOnly (lo gestiona el backend);
 * aquí solo se recibe el access token y se guarda en memoria.
 */
export async function login(email: string, password: string): Promise<void> {
  await signIn('/api/auth/login', { email, password })
}

/** Renueva el access token usando la cookie HttpOnly de refresh. */
export async function refresh(): Promise<void> {
  if (!await refreshAccessToken()) throw new Error('No fue posible renovar la sesión.')
}

/** Obtiene el estado actual de la sesión (expiración del access y del refresh). */
export function getSession(): Promise<SessionInfo> {
  return apiFetch<SessionInfo>('/api/auth/session')
}

/** Revoca la sesión y limpia la cookie HttpOnly en el servidor. */
export async function logout(): Promise<void> {
  await runAuthOperation(() => apiFetch<void>(
    '/api/auth/logout',
    { method: 'POST' },
    AbortSignal.timeout(15000),
  ))
}

/** Obtiene el perfil del usuario autenticado. */
export function getMe(): Promise<MeResponse> {
  return apiFetch<MeResponse>('/api/users/me')
}

export interface CaptchaChallenge {
  challengeId: string
  image: string
}

/** Genera un CAPTCHA (imagen con caracteres) para proteger la solicitud de OTP. */
export function getCaptcha(): Promise<CaptchaChallenge> {
  return apiFetch<CaptchaChallenge>('/api/auth/captcha', { method: 'POST' })
}

export function requestOtp(email: string, challengeId: string, captcha: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/auth/otp', {
    method: 'POST',
    body: JSON.stringify({ email, captchaId: challengeId, captcha }),
  })
}

/** Inicia sesión con el código OTP enviado al correo. */
export async function loginOtp(email: string, otp: string): Promise<void> {
  await signIn('/api/auth/login-otp', { email, otp })
}

function signIn(path: string, credentials: Record<string, string>): Promise<void> {
  return runAuthOperation(async () => {
    const res = await apiFetch<AccessTokenResponse>(
      path,
      { method: 'POST', body: JSON.stringify(credentials) },
      AbortSignal.timeout(15000),
    )
    storeToken(res)
  })
}

export function requestPasswordReset(
  email: string,
  challengeId: string,
  captcha: string,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/auth/password/request-reset', {
    method: 'POST',
    body: JSON.stringify({ email, captchaId: challengeId, captcha }),
  })
}

export function resetPassword(email: string, otp: string, newPassword: string): Promise<void> {
  return apiFetch<void>('/api/auth/password/reset', {
    method: 'POST',
    body: JSON.stringify({ email, otp, newPassword }),
  })
}
