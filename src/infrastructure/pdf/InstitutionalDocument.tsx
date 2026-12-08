import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import { formatDate, orDash } from '../../shared/format'
import {
  buildOtros, buildPartyFields, buildRelacionados, type FiscalDocumentProps,
} from './fiscalModel'

const MODELO_FACTURACION: Record<number, string> = { 1: 'Previo', 2: 'Diferido' }
const TIPO_TRANSMISION: Record<number, string> = { 1: 'Normal', 2: 'Contingencia' }

const C = {
  navy: '#0f2f63',
  sky: '#0b84c7',
  skySoft: '#e6f2fb',
  ink: '#0b1b33',
  slate: '#64748b',
  mist: '#f1f5fa',
  line: '#e2eaf4',
  white: '#ffffff',
}

const s = StyleSheet.create({
  page: { padding: 30, fontFamily: 'Helvetica', fontSize: 7.2, color: C.ink },
  pageNumber: { position: 'absolute', right: 30, bottom: 14, fontSize: 6.4, color: C.slate },
  top: { flexDirection: 'row', alignItems: 'flex-start' },
  logo: { width: 148, height: 39, objectFit: 'contain' },
  titleBlock: { flex: 1, alignItems: 'flex-end', paddingLeft: 16 },
  overline: { fontSize: 6, color: C.sky, letterSpacing: 1.3, fontFamily: 'Helvetica-Bold' },
  title: { fontSize: 14.5, color: C.navy, fontFamily: 'Helvetica-Bold', marginTop: 2 },
  version: { fontSize: 6.6, marginTop: 2, fontFamily: 'Helvetica-Bold', color: C.navy },
  qr: { width: 50, height: 50, marginLeft: 14 },
  rule: { height: 1.5, backgroundColor: C.navy, marginTop: 8, marginBottom: 8 },
  meta: { backgroundColor: C.mist, borderRadius: 5, padding: 7 },
  metaRow: { flexDirection: 'row', marginBottom: 3 },
  metaItem: { paddingHorizontal: 4 },
  metaLabel: { fontSize: 5.6, color: C.slate, textTransform: 'uppercase', letterSpacing: 0.3 },
  metaValue: { fontSize: 6.6, marginTop: 1.2, fontFamily: 'Helvetica-Bold' },
  metaValueCode: { fontSize: 6.6, marginTop: 1.2, fontFamily: 'Helvetica-Bold', color: C.ink },
  parties: { flexDirection: 'row', marginTop: 9 },
  party: { flex: 1, paddingRight: 10 },
  partyTitle: { fontSize: 6.8, color: C.sky, fontFamily: 'Helvetica-Bold', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 },
  partyDivider: { width: 0.6, backgroundColor: C.line, marginHorizontal: 6 },
  pRow: { flexDirection: 'row', marginBottom: 2.2 },
  pLabel: { width: 72, fontSize: 6.2, color: C.slate, textAlign: 'right', paddingRight: 5 },
  pValue: { flex: 1, fontSize: 6.8 },
  sectionRow: { flexDirection: 'row', marginTop: 9 },
  section: { flex: 1, borderLeftWidth: 2, borderColor: C.skySoft, paddingLeft: 6, marginRight: 7 },
  sectionTitle: { fontSize: 6.1, color: C.navy, fontFamily: 'Helvetica-Bold', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 3 },
  miniLabel: { fontSize: 5.6, color: C.slate, textTransform: 'uppercase' },
  miniValue: { fontSize: 6.4, marginTop: 0.8 },
  itemsHead: { backgroundColor: C.mist, borderBottomWidth: 1, borderColor: C.navy, paddingVertical: 4 },
  itemsCell: { borderBottomWidth: 0.4, borderColor: C.line },
  totalsWrap: { width: 545, flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 },
  totals: { width: 320 },
  totalsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2.2, borderBottomWidth: 0.4, borderColor: C.line },
  totalsLabel: { fontSize: 6.4, color: C.slate },
  totalsValue: { fontSize: 6.7 },
  totalBand: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.skySoft, borderRadius: 4, paddingVertical: 5, paddingHorizontal: 7, marginTop: 3 },
  totalBandLabel: { color: C.navy, fontSize: 7.2, fontFamily: 'Helvetica-Bold' },
  totalBandValue: { color: C.navy, fontSize: 9, fontFamily: 'Helvetica-Bold' },
  footer: { marginTop: 9, borderTopWidth: 0.6, borderColor: C.line, paddingTop: 5, flexDirection: 'row' },
  footerLabel: { fontSize: 5.8, color: C.slate, fontFamily: 'Helvetica-Bold', textTransform: 'uppercase', letterSpacing: 0.3 },
  footerValue: { fontSize: 6.6, marginTop: 1.5 },
  responsables: { marginTop: 6, borderWidth: 0.6, borderColor: C.line, borderRadius: 4, padding: 6 },
  respRow: { flexDirection: 'row', marginBottom: 2 },
  respLabel: { width: 150, fontSize: 6.2, color: C.slate },
  respValue: { flex: 1, fontSize: 6.4 },
})

