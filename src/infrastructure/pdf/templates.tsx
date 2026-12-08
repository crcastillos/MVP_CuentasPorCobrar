import type { DteCuerpoItem, DteDocument } from '../../domain/documents/dte'
import { decimals, money, orDash } from '../../shared/format'
import { nombreUnidadMedida } from '../catalogs/dteLabels'
import type { TableColumn, TotalsRow } from './shared/GridTable'
import { FiscalDocument, toTotalsRows, type DtePdfVariant, type FiscalDocumentProps } from './FiscalDocument'

type TotalsSpec = { labelWidth: number; wideLabelWidth: number; valueWidths: number[] }

const ivaLabel = (doc: DteDocument) =>
  doc.resumen.tributos?.[0]?.descripcion ? `${doc.resumen.tributos[0].descripcion}:` : 'Impuesto al Valor Agregado 13%:'

const ivaValor = (doc: DteDocument) => doc.resumen.tributos?.[0]?.valor ?? 0

const buildRows = (
  spec: TotalsSpec,
  rows: Array<{ label: string; values: number[]; multi?: boolean }>,
): TotalsRow[] =>
  toTotalsRows(
    rows.map((row) => ({
      label: row.label,
      values: row.values.map((value) => money(value)),
      labelWidth: row.multi ? spec.labelWidth : spec.wideLabelWidth,
      valueWidths: row.multi ? spec.valueWidths : [spec.valueWidths[spec.valueWidths.length - 1]],
    })),
  )

const observacionesDe = (doc: DteDocument) =>
  orDash(doc.resumen.observaciones ?? doc.extension?.observaciones ?? null)

const condicionClasica: FiscalDocumentProps['condicionLabel'] = (code) =>
  ({ 1: 'CONTADO', 2: 'CRÉDITO', 3: 'OTROS' })[Number(code ?? 0)] ?? '-'

const condicionModerna: FiscalDocumentProps['condicionLabel'] = (code) =>
  ({ 1: 'Contado', 2: 'A crédito', 3: 'Otro' })[Number(code ?? 0)] ?? '-'

const itemBase = (item: DteCuerpoItem) => ({
  n: String(item.numItem ?? ''),
  cant: decimals(item.cantidad, 2),
  uni: nombreUnidadMedida(item.uniMedida) ?? orDash(item.uniMedida),
  desc: orDash(item.descripcion),
  precio: money(item.precioUni),
  descu: money(item.montoDescu),
  otros: money(item.noGravado),
  nosuj: money(item.ventaNoSuj),
  exenta: money(item.ventaExenta),
  gravada: money(item.ventaGravada),
})

/* ------------------------------------------------------------------ */
/* DTE-03 · Comprobante de Crédito Fiscal · versión 3                  */
/* ------------------------------------------------------------------ */

const columns03v3: TableColumn[] = [
  { key: 'n', label: 'N°', width: 30, align: 'center' },
  { key: 'cant', label: 'Cantidad', width: 30, align: 'right' },
  { key: 'uni', label: 'Unidad', width: 30, align: 'left' },
  { key: 'desc', label: 'Descripción', width: 175, align: 'left' },
  { key: 'precio', label: 'Precio\nUnitario', width: 40, align: 'right' },
  { key: 'descu', label: 'Descuento\npor ítem', width: 40, align: 'right' },
  { key: 'otros', label: 'Otros montos no\nafectos', width: 80, align: 'right' },
  { key: 'nosuj', label: 'Ventas No\nSujetas', width: 40, align: 'right' },
  { key: 'exenta', label: 'Ventas\nExentas', width: 40, align: 'right' },
  { key: 'gravada', label: 'Ventas\nGravadas', width: 40, align: 'right' },
]

