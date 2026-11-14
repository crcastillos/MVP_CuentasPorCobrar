export interface MonthRange {
  desde: string
  hasta: string
}

const pad = (value: number) => String(value).padStart(2, '0')

/**
 * Primer y último día del mes en curso en la zona indicada (por defecto El Salvador).
 * Se usa `Intl` con timezone fija para no depender del TZ del equipo del cliente.
 */
export function getMonthRange(timeZone = 'America/El_Salvador'): MonthRange {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date())

  const year = Number(parts.find((part) => part.type === 'year')?.value)
  const month = Number(parts.find((part) => part.type === 'month')?.value)

  if (!Number.isFinite(year) || !Number.isFinite(month)) {
    const now = new Date()
    const fallbackYear = now.getFullYear()
    const fallbackMonth = now.getMonth() + 1
    const fallbackLast = new Date(fallbackYear, fallbackMonth, 0).getDate()
    return {
      desde: `${fallbackYear}-${pad(fallbackMonth)}-01`,
      hasta: `${fallbackYear}-${pad(fallbackMonth)}-${pad(fallbackLast)}`,
    }
  }

  // `Date.UTC(year, month, 0)` con `month` 1-based => último día del mes en curso.
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()

  return {
    desde: `${year}-${pad(month)}-01`,
    hasta: `${year}-${pad(month)}-${pad(lastDay)}`,
  }
}