/** Representación gráfica institucional (propuesta B): misma información, distribución editorial. */
export function InstitutionalDocument(props: FiscalDocumentProps & { logoUrl?: string }) {
  const {
    document, qrDataUrl, title, party, order, tercerosTitle, tercerosNombreLabel,
    showOtros, items, buildTotals, condicionLabel, observaciones, showResponsables,
  } = props
  const logoUrl = props.logoUrl ?? '/logo-innovasal.png'
  const { identificacion, emisor, resumen } = document
  const { emisor: emisorParty, receptor: receptorParty } = buildPartyFields(document, party)
  const relacionados = buildRelacionados(document)
  const otros = buildOtros(document)
  const totales = buildTotals(document)
  const condicion = condicionLabel(resumen.condicionOperacion)
  const fechaHora = `${formatDate(identificacion.fecEmi)} ${identificacion.horEmi}`

  const secciones = {
    terceros: (
      <View key="terceros" style={s.section}>
        <Text style={s.sectionTitle}>{tercerosTitle}</Text>
        <Text style={s.miniLabel}>NIT</Text>
        <Text style={s.miniValue}>{orDash(document.ventaTercero?.nit)}</Text>
        <Text style={[s.miniLabel, { marginTop: 3 }]}>{tercerosNombreLabel.replace(/\n/g, ' ')}</Text>
        <Text style={s.miniValue}>{orDash(document.ventaTercero?.nombre)}</Text>
      </View>
    ),
    relacionados: (
      <View key="relacionados" style={s.section}>
        <Text style={s.sectionTitle}>Documentos relacionados</Text>
        {relacionados.length ? relacionados.map((row) => (
          <View key={row.numero}>
            <Text style={s.miniValue}>{row.tipo}</Text>
            <Text style={s.miniValue}>{row.numero}</Text>
            <Text style={s.miniLabel}>{row.fecha}</Text>
          </View>
        )) : <Text style={s.miniValue}>-</Text>}
      </View>
    ),
    otros: (
      <View key="otros" style={s.section}>
        <Text style={s.sectionTitle}>Otros documentos asociados</Text>
        {otros.length ? otros.map((row) => (
          <View key={row.identificacion}>
            <Text style={s.miniValue}>{row.identificacion}</Text>
            <Text style={s.miniLabel}>{row.descripcion}</Text>
          </View>
        )) : <Text style={s.miniValue}>-</Text>}
      </View>
    ),
  }

  return (
    <Document title={`${title} ${identificacion.numeroControl}`} author={emisor.nombre} creator="INNOVASAL Finanzas">
      <Page size="LETTER" style={s.page}>
        <View style={s.top}>
          <Image src={logoUrl} style={s.logo} />
          <View style={s.titleBlock}>
            <Text style={s.overline}>DOCUMENTO TRIBUTARIO ELECTRÓNICO</Text>
            <Text style={s.title}>{title}</Text>
            <Text style={s.version}>{`Ver. ${identificacion.version}`}</Text>
          </View>
          <Image src={qrDataUrl} style={s.qr} />
        </View>
        <View style={s.rule} />

        <View style={s.meta}>
          <View style={s.metaRow}>
            <View style={[s.metaItem, { flex: 1 }]}>
              <Text style={s.metaLabel}>Código de generación</Text>
              <Text style={s.metaValueCode}>{identificacion.codigoGeneracion}</Text>
            </View>
            <View style={[s.metaItem, { flex: 1 }]}>
              <Text style={s.metaLabel}>Número de control</Text>
              <Text style={s.metaValue}>{identificacion.numeroControl}</Text>
            </View>
          </View>
          <View style={s.metaRow}>
            <View style={[s.metaItem, { flex: 1 }]}>
              <Text style={s.metaLabel}>Sello de recepción</Text>
              <Text style={s.metaValueCode}>{document.selloRecibido ?? ''}</Text>
            </View>
          </View>
          <View style={s.metaRow}>
            <View style={[s.metaItem, { flex: 1 }]}>
              <Text style={s.metaLabel}>Fecha y hora</Text>
              <Text style={s.metaValue}>{fechaHora}</Text>
            </View>
            <View style={[s.metaItem, { flex: 1 }]}>
              <Text style={s.metaLabel}>Modelo / transmisión</Text>
              <Text style={s.metaValue}>
                {MODELO_FACTURACION[identificacion.tipoModelo] ?? '-'} · {TIPO_TRANSMISION[identificacion.tipoOperacion] ?? '-'}
              </Text>
            </View>
          </View>
        </View>

        <View style={s.parties}>
          <View style={s.party}>
            <Text style={s.partyTitle}>Emisor</Text>
            {emisorParty.map((field) => (
              <View key={field.label} style={s.pRow}>
                <Text style={s.pLabel}>{field.label}</Text>
                <Text style={s.pValue}>{field.value}</Text>
              </View>
            ))}
          </View>
          <View style={s.partyDivider} />
          <View style={s.party}>
            <Text style={s.partyTitle}>Receptor</Text>
            {receptorParty.map((field) => (
              <View key={field.label} style={s.pRow}>
                <Text style={s.pLabel}>{field.label}</Text>
                <Text style={s.pValue}>{field.value}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={s.sectionRow}>
          {order.map((name) => (name === 'otros' && !showOtros ? null : secciones[name]))}
        </View>

        <View style={{ marginTop: 9 }}>
          <View style={[s.itemsHead, { flexDirection: 'row' }]}>
            {items.columns.map((column) => (
              <View key={column.key} style={{ width: column.width, paddingHorizontal: 2, justifyContent: 'center' }}>
                <Text style={{ fontSize: column.headerSize ?? items.headerSize, fontFamily: 'Helvetica-Bold', textAlign: column.align ?? 'left', lineHeight: 1.15 }}>
                  {column.label}
                </Text>
              </View>
            ))}
          </View>
          {document.cuerpoDocumento.map((item, index) => {
            const row = items.map(item)
            return (
              <View key={index} style={[s.itemsCell, { flexDirection: 'row', backgroundColor: index % 2 === 1 ? C.mist : C.white }]}>
                {items.columns.map((column) => (
                  <View key={column.key} style={{ width: column.width, paddingHorizontal: 2, paddingVertical: 2.6, justifyContent: 'center' }}>
                    <Text style={{ fontSize: 6.4, textAlign: column.align ?? 'left' }}>{row[column.key] ?? ''}</Text>
                  </View>
                ))}
              </View>
            )
          })}
        </View>

        <View style={s.totalsWrap}>
          <View style={s.totals}>
            {totales.map((row, index) => {
              const total = index === totales.length - 1
              if (total) {
                return (
                  <View key={row.label} style={s.totalBand}>
                    <Text style={s.totalBandLabel}>{row.label}</Text>
                    <Text style={s.totalBandValue}>{row.values.map((value) => value.text).join(' · ')}</Text>
                  </View>
                )
              }
              return (
                <View key={row.label} style={s.totalsRow}>
                  <Text style={s.totalsLabel}>{row.label}</Text>
                  <View style={{ flexDirection: 'row' }}>
                    {row.values.map((value, valueIndex) => (
                      <Text
                        key={valueIndex}
                        style={[s.totalsValue, { width: value.width, textAlign: 'right', paddingHorizontal: 2 }]}
                      >
                        {value.text}
                      </Text>
                    ))}
                  </View>
                </View>
              )
            })}
          </View>
        </View>

        <View style={s.footer}>
          <View style={{ width: '46%', paddingRight: 8 }}>
            <Text style={s.footerLabel}>Valor en letras</Text>
            <Text style={s.footerValue}>{resumen.totalLetras}</Text>
          </View>
          <View style={{ width: '22%', paddingHorizontal: 6 }}>
            <Text style={s.footerLabel}>Condición de la operación</Text>
            <Text style={s.footerValue}>{condicion}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.footerLabel}>Observaciones</Text>
            <Text style={s.footerValue}>{observaciones}</Text>
          </View>
        </View>

        {showResponsables ? (
          <View style={s.responsables}>
            <View style={s.respRow}>
              <Text style={s.respLabel}>Responsable por parte del emisor:</Text>
              <Text style={s.respValue}>{orDash(document.extension?.nombEntrega)} · {orDash(document.extension?.docuEntrega)}</Text>
            </View>
            <View style={s.respRow}>
              <Text style={s.respLabel}>Responsable por parte del receptor:</Text>
              <Text style={s.respValue}>{orDash(document.extension?.nombRecibe)} · {orDash(document.extension?.docuRecibe)}</Text>
            </View>
          </View>
        ) : null}

        <Text
          style={s.pageNumber}
          fixed
          render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
        />
      </Page>
    </Document>
  )
}