export function ComprobanteCreditoFiscalV3({ document, qrDataUrl, variant }: { document: DteDocument; qrDataUrl: string; variant?: DtePdfVariant }) {
  const resumen = document.resumen
  const spec: TotalsSpec = { labelWidth: 160, wideLabelWidth: 240, valueWidths: [40, 40, 40] }

  const totals = buildRows(
    spec,
    [
      { label: 'Suma de Ventas:', values: [resumen.totalNoSuj ?? 0, resumen.totalExenta ?? 0, resumen.totalGravada ?? 0], multi: true },
      { label: 'Suma Total de Operaciones:', values: [resumen.subTotalVentas ?? 0] },
      { label: 'Monto global Desc., Rebajas y otros a ventas no sujetas:', values: [resumen.descuNoSuj ?? 0] },
      { label: 'Monto global Desc., Rebajas y otros a ventas Exentas:', values: [resumen.descuExenta ?? 0] },
      { label: 'Monto global Desc., Rebajas y otros a ventas gravadas:', values: [resumen.descuGravada ?? 0] },
      { label: ivaLabel(document), values: [ivaValor(document)] },
      { label: 'Sub-Total:', values: [resumen.subTotal ?? 0] },
      { label: 'IVA Percibido:', values: [resumen.ivaPerci1 ?? 0] },
      { label: 'IVA Retenido:', values: [resumen.ivaRete1 ?? 0] },
      { label: 'Monto Total de la Operación:', values: [resumen.montoTotalOperacion] },
      { label: 'Total  Otros montos no afectos:', values: [resumen.totalNoGravado ?? 0] },
      { label: 'Total a Pagar:', values: [resumen.totalPagar] },
    ],
  )

  return (
    <FiscalDocument
      document={document}
      qrDataUrl={qrDataUrl}
      layout={variant}
      title="COMPROBANTE DE CRÉDITO FISCAL"
      headerVariant="classic"
      party={{
        nombreLabel: 'Nombre o razón social:',
        nitLabel: 'NIT:',
        telefonoLabel: 'Número de teléfono:',
        establecimientoLabel: 'Tipo de establecimiento:',
        emisorMinHeight: 127,
        receptorMinHeight: 115,
      }}
      order={['otros', 'terceros', 'relacionados']}
      tercerosTitle="VENTA A CUENTA DE TERCEROS"
      tercerosNombreLabel={'Nombre, denominación o\nrazón social:'}
      tercerosTwoLines
      showOtros
      items={{ columns: columns03v3, headerHeight: 20, minRowHeight: 12, headerSize: 7, cellPaddingY: 1.9, map: itemBase }}
      buildTotals={() => totals}
      footer={{
        height: 45,
        letrasTop: 4.6,
        letrasLabelLeft: 9,
        letrasLabelWidth: 100,
        letrasValueLeft: 113,
        letrasValueWidth: 410,
        condicionTop: 19.6,
        condicionLabelLeft: 9,
        condicionLabelWidth: 100,
        condicionValueLeft: 113,
        observacionesTop: 34.6,
        observacionesLabelLeft: 9,
        observacionesLabelWidth: 100,
        observacionesValueLeft: 113,
        observacionesValueWidth: 410,
      }}
      condicionLabel={condicionClasica}
      observaciones={observacionesDe(document)}
      showResponsables
      gaps={{ terceros: 4, relacionados: 7, items: 1 }}
      tercerosTitleGap={0.5}
      totalsMarginTop={4}
    />
  )
}

/* ------------------------------------------------------------------ */
/* DTE-03 · Comprobante de Crédito Fiscal · versión 4                  */
/* ------------------------------------------------------------------ */

const columns03v4: TableColumn[] = [
  { key: 'n', label: 'N°', width: 25, align: 'center' },
  { key: 'cant', label: 'Cantidad', width: 35, align: 'right' },
  { key: 'uni', label: 'Unidad', width: 30, align: 'left' },
  { key: 'cod', label: 'Código', width: 50, align: 'left' },
  { key: 'desc', label: 'Descripción', width: 135, align: 'left' },
  { key: 'precio', label: 'Precio\nUnitario', width: 45, align: 'right' },
  { key: 'descu', label: 'Descuento\npor ítem', width: 40, align: 'right' },
  { key: 'otros', label: 'Otros montos\nno afectos', width: 51, align: 'right' },
  { key: 'nosuj', label: 'Ventas No\nSujetas', width: 40, align: 'right' },
  { key: 'exenta', label: 'Ventas\nExentas', width: 44, align: 'right' },
  { key: 'gravada', label: 'Ventas\nGravadas', width: 50, align: 'right' },
]

