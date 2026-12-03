import type { DteCuerpoItem, DteDocument } from '../../domain/documents/dte'
import { documentoIdentificacion, orDash } from '../../shared/format'
import { nombreTipoEstablecimiento, TIPO_DTE_LABELS } from '../catalogs/dteLabels'
import { emisorFields, receptorFields } from './shared/PartySection'
import type { FooterLayout } from './shared/Footer'
import type { TableColumn, TotalsRow } from './shared/GridTable'

export type SectionName = 'terceros' | 'relacionados' | 'otros'

/** Variantes visuales de la representación gráfica del DTE. */
export type DtePdfVariant = 'estandar' | 'institucional'

export interface ItemsConfig {
  columns: TableColumn[]
  headerHeight: number
  minRowHeight: number
  headerSize: number
  cellPaddingY?: number
  map: (item: DteCuerpoItem) => Record<string, string>
}

export interface FiscalDocumentProps {
  document: DteDocument
  qrDataUrl: string
  title: string
  headerVariant: 'classic' | 'compact'
  party: {
    nombreLabel: string
    nitLabel: string
    telefonoLabel: string
    establecimientoLabel?: string
    emisorMinHeight: number
    receptorMinHeight: number
  }
  order: SectionName[]
  tercerosTitle: string
  tercerosNombreLabel: string
  tercerosTwoLines?: boolean
  showOtros: boolean
  items: ItemsConfig
  buildTotals: (document: DteDocument) => TotalsRow[]
  footer: FooterLayout
  condicionLabel: (code?: number) => string
  observaciones: string
  showResponsables?: boolean
  gaps?: Partial<Record<SectionName | 'items', number>>
  tercerosTitleGap?: number
  totalsMarginTop?: number
  tableGap?: number
  layout?: DtePdfVariant
}

/** Campos de emisor y receptor con las etiquetas propias de cada tipo de DTE. */
export function buildPartyFields(document: DteDocument, party: FiscalDocumentProps['party']) {
  const documento = documentoIdentificacion(document.receptor)
  return {
    emisor: emisorFields(
      document.emisor,
      { nombre: party.nombreLabel, nit: party.nitLabel, establecimiento: party.establecimientoLabel },
      nombreTipoEstablecimiento(document.emisor.tipoEstablecimiento),
    ),
    receptor: receptorFields(document.receptor, {
      nombreLabel: party.nombreLabel,
      telefonoLabel: party.telefonoLabel,
      documento: document.receptor.nit ? null : documento,
    }),
  }
}

export function buildRelacionados(document: DteDocument) {
  return (document.documentoRelacionado ?? []).map((related) => ({
    tipo: TIPO_DTE_LABELS[related.tipoDocumento]?.nombre ?? related.tipoDocumento,
    numero: related.numeroDocumento,
    fecha: related.fechaEmision,
  }))
}

export function buildOtros(document: DteDocument) {
  return (document.otrosDocumentos ?? []).map((other) => ({
    identificacion: orDash(other.descDocumento),
    descripcion: orDash(other.detalleDocumento),
  }))
}
