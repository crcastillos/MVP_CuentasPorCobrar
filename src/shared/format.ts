export const formatPdfSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export const money = (value: number | null | undefined) => {
  const n = Number(value ?? 0)
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const currencyCode = (moneda?: string | null) => String(moneda ?? 'USD').trim().toUpperCase() || 'USD'
const currencyPrefix = (moneda?: string | null) => {
  const code = currencyCode(moneda)
  return code === 'USD' ? '$' : `${code} `
}
const groupInteger = (integer: string) => integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',')

/**
 * Representa un importe para lectura sin usar coma flotante cuando el valor
 * ya llega como cadena decimal. No modifica el dato original.
 */
export const formatMoney = (value: number | string | null | undefined, moneda?: string | null) => {
  const prefix = currencyPrefix(moneda)
  if (typeof value === 'string') {
    const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value.trim())
    if (!match) return `${prefix}${value.trim()}`
    const [, sign, integer, decimals = ''] = match
    const cents = BigInt(integer) * 100n + BigInt((decimals + '00').slice(0, 2))
    const rounded = cents + (decimals.length > 2 && Number(decimals[2]) >= 5 ? 1n : 0n)
    const digits = rounded.toString().padStart(3, '0')
    const entero = digits.slice(0, -2).replace(/^0+(?=\d)/, '') || '0'
    return `${sign}${prefix}${groupInteger(entero)}.${digits.slice(-2)}`
  }
  const n = Number(value ?? 0)
  return `${n < 0 ? '-' : ''}${prefix}${money(Math.abs(n))}`
}

export const decimals = (value: number | null | undefined, digits = 2) => {
  const n = Number(value ?? 0)
  return n.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

const onlyDigits = (value: string) => value.replace(/\D/g, '')

export const formatNit = (value?: string | null) => {
  const raw = String(value ?? '').trim()
  if (!raw) return null
  const digits = onlyDigits(raw)
  if (digits.length === 14) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 10)}-${digits.slice(10, 13)}-${digits.slice(13)}`
  }
  if (digits.length === 9) {
    return `${digits.slice(0, 8)}-${digits.slice(8)}`
  }
  return raw
}

export const formatNrc = (value?: string | null) => {
  const raw = String(value ?? '').trim()
  if (!raw) return null
  const digits = onlyDigits(raw)
  if (digits.length === 7) return `${digits.slice(0, 6)}-${digits.slice(6)}`
  return raw
}

export const formatDate = (value?: string | null) => {
  if (!value) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  return match ? value.slice(0, 10) : value
}

export const documentoIdentificacion = (receptor: {
  tipoDocumento?: string | null
  numDocumento?: string | null
  nit?: string | null
}): { etiqueta: string; valor: string } | null => {
  const numero = receptor.numDocumento ?? receptor.nit ?? null
  if (!numero) return null
  if (receptor.tipoDocumento === '36' || (!receptor.tipoDocumento && receptor.nit)) {
    return { etiqueta: 'NIT', valor: formatNit(numero) ?? String(numero) }
  }
  if (receptor.tipoDocumento === '13') return { etiqueta: 'DUI', valor: String(numero) }
  return { etiqueta: 'Documento', valor: String(numero) }
}

export const orDash = (value?: string | number | null) => {
  if (value === null || value === undefined) return '-'
  const text = String(value).trim()
  return text.length ? text : '-'
}
