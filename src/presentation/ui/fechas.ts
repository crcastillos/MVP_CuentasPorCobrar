/** Conversiones de fecha sin zona horaria: `aaaa-mm-dd` <-> calendario local <-> dd/mm/aaaa. */
export function aFecha(iso: string): Date | undefined {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!partes) return undefined
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]) - 1, Number(partes[3])]
  const fecha = new Date(2000, 0, 1)
  fecha.setFullYear(anio, mes, dia)
  return fecha.getFullYear() === anio && fecha.getMonth() === mes && fecha.getDate() === dia ? fecha : undefined
}

export const aIso = (fecha: Date) =>
  `${String(fecha.getFullYear()).padStart(4, '0')}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`

export const aTexto = (iso: string) => aFecha(iso) ? iso.split('-').reverse().join('/') : ''

/** Lo escrito (dígitos con barras automáticas, o una fecha ISO pegada) y su valor si ya es una fecha real. */
export function leerTexto(entrada: string, anterior: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(entrada)) return { texto: aTexto(entrada) || entrada, valor: aFecha(entrada) ? entrada : '' }
  let texto = entrada.replace(/[^\d/]/g, '').slice(0, 10)
  if (/^\d{8}$/.test(texto)) texto = `${texto.slice(0, 2)}/${texto.slice(2, 4)}/${texto.slice(4)}`
  else if (texto.length > anterior.length && /^(\d{2}|\d{2}\/\d{2})$/.test(texto)) texto += '/'
  const partes = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto)
  const iso = partes && Number(partes[3]) >= 1900 ? `${partes[3]}-${partes[2].padStart(2, '0')}-${partes[1].padStart(2, '0')}` : ''
  return { texto, valor: aFecha(iso) ? iso : '' }
}
