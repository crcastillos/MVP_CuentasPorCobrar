import { Document, View } from '@react-pdf/renderer'
import type { ReactNode } from 'react'
import { orDash } from '../../shared/format'
import { DocumentHeader } from './shared/DocumentHeader'
import { FiscalFooter, ResponsablesBox } from './shared/Footer'
import { PageShell } from './shared/PageShell'
import { PartySection } from './shared/PartySection'
import { OtherDocsSection, RelatedDocsSection, TercerosSection } from './shared/Sections'
import { GridTable, TotalsTable, type TotalsRow } from './shared/GridTable'
import { InstitutionalDocument } from './InstitutionalDocument'
import {
  buildOtros, buildPartyFields, buildRelacionados, type FiscalDocumentProps, type SectionName,
} from './fiscalModel'

export type { DtePdfVariant, FiscalDocumentProps, ItemsConfig, SectionName } from './fiscalModel'

/** Selecciona la distribución de la representación gráfica. */
export function FiscalDocument(props: FiscalDocumentProps) {
  return props.layout === 'institucional'
    ? <InstitutionalDocument {...props} />
    : <StandardFiscalDocument {...props} />
}

function StandardFiscalDocument({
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
  const { identificacion, emisor, resumen } = document
  const { emisor: emisorParty, receptor: receptorParty } = buildPartyFields(document, party)
  const relacionados = buildRelacionados(document)
  const otros = buildOtros(document)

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