export function ComprobanteCreditoFiscalV4({ document, qrDataUrl, variant }: { document: DteDocument; qrDataUrl: string; variant?: DtePdfVariant }) {
  const resumen = document.resumen
  const spec: TotalsSpec = { labelWidth: 91, wideLabelWidth: 175, valueWidths: [40, 44, 50] }

  const totals = buildRows(
    spec,
    [
      { label: 'Suma de Ventas:', values: [resumen.totalNoSuj ?? 0, resumen.totalExenta ?? 0, resumen.totalGravada ?? 0], multi: true },
      { label: 'Suma Total de Operaciones:', values: [resumen.subTotalVentas ?? 0] },
      { label: 'Descuento global a ventas no sujetas:', values: [resumen.descuNoSuj ?? 0] },
      { label: 'Descuento global a ventas exentas:', values: [resumen.descuExenta ?? 0] },
      { label: 'Descuento global a ventas gravadas:', values: [resumen.descuGravada ?? 0] },
      { label: ivaLabel(document), values: [ivaValor(document)] },
      { label: 'Sub-Total:', values: [resumen.subTotal ?? 0] },
      { label: 'IVA Percibido:', values: [resumen.ivaPerci ?? 0] },
      { label: 'IVA Retenido:', values: [resumen.ivaRete ?? 0] },
      { label: 'Monto Total de la Operación:', values: [resumen.montoTotalOperacion] },
      { label: 'Total  Otros montos no afectos:', values: [resumen.totalNoGravado ?? 0] },
      { label: 'Total a Pagar:', values: [resumen.totalPagar] },
    ],
  )

  return (
    <FiscalDocument
      document={document}
      qrDataUrl={qrDataUrl}
      layout={variant}
      title="COMPROBANTE DE CRÉDITO FISCAL"
      headerVariant="compact"
      party={{
        nombreLabel: 'Nombre:',
        nitLabel: 'NIT:',
        telefonoLabel: 'Teléfono:',
        emisorMinHeight: 129,
        receptorMinHeight: 124,
      }}
      order={['terceros', 'relacionados', 'otros']}
      tercerosTitle="VENTA POR CUENTA DE TERCEROS"
      tercerosNombreLabel="Nombre del Tercero :"
      showOtros
      items={{
        columns: columns03v4,
        headerHeight: 17,
        minRowHeight: 10,
        headerSize: 7,
        cellPaddingY: 0.9,
        map: (item) => ({ ...itemBase(item), cod: orDash(item.codigo) }),
      }}
      buildTotals={() => totals}
      footer={{
        height: 36,
        letrasTop: 1.5,
        letrasLabelLeft: 9.3,
        letrasLabelWidth: 51.4,
        letrasValueLeft: 72,
        letrasValueWidth: 205,
        condicionTop: 1.5,
        condicionLabelLeft: 294.6,
        condicionLabelWidth: 85,
        condicionValueLeft: 383,
        observacionesTop: 23,
        observacionesLabelLeft: 9.7,
        observacionesLabelWidth: 51,
        observacionesValueLeft: 72,
        observacionesValueWidth: 410,
      }}
      condicionLabel={condicionModerna}
      observaciones={observacionesDe(document)}
      gaps={{ terceros: 3, relacionados: 5, otros: 4, items: 4 }}
      tercerosTitleGap={6.6}
      tableGap={4}
    />
  )
}

/* ------------------------------------------------------------------ */
/* DTE-01 · Factura · versión 2                                        */
/* ------------------------------------------------------------------ */

const columns01: TableColumn[] = [
  { key: 'n', label: 'N°', width: 25, align: 'center' },
  { key: 'cant', label: 'Cantidad', width: 35, align: 'right' },
  { key: 'uni', label: 'Unidad', width: 30, align: 'left' },
  { key: 'cod', label: 'Código', width: 50, align: 'left' },
  { key: 'desc', label: 'Descripción', width: 125, align: 'left' },
  { key: 'precio', label: 'Precio\nUnitario', width: 40, align: 'right' },
  { key: 'descu', label: 'Descuento\npor ítem', width: 40, align: 'right' },
  { key: 'otros', label: 'Otros Montos\nNo Afectos', width: 45, align: 'right', headerSize: 6 },
  { key: 'nosuj', label: 'Ventas No\nSujetas', width: 50, align: 'right' },
  { key: 'exenta', label: 'Ventas Exentas', width: 50, align: 'right' },
  { key: 'gravada', label: 'Ventas Gravadas', width: 55, align: 'right' },
]

