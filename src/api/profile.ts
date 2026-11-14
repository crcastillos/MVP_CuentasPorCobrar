import { apiFetch } from './client'
import type { MeResponse } from './auth'

export interface SmtpSettingsDto {
  host: string
  port: number
  useSsl: boolean
  username: string
  password: string | null
  fromName: string
  fromEmail: string
}

export function updateProfile(nombreCompleto: string | null): Promise<MeResponse> {
  return apiFetch<MeResponse>('/api/users/me', {
    method: 'PUT',
    body: JSON.stringify({ nombreCompleto }),
  })
}

/** Solicita un OTP para cambiar la contraseña del usuario autenticado. */
export function requestChangePassword(): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/users/me/change-password/request', { method: 'POST' })
}

export function changePassword(otp: string, newPassword: string): Promise<void> {
  return apiFetch<void>('/api/users/me/change-password', {
    method: 'POST',
    body: JSON.stringify({ otp, newPassword }),
  })
}

export function getSmtp(): Promise<SmtpSettingsDto> {
  return apiFetch<SmtpSettingsDto>('/api/admin/smtp')
}

export function updateSmtp(settings: SmtpSettingsDto): Promise<void> {
  return apiFetch<void>('/api/admin/smtp', {
    method: 'PUT',
    body: JSON.stringify(settings),
  })
}

export function testSmtp(settings: SmtpSettingsDto): Promise<{ message: string }> {
  return apiFetch<{ message: string }>('/api/admin/smtp/test', {
    method: 'POST',
    body: JSON.stringify(settings),
  })
}
