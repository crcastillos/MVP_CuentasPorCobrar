import { nombreUnidadMedida } from '../../infrastructure/catalogs/dteLabels'
import type { LineaEdicionCompra } from '../../infrastructure/http/compras'

export const fechaCompra = (fecha: string) => fecha.slice(0, 10).split('-').reverse().join('/')
export const unidadCompra = (unidad?: string | null) => nombreUnidadMedida(unidad) ?? unidad ?? 'Sin unidad documentada'

const motivosBloqueo: Record<string, string> = {
  INGRESO_POR_REVISAR: 'Revisa el ingreso que podría corresponder a esta factura antes de cambiar el destino.',
  REVERSION_PREVIA: 'Las unidades ya salieron del inventario por un cambio de destino. Consulta el historial.',
  RECEPCION_INCOMPATIBLE: 'La recepción de esta línea requiere revisión antes de cambiar el destino.',
  COBERTURA_FISCAL_INCOMPLETA: 'Esta línea se recibió antes del primer día con historial fiscal completo. Queda solo para consulta.',
  TRAZABILIDAD_FISCAL_INCIERTA: 'No podemos confirmar qué ocurrió con estas unidades después de recibirlas. Esta línea queda solo para consulta.',
  MOVIMIENTO_POSTERIOR: 'Ya se registró otro movimiento para este producto después de su recepción.',
}

export const bloqueoCambioDestino = (linea: LineaEdicionCompra) =>
  motivosBloqueo[linea.codigo ?? ''] ?? linea.motivo ?? 'El estado de esta línea impide cambiar su destino.'