export function FacturaV2({ document, qrDataUrl, variant }: { document: DteDocument; qrDataUrl: string; variant?: DtePdfVariant }) {
  const resumen = document.resumen
  const spec: TotalsSpec = { labelWidth: 85, wideLabelWidth: 185, valueWidths: [50, 50, 55] }

  const totals = buildRows(
    spec,
    [
      { label: 'Suma de Ventas:', values: [resumen.totalNoSuj ?? 0, resumen.totalExenta ?? 0, resumen.totalGravada ?? 0], multi: true },
      { label: 'Sumatoria de ventas:', values: [resumen.subTotalVentas ?? 0] },
      { label: 'Descuento global a ventas no sujetas:', values: [resumen.descuNoSuj ?? 0] },
      { label: 'Descuento global a ventas exentas:', values: [resumen.descuExenta ?? 0] },
      { label: 'Descuento global a ventas gravadas:', values: [resumen.descuGravada ?? 0] },
      { label: 'Sub-Total:', values: [resumen.subTotal ?? 0] },
      { label: 'IVA Retenido', values: [resumen.ivaRete ?? 0] },
      { label: 'Monto Total de la Operación:', values: [resumen.montoTotalOperacion] },
      { label: 'Total Otros Montos No Afectos:', values: [resumen.totalNoGravado ?? 0] },
      { label: 'Total a Pagar:', values: [resumen.totalPagar] },
    ],
  )

  return (
    <FiscalDocument
      document={document}
      qrDataUrl={qrDataUrl}
      layout={variant}
      title="FACTURA"
      headerVariant="classic"
      party={{
        nombreLabel: 'Nombre:',
        nitLabel: 'NIT:',
        telefonoLabel: 'Teléfono:',
        emisorMinHeight: 135,
        receptorMinHeight: 124,
      }}
      order={['terceros', 'relacionados', 'otros']}
      tercerosTitle="VENTA POR CUENTA DE TERCEROS"
      tercerosNombreLabel="Nombre del Tercero :"
      showOtros
      items={{
        columns: columns01,
        headerHeight: 17,
        minRowHeight: 10,
        headerSize: 7,
        cellPaddingY: 0.9,
        map: (item) => ({ ...itemBase(item), cod: orDash(item.codigo) }),
      }}
      buildTotals={() => totals}
      footer={{
        height: 37,
        letrasTop: 1.5,
        letrasLabelLeft: 59.6,
        letrasLabelWidth: 49.4,
        letrasValueLeft: 113,
        letrasValueWidth: 150,
        condicionTop: 1.5,
        condicionLabelLeft: 272,
        condicionLabelWidth: 84.4,
        condicionValueLeft: 372,
        observacionesTop: 25,
        observacionesLabelLeft: 60.4,
        observacionesLabelWidth: 48.6,
        observacionesValueLeft: 113,
        observacionesValueWidth: 410,
      }}
      condicionLabel={condicionModerna}
      observaciones={observacionesDe(document)}
      gaps={{ terceros: 3, relacionados: 5, otros: 4, items: 0 }}
      tercerosTitleGap={4.6}
      tableGap={4}
      totalsMarginTop={1}
    />
  )
}

/* ------------------------------------------------------------------ */
/* DTE-05 · Nota de Crédito · versión 4                                */
/* ------------------------------------------------------------------ */

const columns05: TableColumn[] = [
  { key: 'n', label: 'N°', width: 19, align: 'center' },
  { key: 'ndoc', label: 'N° de Doc.\nRelacionado', width: 54, align: 'center' },
  { key: 'ivap', label: 'IVA\nPercibido', width: 35, align: 'right' },
  { key: 'ivar', label: 'IVA\nRetenido', width: 35, align: 'right' },
  { key: 'cant', label: 'Cantidad', width: 45, align: 'right' },
  { key: 'uni', label: 'Unidad', width: 30, align: 'left' },
  { key: 'cod', label: 'Código', width: 42, align: 'center' },
  { key: 'desc', label: 'Descripción', width: 70, align: 'left' },
  { key: 'precio', label: 'Precio\nUnitario', width: 35, align: 'right' },
  { key: 'descu', label: 'Descuento\npor ítem', width: 38, align: 'right' },
  { key: 'otros', label: 'Otros\nMontos no\nAfectos', width: 35, align: 'right' },
  { key: 'nosuj', label: 'Ventas No\nSujetas', width: 35, align: 'right' },
  { key: 'exenta', label: 'Ventas\nExentas', width: 35, align: 'right' },
  { key: 'gravada', label: 'Ventas\nGravadas', width: 35, align: 'right' },
]

