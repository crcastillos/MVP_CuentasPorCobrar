import type { AsignacionAdquisicion, RemanenteGeneral } from '../../infrastructure/http/adquisiciones'

export interface DestinoDistribucion { id: string; nombre: string; limite: string }

export function destinosAsignados(origen: { asignaciones?: AsignacionAdquisicion[]; general?: RemanenteGeneral }, limiteGeneral?: string): DestinoDistribucion[] {
  return [
    ...(origen.asignaciones ?? []).map(a => ({ id: String(a.id), nombre: `Presupuesto ${a.referencia} · Versión ${a.numeroVersion}`, limite: a.pendiente })),
    { id: 'general', nombre: 'Inventario general', limite: limiteGeneral ?? origen.general?.pendiente ?? '0' },
  ]
}

const patronCantidad = /^\d+(?:[.,]\d{1,4})?$/
export function unidadesDistribucion(valor: string): bigint | null {
  if (!patronCantidad.test(valor)) return null
  const [entero, decimales = ''] = valor.replace(',', '.').split('.')
  return BigInt(entero) * 10000n + BigInt(decimales.padEnd(4, '0'))
}
export function mostrarUnidadesDistribucion(valor: bigint) {
  const fraccion = (valor % 10000n).toString().padStart(4, '0').replace(/0+$/, '')
  return `${valor / 10000n}${fraccion ? '.' + fraccion : ''}`
}
export function validarDistribucion(capacidad: string, destinos: DestinoDistribucion[], valores: Record<string, string>, exigirCompleta: boolean): string | null {
  const maximo = unidadesDistribucion(capacidad)
  if (maximo === null) return 'Revisa la cantidad disponible.'
  let suma = 0n
  for (const destino of destinos) {
    const texto = valores[destino.id]?.trim() ?? ''
    if (!texto) continue
    const cantidad = unidadesDistribucion(texto)
    const limite = unidadesDistribucion(destino.limite)
    if (cantidad === null) return `Revisa la cantidad de ${destino.nombre}.`
    if (limite === null || cantidad > limite) return `La cantidad supera lo disponible para ${destino.nombre}.`
    suma += cantidad
  }
  if (suma > maximo) return 'La distribución supera la cantidad disponible. Revisa los destinos.'
  if (exigirCompleta && suma !== maximo) return `Distribuye las ${capacidad} unidades recibidas. Faltan ${mostrarUnidadesDistribucion(maximo - suma)} por asignar.`
  return null
}
