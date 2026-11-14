import { apiFetch, setAccessToken } from './client'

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

/**
 * Inicia sesión. El refresh token viaja en una cookie HttpOnly (lo gestiona el backend);
 * aquí solo se recibe el access token y se guarda en memoria.
 */
export async function login(email: string, password: string): Promise<void> {
  const res = await apiFetch<AccessTokenResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  setAccessToken(res.accessToken)
}

/** Renueva el access token usando la cookie HttpOnly de refresh. */
export async function refresh(): Promise<void> {
  const res = await apiFetch<AccessTokenResponse>('/api/auth/refresh', { method: 'POST' })
  setAccessToken(res.accessToken)
}

/** Cierra sesión: revoca y limpia la cookie HttpOnly en el servidor. */
export async function logout(): Promise<void> {
  await apiFetch<void>('/api/auth/logout', { method: 'POST' })
  setAccessToken(null)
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
  const res = await apiFetch<AccessTokenResponse>('/api/auth/login-otp', {
    method: 'POST',
    body: JSON.stringify({ email, otp }),
  })
  setAccessToken(res.accessToken)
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
