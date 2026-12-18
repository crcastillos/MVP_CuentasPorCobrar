import { Info, PackageCheck, TriangleAlert, Truck } from 'lucide-react'
import type { TonoEstado } from '../ui/estados'
import { nombreUnidadMedida } from '../../infrastructure/catalogs/dteLabels'
import type { EstadoRecepcion as Estado, LineaEdicionCompra } from '../../infrastructure/http/compras'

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

/** Estado de recepción: su insignia y lo que falta hacer. */
const recepcion: Record<Estado, { texto: string; tono: TonoEstado; icono: typeof Info; paso: string }> = {
  sin_clasificar: { texto: 'Sin clasificar', tono: 'atencion', icono: TriangleAlert, paso: 'Falta definir el destino de las líneas.' },
  no_requiere_recepcion: { texto: 'No requiere recepción', tono: 'neutro', icono: Info, paso: 'No hay mercancía que recibir.' },
  por_recibir: { texto: 'Por recibir', tono: 'proceso', icono: Truck, paso: 'Falta registrar la recepción física de la mercancía.' },
  parcial: { texto: 'Recepción parcial', tono: 'atencion', icono: TriangleAlert, paso: 'Queda mercancía pendiente de recibir.' },
  recibida: { texto: 'Recibida', tono: 'correcto', icono: PackageCheck, paso: 'La mercancía ya fue recibida.' },
  requiere_revision: { texto: 'Ingreso por revisar', tono: 'atencion', icono: TriangleAlert, paso: 'Revisa el ingreso anterior antes de recibir más mercancía.' },
}
export const datosRecepcion = (estado?: Estado) => recepcion[estado ?? 'sin_clasificar'] ?? recepcion.sin_clasificar
