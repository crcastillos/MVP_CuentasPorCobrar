export const MAX_CREDIT_DAYS = 36500

const MS_PER_DAY = 86_400_000
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (value: number) => String(value).padStart(2, '0')

/** Construye una fecha UTC a partir de sus componentes, sin usar la zona horaria del equipo. */
function utcDate(year: number, month: number, day: number): Date {
  const date = new Date(0)
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCFullYear(year, month - 1, day)
  return date
}

export function parseIsoDate(value?: string | null): Date | null {
  if (!value) return null
  const match = ISO_DATE_RE.exec(value.slice(0, 10))
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const date = utcDate(year, month, day)
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null
  }
  return date
}

export function toIsoDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

export function normalizeIsoDate(value?: string | null): string | null {
  const date = parseIsoDate(value)
  return date ? toIsoDate(date) : null
}

export function addDays(isoDate: string, days: number): string | null {
  const date = parseIsoDate(isoDate)
  if (!date) return null
  const next = new Date(date.getTime() + days * MS_PER_DAY)
  return toIsoDate(next)
}

export function daysBetween(fromIso: string, toIso: string): number | null {
  const from = parseIsoDate(fromIso)
  const to = parseIsoDate(toIso)
  if (!from || !to) return null
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY)
}

export function isSunday(isoDate: string): boolean {
  return parseIsoDate(isoDate)?.getUTCDay() === 0
}

export function previousFriday(isoDate: string): string | null {
  return addDays(isoDate, -2)
}

export function nextMonday(isoDate: string): string | null {
  return addDays(isoDate, 1)
}

export interface CreditDaysValidation {
  dias: number | null
  error: string | null
}

export function validateCreditDays(input: string): CreditDaysValidation {
  const value = input.trim()

  if (!value) {
    return { dias: null, error: 'Ingresa la cantidad de días de crédito.' }
  }
  if (!/^\d+$/.test(value)) {
    return { dias: null, error: 'Ingresa solo números enteros positivos.' }
  }

  const dias = Number(value)
  if (!Number.isSafeInteger(dias) || dias <= 0) {
    return { dias: null, error: 'Los días de crédito deben ser mayores que cero.' }
  }
  if (dias > MAX_CREDIT_DAYS) {
    return { dias: null, error: `Los días de crédito no pueden superar ${MAX_CREDIT_DAYS}.` }
  }

  return { dias, error: null }
}

export function validateDueDate(fechaVencimiento: string, fechaEmision: string): string | null {
  const vencimiento = parseIsoDate(fechaVencimiento)
  if (!vencimiento) return 'Selecciona una fecha de vencimiento válida.'

  const emision = parseIsoDate(fechaEmision)
  if (!emision) return 'La fecha de emisión del documento no es válida.'

  return vencimiento.getTime() <= emision.getTime()
    ? 'La fecha de vencimiento debe ser posterior a la fecha de emisión.'
    : null
}

export function calculateDueDateFromDays(fechaEmision: string, diasInput: string): string | null {
  const { dias, error } = validateCreditDays(diasInput)
  if (error || dias === null) return null
  return addDays(fechaEmision, dias)
}

export function calculateDaysFromDueDate(fechaEmision: string, fechaVencimiento: string): number | null {
  if (validateDueDate(fechaVencimiento, fechaEmision)) return null
  return daysBetween(fechaEmision, fechaVencimiento)
}

export interface SundayAlternatives {
  friday: string | null
  monday: string | null
  fridayValid: boolean
  mondayValid: boolean
}

export function getSundayAlternatives(
  fechaVencimiento: string,
  fechaEmision: string,
): SundayAlternatives {
  const friday = previousFriday(fechaVencimiento)
  const monday = nextMonday(fechaVencimiento)

  return {
    friday,
    monday,
    fridayValid: friday !== null && validateDueDate(friday, fechaEmision) === null,
    mondayValid: monday !== null && validateDueDate(monday, fechaEmision) === null,
  }
}
