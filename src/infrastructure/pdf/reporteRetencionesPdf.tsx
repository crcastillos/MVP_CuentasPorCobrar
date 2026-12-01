import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import { money } from '../../shared/format'
import type { ReporteRetenciones } from '../http/reportes'

const navy = '#0F2F63'
const slate = '#43556C'
const line = '#DDE6F1'

const styles = StyleSheet.create({
  page: { paddingHorizontal: 36, paddingTop: 66, paddingBottom: 48, fontFamily: 'Helvetica', fontSize: 9, color: '#17283E' },
  top: { position: 'absolute', top: 26, left: 36, right: 36, flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: line, paddingBottom: 9, color: slate },
  brand: { fontFamily: 'Helvetica-Bold', fontSize: 12, color: navy },
  title: { fontFamily: 'Helvetica-Bold', fontSize: 22, color: navy, marginBottom: 5 },
  period: { fontFamily: 'Helvetica-Bold', fontSize: 11, color: navy },
  note: { marginTop: 5, fontSize: 8.5, lineHeight: 1.35, color: slate },
  overview: { marginVertical: 10, padding: 9, backgroundColor: '#EAF2FB' },
  heading: { fontFamily: 'Helvetica-Bold', fontSize: 11, color: navy },
  totals: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 5 },
  total: { fontFamily: 'Helvetica-Bold', color: navy, fontSize: 11 },
  tableHead: { backgroundColor: navy, color: '#FFFFFF', fontFamily: 'Helvetica-Bold' },
  row: { flexDirection: 'row', borderBottomColor: line, borderBottomWidth: 1 },
  alternate: { backgroundColor: '#F5F8FC' },
  cell: { paddingHorizontal: 5, paddingVertical: 6, fontSize: 8.5, lineHeight: 1.3 },
  footer: { position: 'absolute', left: 36, right: 36, bottom: 22, borderTopWidth: 1, borderTopColor: line, paddingTop: 8, color: slate, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8 },
})

const titulo = 'DTE con retenciones de renta'
const columnas = [
  ['Emisión', '9%'],
  ['Número de control', '21%'],
  ['Cliente', '19%'],
  ['NIT del cliente', '12%'],
  ['NRC del cliente', '9%'],
  ['Declarada en DTE', '10%'],
  ['Por ítems', '9%'],
  ['Total retenido', '11%'],
] as const

const fecha = (iso: string) => iso.split('-').reverse().join('/')
const importe = (valor: number, moneda: string) => `${moneda === 'USD' ? '$' : `${moneda} `}${money(valor)}`

export function generarReporteRetencionesPdf(reporte: ReporteRetenciones): Promise<Blob> {
  const { filtros } = reporte
  return pdf(
    <Document title={titulo} author="INNOVASAL Finanzas" language="es">
      <Page size="LETTER" orientation="landscape" style={styles.page}>
        <View fixed style={styles.top}>
          <Text style={styles.brand}>INNOVASAL Finanzas</Text>
          <Text>Corte {fecha(reporte.fechaCorte)}</Text>
        </View>
        <Text style={styles.title}>{titulo}</Text>
        <Text style={styles.period}>{fecha(filtros.desde)} a {fecha(filtros.hasta)} · {reporte.ambiente}</Text>
        <Text style={styles.note}>
          Emisor {filtros.emisor ?? 'todos'} · Cliente {filtros.cliente ?? 'todos'} · DTE {filtros.numeroControl ?? 'todos'}
        </Text>
        <Text style={styles.note}>{reporte.alcance}</Text>
        <View wrap={false} style={styles.overview}>
          <Text style={styles.heading}>Total retenido del período · {reporte.documentos.length} DTE</Text>
          {reporte.totales.map((total) => (
            <View key={total.moneda} style={styles.totals}>
              <Text>{total.moneda}</Text>
              <Text>Declarada en DTE {importe(total.declaradaDte, total.moneda)}</Text>
              <Text>Por ítems {importe(total.porItems, total.moneda)}</Text>
              <Text style={styles.total}>{importe(total.totalRetenido, total.moneda)}</Text>
            </View>
          ))}
        </View>
        {reporte.documentos.length === 0 ? <Text>No hay DTE con retención para los filtros consultados.</Text> : (
          <View>
            <View fixed style={[styles.row, styles.tableHead]}>
              {columnas.map(([etiqueta, width], indice) => (
                <Text key={etiqueta} style={[styles.cell, { width, textAlign: indice >= 5 ? 'right' : 'left' }]}>{etiqueta}</Text>
              ))}
            </View>
            {reporte.documentos.map((dte, indice) => {
              const celdas = [
                fecha(dte.fechaEmision), dte.numeroControl, dte.cliente, dte.nit ?? 'No consta', dte.nrc ?? 'No consta',
                importe(dte.declaradaDte, dte.moneda), importe(dte.porItems, dte.moneda), importe(dte.totalRetenido, dte.moneda),
              ]
              return (
                <View wrap={false} key={dte.documentoId} style={indice % 2 === 0 ? styles.row : [styles.row, styles.alternate]}>
                  {celdas.map((celda, posicion) => (
                    <Text key={posicion} style={[styles.cell, {
                      width: columnas[posicion][1], textAlign: posicion >= 5 ? 'right' : 'left',
                      fontFamily: posicion === 7 ? 'Helvetica-Bold' : 'Helvetica',
                    }]}>{celda}</Text>
                  ))}
                </View>
              )
            })}
          </View>
        )}
        <View fixed style={styles.footer}>
          <Text>{titulo}</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>,
  ).toBlob()
}
