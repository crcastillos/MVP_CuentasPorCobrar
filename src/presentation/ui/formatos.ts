/** Precio unitario tal como viene de la API: separa miles sin redondear los decimales. */
export function precio(valor: string | null) {
  const [entero = '0', fraccion = ''] = (valor ?? '0').split('.')
  return `$${entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraccion.padEnd(2, '0')}`
}

export const fechaCorta = (valor: string) => valor.slice(0, 10).split('-').reverse().join('/')

/** Días desde hoy (El Salvador) hasta la fecha indicada. */
function diasHasta(fecha: string) {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/El_Salvador' }).format(new Date())
  return Math.round((Date.parse(fecha.slice(0, 10)) - Date.parse(hoy)) / 86_400_000)
}

/** Texto de vigencia. `vencido` lo decide el servidor; `urgente` solo resalta lo próximo. */
export function vigencia(validoHasta: string | null, vencido: boolean) {
  if (!validoHasta) return { texto: 'Sin fecha de vigencia', urgente: false }
  const dias = diasHasta(validoHasta)
  const plazo = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`
  if (vencido) return { texto: dias < 0 ? `Venció hace ${plazo(-dias)}` : 'Vencido', urgente: true }
  if (dias === 0) return { texto: 'Vence hoy', urgente: true }
  if (dias > 0 && dias <= 7) return { texto: `Vence en ${plazo(dias)}`, urgente: true }
  return { texto: `Válido hasta ${fechaCorta(validoHasta)}`, urgente: false }
}

/** Evita el doble punto cuando un nombre que termina en punto («S.A. de C.V.») cierra la frase. */
export const sinPuntoFinal = (texto: string) => texto.replace(/\.$/, '')
