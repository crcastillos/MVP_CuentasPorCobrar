import type { DteCuerpoItem, DteDocument, DteEmisor, DteIdentificacion, DteReceptor, DteResumen } from '../types/dte'

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isNonEmptyString = (value: unknown) => typeof value === 'string' && value.trim().length > 0

const isNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value)

export class DteValidationError extends Error {
  findings: string[]

  constructor(findings: string[]) {
    super(findings[0] ?? 'El archivo no corresponde a un DTE.')
    this.name = 'DteValidationError'
    this.findings = findings
  }
}

const CAMPOS_IDENTIFICACION: Array<[keyof DteIdentificacion, string]> = [
  ['version', 'versión del formato'],
  ['ambiente', 'ambiente'],
  ['tipoDte', 'tipo de DTE'],
  ['numeroControl', 'número de control'],
  ['codigoGeneracion', 'código de generación'],
  ['fecEmi', 'fecha de emisión'],
  ['horEmi', 'hora de emisión'],
]

export function validarEstructuraDte(raw: unknown): DteDocument {
  if (!isObject(raw)) {
    throw new DteValidationError([
      'El contenido del archivo es un JSON válido, pero no es un objeto con la estructura de un DTE.',
    ])
  }

  const hallazgos: string[] = []

  const identificacion = raw.identificacion
  if (!isObject(identificacion)) {
    hallazgos.push('Falta el bloque "identificacion" del documento.')
  } else {
    for (const [clave, etiqueta] of CAMPOS_IDENTIFICACION) {
      const valor = identificacion[clave]
      if (valor === undefined || valor === null || valor === '') {
        hallazgos.push(`La identificación no contiene ${etiqueta} ("identificacion.${String(clave)}").`)
      }
    }
  }

  const emisor = raw.emisor
  if (!isObject(emisor)) {
    hallazgos.push('Falta el bloque "emisor".')
  } else if (!isNonEmptyString(emisor.nombre)) {
    hallazgos.push('El emisor no contiene el nombre o razón social ("emisor.nombre").')
  }

  const receptor = raw.receptor
  if (!isObject(receptor)) {
    hallazgos.push('Falta el bloque "receptor".')
  } else if (!isNonEmptyString(receptor.nombre)) {
    hallazgos.push('El receptor no contiene el nombre o razón social ("receptor.nombre").')
  }

  const cuerpo = raw.cuerpoDocumento
  if (!Array.isArray(cuerpo) || cuerpo.length === 0) {
    hallazgos.push('El documento no contiene ítems en "cuerpoDocumento".')
  } else {
    cuerpo.forEach((item, index) => {
      if (!isObject(item)) {
        hallazgos.push(`El ítem ${index + 1} de "cuerpoDocumento" no es un objeto válido.`)
        return
      }
      if (!isNonEmptyString(item.descripcion)) {
        hallazgos.push(`El ítem ${index + 1} no contiene descripción ("cuerpoDocumento[${index}].descripcion").`)
      }
      if (!isNumber(item.cantidad)) {
        hallazgos.push(`El ítem ${index + 1} no contiene una cantidad numérica.`)
      }
      if (!isNumber(item.precioUni)) {
        hallazgos.push(`El ítem ${index + 1} no contiene un precio unitario numérico.`)
      }
    })
  }

  const resumen = raw.resumen
  if (!isObject(resumen)) {
    hallazgos.push('Falta el bloque "resumen" con los totales del documento.')
  } else {
    if (!isNonEmptyString(resumen.totalLetras)) {
      hallazgos.push('El resumen no contiene el monto en letras ("resumen.totalLetras").')
    }
    if (!isNumber(resumen.totalPagar)) {
      hallazgos.push('El resumen no contiene el total a pagar ("resumen.totalPagar").')
    }
    if (!isNumber(resumen.montoTotalOperacion)) {
      hallazgos.push('El resumen no contiene el monto total de la operación ("resumen.montoTotalOperacion").')
    }
  }

  if (hallazgos.length > 0) {
    throw new DteValidationError(hallazgos.slice(0, 6))
  }

  const document = raw as unknown as DteDocument
  return {
    ...document,
    emisor: document.emisor as DteEmisor,
    receptor: document.receptor as DteReceptor,
    cuerpoDocumento: document.cuerpoDocumento as DteCuerpoItem[],
    resumen: document.resumen as DteResumen,
  }
}

export function advertenciasDte(document: DteDocument): string[] {
  const avisos: string[] = []
  if (!document.selloRecibido) {
    avisos.push('El JSON no contiene sello de recepción; se muestra el documento sin sello.')
  }
  if (!document.firmaElectronica) {
    avisos.push('El JSON no contiene firma electrónica.')
  }
  if (!document.resumen?.pagos?.length && document.identificacion?.tipoDte !== '05') {
    avisos.push('El resumen no contiene información de pagos.')
  }
  return avisos
}
