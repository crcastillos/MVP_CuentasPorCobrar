import type { DteTemplateInfo } from '../../domain/documents/dte'

export interface TemplateDefinition extends DteTemplateInfo {
  layout: string
}

export const TEMPLATES: TemplateDefinition[] = [
  {
    tipoDte: '01',
    version: 2,
    name: 'Factura',
    shortName: 'DTE-01',
    layout: 'Representación gráfica Ver. 2',
  },
  {
    tipoDte: '03',
    version: 3,
    name: 'Comprobante de Crédito Fiscal',
    shortName: 'DTE-03',
    layout: 'Representación gráfica Ver. 3',
  },
  {
    tipoDte: '03',
    version: 4,
    name: 'Comprobante de Crédito Fiscal',
    shortName: 'DTE-03',
    layout: 'Representación gráfica Ver. 4',
  },
  {
    tipoDte: '05',
    version: 4,
    name: 'Nota de Crédito',
    shortName: 'DTE-05',
    layout: 'Representación gráfica Ver. 4',
  },
]

export function getTemplate(tipoDte: string, version: number): TemplateDefinition | null {
  return TEMPLATES.find((template) => template.tipoDte === tipoDte && template.version === version) ?? null
}