export function NotaCreditoV4({ document, qrDataUrl, variant }: { document: DteDocument; qrDataUrl: string; variant?: DtePdfVariant }) {
  const resumen = document.resumen
  const spec: TotalsSpec = { labelWidth: 73, wideLabelWidth: 178, valueWidths: [35, 35, 35, 35] }

  const rows = [resumen.totalNoSuj ?? 0, resumen.totalExenta ?? 0, resumen.totalNoGravado ?? 0, resumen.totalGravada ?? 0]
  const totals = buildRows(
    spec,
    [
      { label: 'Suma de Ventas:', values: rows, multi: true },
      { label: 'Suma Total de Operaciones:', values: [resumen.subTotalVentas ?? 0] },
      { label: ivaLabel(document), values: [ivaValor(document)] },
      { label: 'Monto Total de la Operación:', values: [resumen.montoTotalOperacion] },
      { label: 'Total IVA Percibido:', values: [resumen.ivaPerci ?? 0] },
      { label: 'Total IVA Retenido:', values: [resumen.ivaRete ?? 0] },
      { label: 'Total Otros Montos no Afectos:', values: [resumen.totalNoGravado ?? 0] },
      { label: 'Total a pagar:', values: [resumen.totalPagar] },
    ],
  )

  return (
    <FiscalDocument
      document={document}
      qrDataUrl={qrDataUrl}
      layout={variant}
      title="NOTA DE CRÉDITO"
      headerVariant="compact"
      party={{
        nombreLabel: 'Nombre:',
        nitLabel: 'NIT:',
        telefonoLabel: 'Teléfono:',
        emisorMinHeight: 129,
        receptorMinHeight: 116,
      }}
      order={['terceros', 'relacionados']}
      tercerosTitle="VENTA POR CUENTA DE TERCEROS"
      tercerosNombreLabel="Nombre del Tercero :"
      showOtros={false}
      items={{
        columns: columns05,
        headerHeight: 32,
        minRowHeight: 12,
        headerSize: 6,
        cellPaddingY: 0.5,
        map: (item) => ({
          n: String(item.numItem ?? ''),
          ndoc: orDash(item.numeroDocumento),
          ivap: money(item.ivaPerci),
          ivar: money(item.ivaRete),
          cant: decimals(item.cantidad, 1),
          uni: nombreUnidadMedida(item.uniMedida) ?? orDash(item.uniMedida),
          cod: orDash(item.codigo),
          desc: orDash(item.descripcion),
          precio: decimals(item.precioUni, 1),
          descu: money(item.montoDescu),
          otros: money(item.noGravado),
          nosuj: money(item.ventaNoSuj),
          exenta: money(item.ventaExenta),
          gravada: money(item.ventaGravada),
        }),
      }}
      buildTotals={() => totals}
      footer={{
        height: 30,
        letrasTop: 2.5,
        letrasLabelLeft: 8.6,
        letrasLabelWidth: 49.4,
        letrasValueLeft: 62,
        letrasValueWidth: 210,
        condicionTop: 2.5,
        condicionLabelLeft: 283.6,
        condicionLabelWidth: 84.4,
        condicionValueLeft: 372,
        observacionesTop: 19.5,
        observacionesLabelLeft: 9.4,
        observacionesLabelWidth: 48.6,
        observacionesValueLeft: 62,
        observacionesValueWidth: 440,
      }}
      condicionLabel={condicionModerna}
      observaciones={observacionesDe(document)}
      gaps={{ terceros: 3, relacionados: 5, items: 9 }}
      tercerosTitleGap={2.6}
      tableGap={4}
      totalsMarginTop={1}
    />
  )
}
