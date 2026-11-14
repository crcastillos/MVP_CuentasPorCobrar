import {
  condicionesOperacion,
  departamentos,
  distritos,
  municipios,
  tiposDocumento,
  tiposDocumentoIdentificacion,
  tiposEstablecimiento,
  tributos,
  unidadesMedida,
} from './catalogs/index'

const byCode = <T extends { codigo: string; nombre: string }>(list: T[], code?: string | null) =>
  list.find((item) => item.codigo === String(code ?? '').trim())?.nombre ?? null

export const nombreDepartamento = (code?: string | null) => byCode(departamentos, code)

export const nombreMunicipio = (departamento?: string | null, code?: string | null) => {
  const dept = String(departamento ?? '')
  return (
    municipios.find((m) => m.departamento === dept && m.codigo === String(code ?? ''))?.nombre ??
    distritos.find((d) => d.departamento === dept && d.codigo === String(code ?? ''))?.nombre ??
    null
  )
}

export const nombreDistrito = (departamento?: string | null, code?: string | null) =>
  distritos.find((d) => d.departamento === String(departamento ?? '') && d.codigo === String(code ?? ''))
    ?.nombre ?? null

export const nombreUnidadMedida = (code?: string | number | null) => byCode(unidadesMedida, String(code ?? ''))

export const nombreTipoDocumento = (code?: string | null) => byCode(tiposDocumento, code)

export const nombreTipoDocumentoIdentificacion = (code?: string | null) =>
  byCode(tiposDocumentoIdentificacion, code)

export const nombreTipoEstablecimiento = (code?: string | null) => byCode(tiposEstablecimiento, code)

export const nombreCondicionOperacion = (code?: number | null) =>
  condicionesOperacion.find((c) => c.codigo === String(code ?? ''))?.nombre ?? null

export const nombreTributo = (code?: string | null) => byCode(tributos, code)

export const TIPO_DTE_LABELS: Record<string, { documento: string; nombre: string }> = {
  '01': { documento: 'FACTURA', nombre: 'Factura' },
  '03': { documento: 'COMPROBANTE DE CRÉDITO FISCAL', nombre: 'Comprobante de Crédito Fiscal' },
  '04': { documento: 'NOTA DE REMISIÓN', nombre: 'Nota de Remisión' },
  '05': { documento: 'NOTA DE CRÉDITO', nombre: 'Nota de Crédito' },
  '06': { documento: 'NOTA DE DÉBITO', nombre: 'Nota de Débito' },
  '07': { documento: 'COMPROBANTE DE RETENCIÓN', nombre: 'Comprobante de Retención' },
  '08': { documento: 'COMPROBANTE DE LIQUIDACIÓN', nombre: 'Comprobante de Liquidación' },
  '09': { documento: 'DOCUMENTO CONTABLE DE LIQUIDACIÓN', nombre: 'Documento Contable de Liquidación' },
  '11': { documento: 'FACTURA DE EXPORTACIÓN', nombre: 'Factura de Exportación' },
  '14': { documento: 'FACTURA DE SUJETO EXCLUIDO', nombre: 'Factura de Sujeto Excluido' },
  '15': { documento: 'COMPROBANTE DE DONACIÓN', nombre: 'Comprobante de Donación' },
  '17': { documento: 'EVENTO DE OPERACIONES ESPECIALES', nombre: 'Evento de Operaciones Especiales' },
  '18': { documento: 'EVENTO DE RETORNO', nombre: 'Evento de Retorno' },
}
