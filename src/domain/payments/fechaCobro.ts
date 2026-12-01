const minute = 60_000

export function horaLocalRegistrada(utc: string, desfase: number): string {
  return new Date(new Date(utc).getTime() + desfase * minute).toISOString().slice(0, 19)
}

export function indicarDesfase(desfase: number): string {
  const absoluto = Math.abs(desfase)
  return `${desfase < 0 ? '-' : '+'}${String(Math.floor(absoluto / 60)).padStart(2, '0')}:${String(absoluto % 60).padStart(2, '0')}`
}

export function horaCapturada(utc: string, desfase: number): string {
  const hora = horaLocalRegistrada(utc, desfase)
  return `${hora.slice(0, 10)} ${hora.slice(11, 19)} (UTC${indicarDesfase(desfase)})`
}

/** Devuelve los desfases compatibles con la hora de pared, incluidos ambos en un cambio de horario. */
export function desfasesValidos(valor: string, zona: string): number[] {
  const normal = valor.length === 16 ? `${valor}:00` : valor
  const pared = Date.parse(`${normal}Z`)
  if (!Number.isFinite(pared) || new Date(pared).toISOString().slice(0, 19) !== normal) return []
  const formato = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  })
  const local = (ms: number) => {
    const partes = Object.fromEntries(formato.formatToParts(ms).map(({ type, value }) => [type, value]))
    return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}:${partes.second}`
  }
  const offsets = new Set([-36, -12, 0, 12, 36].map((h) => {
    const muestra = pared + h * 60 * minute
    return Math.round((Date.parse(`${local(muestra)}Z`) - muestra) / minute)
  }))
  return [...offsets].filter((offset) => local(pared - offset * minute) === normal)
}
