export const tituloLibro = 'LIBRO DE VENTAS A CONTRIBUYENTES'
export const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
export const encabezadoLibro = [
  'N.º', 'Fecha de emisión del documento', 'Número de correlativo preimpreso',
  'Número de control interno sistema formulario único', 'Nombre del cliente mandante o mandatario', 'NRC del cliente',
] as const
export const columnas = [
  ['exentas', 'Ventas exentas'], ['gravadas', 'Ventas internas gravadas'], ['debitoFiscal', 'Débito fiscal'],
  ['exentasTerceros', 'Ventas exentas a cuenta de terceros'],
  ['gravadasTerceros', 'Ventas internas gravadas a cuenta de terceros'],
  ['debitoTerceros', 'Débito fiscal por cuenta de terceros'],
  ['ivaRetenido', 'IVA retenido'], ['total', 'Total'],
] as const
type Importes = Record<typeof columnas[number][0], number | null>
export type ParametrosLibro = { mes: number; anio: number; ambiente: string }
export type LibroVentas = ParametrosLibro & {
  contribuyente: string
  nrc: string | null
  version: string
  avisos: string[]
  filas: { numero: number; fechaEmision: string; correlativo: string; numeroControl: string;
    cliente: string | null; nrcCliente: string | null; importes: Importes }[]
  totales: Importes
  resumen: { contribuyentes: number | null; consumidores: number | null; totalMes: number | null }
}
const numero = new Intl.NumberFormat('es-SV', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const importe = (valor: number | null) => valor == null ? '' : numero.format(valor)
export const mesLibro = (libro: ParametrosLibro) => `Mes ${meses[libro.mes - 1]} · Año ${libro.anio}`
export const fechaLibro = (iso: string) => iso.split('-').reverse().join('/')
export const resumenLibro = ({ resumen }: LibroVentas) => [
  ['Ventas al contribuyente', resumen.contribuyentes],
  ['Ventas al consumidor', resumen.consumidores],
  ['Total ventas del mes', resumen.totalMes],
] as const
export const importeResumen = (valor: number | null) => valor == null ? 'No disponible' : '$' + importe(valor)
