import { Document, View } from '@react-pdf/renderer'
import type { ReactNode } from 'react'
import type { DteCuerpoItem, DteDocument } from '../../domain/documents/dte'
import { DocumentHeader } from './shared/DocumentHeader'
import { FiscalFooter, ResponsablesBox, type FooterLayout } from './shared/Footer'
import { PageShell } from './shared/PageShell'
import { emisorFields, PartySection, receptorFields } from './shared/PartySection'
import { OtherDocsSection, RelatedDocsSection, TercerosSection, type OtherDocumentRow } from './shared/Sections'
import { GridTable, TotalsTable, type TableColumn, type TotalsRow } from './shared/GridTable'
import { documentoIdentificacion, orDash } from '../../shared/format'
import { nombreTipoEstablecimiento, TIPO_DTE_LABELS } from '../catalogs/dteLabels'

export type SectionName = 'terceros' | 'relacionados' | 'otros'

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
}

export function FiscalDocument({
  document,
  qrDataUrl,
  title,
  headerVariant,
  party,
  order,
  tercerosTitle,
  tercerosNombreLabel,
  tercerosTwoLines,
  showOtros,
  items,
  buildTotals,
  footer,
  condicionLabel,
  observaciones,
  showResponsables,
  gaps,
  tercerosTitleGap,
  totalsMarginTop = 0,
  tableGap,
}: FiscalDocumentProps) {
  const { identificacion, emisor, receptor, resumen } = document
  const documento = documentoIdentificacion(receptor)

  const emisorParty = emisorFields(
    emisor,
    { nombre: party.nombreLabel, nit: party.nitLabel, establecimiento: party.establecimientoLabel },
    nombreTipoEstablecimiento(emisor.tipoEstablecimiento),
  )
  const receptorParty = receptorFields(receptor, {
    nombreLabel: party.nombreLabel,
    telefonoLabel: party.telefonoLabel,
    documento: receptor.nit ? null : documento,
  })

  const relacionados = (document.documentoRelacionado ?? []).map((related) => ({
    tipo: TIPO_DTE_LABELS[related.tipoDocumento]?.nombre ?? related.tipoDocumento,
    numero: related.numeroDocumento,
    fecha: related.fechaEmision,
  }))

  const otros: OtherDocumentRow[] = (document.otrosDocumentos ?? []).map((other) => ({
    identificacion: orDash(other.descDocumento),
    descripcion: orDash(other.detalleDocumento),
  }))

  const itemRows = document.cuerpoDocumento.map((item) => items.map(item))

  const sections: Record<SectionName, ReactNode> = {
    terceros: (
      <TercerosSection
        key="terceros"
        title={tercerosTitle}
        nit={orDash(document.ventaTercero?.nit)}
        nombre={orDash(document.ventaTercero?.nombre)}
        nombreLabel={tercerosNombreLabel}
        nameLabelTwoLines={tercerosTwoLines}
        marginTop={gaps?.terceros ?? 3}
        titleGap={tercerosTitleGap}
      />
    ),
    relacionados: <RelatedDocsSection key="relacionados" rows={relacionados} marginTop={gaps?.relacionados ?? 5} tableGap={tableGap} />,
    otros: <OtherDocsSection key="otros" rows={otros} marginTop={gaps?.otros ?? 4} tableGap={tableGap} />,
  }

  return (
    <Document title={`${title} ${identificacion.numeroControl}`} author={emisor.nombre} creator="INNOVASAL Finanzas">
      <PageShell
        version={identificacion.version}
        contentTop={139}
        header={
          <DocumentHeader
            identificacion={identificacion}
            documentTitle={title}
            qrDataUrl={qrDataUrl}
            selloRecibido={document.selloRecibido}
            variant={headerVariant}
          />
        }
      >
        <PartySection
          left={{ title: 'EMISOR', fields: emisorParty, minHeight: party.emisorMinHeight }}
          right={{ title: 'RECEPTOR', fields: receptorParty, minHeight: party.receptorMinHeight }}
        />

        {order.map((name) => (name === 'otros' && !showOtros ? null : sections[name]))}

        <View style={{ marginTop: gaps?.items ?? 3 }}>
          <GridTable
            columns={items.columns}
            rows={itemRows}
            headerHeight={items.headerHeight}
            minRowHeight={items.minRowHeight}
            headerSize={items.headerSize}
            cellPaddingY={items.cellPaddingY}
          />
        </View>

        <View style={{ alignItems: 'flex-end', marginTop: totalsMarginTop }}>
          <TotalsTable rows={buildTotals(document)} />
        </View>

        <FiscalFooter
          layout={footer}
          letras={resumen.totalLetras}
          condicion={condicionLabel(resumen.condicionOperacion)}
          observaciones={observaciones}
          marginTop={4}
        />

        {showResponsables ? (
          <ResponsablesBox
            emisorNombre={orDash(document.extension?.nombEntrega)}
            emisorDocumento={orDash(document.extension?.docuEntrega)}
            receptorNombre={orDash(document.extension?.nombRecibe)}
            receptorDocumento={orDash(document.extension?.docuRecibe)}
          />
        ) : null}
      </PageShell>
    </Document>
  )
}

export function toTotalsRows(
  rows: Array<{ label: string; values: string[]; labelWidth: number; valueWidths: number[] }>,
): TotalsRow[] {
  return rows.map((row) => ({
    label: row.label,
    labelWidth: row.labelWidth,
    values: row.values.map((text, index) => ({ text, width: row.valueWidths[index] ?? 40 })),
  }))
}
