export type TipoDte = '01' | '03' | '05'

export interface DteIdentificacion {
  version: number
  ambiente: string
  tipoDte: string
  numeroControl: string
  codigoGeneracion: string
  tipoModelo: number
  tipoOperacion: number
  tipoContingencia?: number | null
  motivoContin?: string | null
  fecEmi: string
  horEmi: string
  tipoMoneda: string
}

export interface DteDireccion {
  departamento?: string | null
  municipio?: string | null
  distrito?: string | null
  complemento?: string | null
}

export interface DteEmisor {
  nit?: string | null
  nrc?: string | null
  nombre: string
  codActividad?: string | null
  descActividad?: string | null
  nombreComercial?: string | null
  tipoEstablecimiento?: string | null
  direccion?: DteDireccion | null
  telefono?: string | null
  correo?: string | null
  codEstable?: string | null
  codPuntoVenta?: string | null
  codEstableMH?: string | null
  codPuntoVentaMH?: string | null
}

export interface DteReceptor {
  tipoDocumento?: string | null
  numDocumento?: string | null
  nit?: string | null
  nrc?: string | null
  nombre: string
  codActividad?: string | null
  descActividad?: string | null
  nombreComercial?: string | null
  direccion?: DteDireccion | null
  telefono?: string | null
  correo?: string | null
}

export interface DteCuerpoItem {
  numItem: number
  tipoItem: number
  numeroDocumento?: string | null
  codigo?: string | null
  codTributo?: string | null
  descripcion: string
  cantidad: number
  uniMedida: number | string
  precioUni: number
  montoDescu: number
  ventaNoSuj: number
  ventaExenta: number
  ventaGravada: number
  tributos?: string[] | null
  psv?: number | null
  noGravado?: number | null
  ivaItem?: number | null
  ivaPerci?: number | null
  ivaRete?: number | null
  totalIva?: number | null
}

export interface DteTributo {
  codigo: string
  descripcion: string
  valor: number
}

export interface DtePago {
  codigo: string
  montoPago: number
  plazo?: string | null
  referencia?: string | null
  periodo?: number | null
}

export interface DteResumen {
  totalNoSuj?: number
  totalExenta?: number
  totalGravada?: number
  subTotalVentas?: number
  descuNoSuj?: number
  descuExenta?: number
  descuGravada?: number
  porcentajeDescuento?: number
  totalDescu?: number
  tributos?: DteTributo[] | null
  subTotal?: number
  ivaPerci?: number
  ivaRete?: number
  ivaPerci1?: number
  ivaRete1?: number
  reteRenta?: number
  totalIva?: number
  montoTotalOperacion: number
  totalNoGravado?: number
  totalPagar: number
  totalLetras: string
  saldoFavor?: number
  observaciones?: string | null
  condicionOperacion?: number
  pagos?: DtePago[] | null
  numPagoElectronico?: string | null
  codigoRetencionMH?: string | null
}

export interface DteDocumentoRelacionado {
  tipoDocumento: string
  tipoGeneracion?: number
  numeroDocumento: string
  fechaEmision: string
}

export interface DteOtroDocumento {
  codDocAsociado?: number
  descDocumento?: string | null
  detalleDocumento?: string | null
  nombreResponsable?: string | null
}

export interface DteExtension {
  nombEntrega?: string | null
  docuEntrega?: string | null
  nombRecibe?: string | null
  docuRecibe?: string | null
  observaciones?: string | null
  placaVehiculo?: string | null
}

export interface DteApendiceItem {
  campo: string
  etiqueta?: string
  valor: string | number | null
}

export interface DteDocument {
  identificacion: DteIdentificacion
  documentoRelacionado?: DteDocumentoRelacionado[] | null
  emisor: DteEmisor
  receptor: DteReceptor
  otrosDocumentos?: DteOtroDocumento[] | null
  ventaTercero?: { nit?: string | null; nombre?: string | null } | null
  cuerpoDocumento: DteCuerpoItem[]
  resumen: DteResumen
  extension?: DteExtension | null
  apendice?: DteApendiceItem[] | null
  firmaElectronica?: string | null
  selloRecibido?: string | null
}

export interface DteFileEntry {
  id: string
  fileName: string
  size: number
  raw: unknown
  document: DteDocument | null
  error: string | null
  warnings: string[]
}

export interface DteTemplateInfo {
  tipoDte: TipoDte
  version: number
  name: string
  shortName: string
}
