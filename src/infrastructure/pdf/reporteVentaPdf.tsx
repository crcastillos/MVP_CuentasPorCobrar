import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import { horaLocalRegistrada, indicarDesfase } from '../../domain/payments/fechaCobro'
import { money } from '../../shared/format'
import type { ReporteVenta } from '../http/reportes'

const azul = '#0F2F63'
const gris = '#43556C'
const borde = '#DDE6F1'
const styles = StyleSheet.create({
  pagina: { paddingHorizontal: 42, paddingTop: 38, paddingBottom: 46, fontFamily: 'Helvetica', fontSize: 9.5, color: '#17283E' },
  encabezado: { position: 'absolute', top: 16, left: 42, right: 42, flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: borde },
  marca: { fontSize: 9, fontFamily: 'Helvetica-Bold', color: azul },
  corte: { fontSize: 7.5, color: gris },
  titulo: { fontSize: 16, lineHeight: 1.05, fontFamily: 'Helvetica-Bold', color: azul, marginBottom: 3 },
  identificacion: { marginBottom: 6, paddingVertical: 5, paddingHorizontal: 7, backgroundColor: '#F2F6FB' },
  identificacionColumnas: { flexDirection: 'row', alignItems: 'flex-start' },
  columnaPrincipal: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingRight: 10 },
  columnaSecundaria: { width: 190 },
  linea: { fontSize: 7.8, lineHeight: 1.2, color: '#17283E', marginTop: 1 },
  datos: { flexDirection: 'row', flexWrap: 'wrap' },
  dato: { width: '50%', paddingRight: 4, fontSize: 7.8, lineHeight: 1.2, color: gris },
  cliente: { fontSize: 10.5, lineHeight: 1.15, fontFamily: 'Helvetica-Bold', marginBottom: 1 },
  subtotal: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: borde, paddingVertical: 2, paddingHorizontal: 8 },
  saldo: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: azul, color: '#FFFFFF', fontFamily: 'Helvetica-Bold', padding: 6, marginTop: 3 },
  nota: { color: gris, fontSize: 7.5, marginTop: 3 },
  seccion: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: azul, marginTop: 8, marginBottom: 3 },
  fila: { flexDirection: 'row' },
  tablaCabecera: { flexDirection: 'row', backgroundColor: azul, color: '#FFFFFF', fontFamily: 'Helvetica-Bold' },
  registro: { borderBottomWidth: 1, borderBottomColor: borde },
  celda: { paddingVertical: 4, paddingHorizontal: 5, fontSize: 8.5, lineHeight: 1.2 },
  comentario: { fontSize: 8, color: gris, paddingHorizontal: 6, paddingBottom: 4 },
  pie: { position: 'absolute', left: 42, right: 42, bottom: 22, paddingTop: 6, borderTopWidth: 1, borderTopColor: borde, flexDirection: 'row', justifyContent: 'space-between', fontSize: 7.5, color: gris },
})

const anchos = ['24%', '30%', '20%', '12%', '14%']
const encabezados = ['Fecha y hora', 'Forma e institución', 'Referencia', 'Estado', 'Importe']
const fecha = (iso: string) => iso.split('-').reverse().join('/')

export function generarReporteVentaPdf(reporte: ReporteVenta): Promise<Blob> {
  const r = reporte.resumen
  const importe = (valor: number) => `${r.moneda === 'USD' ? '$' : `${r.moneda} `}${money(valor)}`
  const totales = [
    ['Total de la venta', r.totalPagar], ['Abonos y pagos vigentes', r.totalCobrado],
    ['Retenciones aplicadas', r.totalRetenido], ['Notas de crédito aplicadas', r.totalNotas],
  ] as const

  return pdf(
    <Document title={`Resumen de venta - ${reporte.numeroControl}`} author="INNOVASAL Finanzas" language="es">
      <Page size="LETTER" style={styles.pagina}>
        <View fixed style={styles.encabezado}>
          <Text style={styles.marca}>INNOVASAL Finanzas</Text>
          <Text style={styles.corte}>Corte {fecha(reporte.fechaCorte)}</Text>
        </View>
        <Text style={styles.titulo}>Resumen de venta</Text>
        <View style={styles.identificacion} wrap={false}>
          <View style={styles.identificacionColumnas}>
            <View style={styles.columnaPrincipal}>
              <Text style={styles.cliente}>{reporte.cliente}</Text>
              <Text style={styles.linea}>Emisor {reporte.emisor}</Text>
              <Text style={styles.linea}>DTE {reporte.numeroControl}</Text>
            </View>
            <View style={styles.columnaSecundaria}>
              <View style={styles.datos}>
                <Text style={styles.dato}>Emisión {fecha(reporte.fechaEmision)}</Text>
                <Text style={styles.dato}>Condición {reporte.condicion}</Text>
                <Text style={styles.dato}>Vence {r.fechaVencimiento ? fecha(r.fechaVencimiento) : 'No aplica'}</Text>
                <Text style={styles.dato}>Estado {reporte.estado}</Text>
              </View>
            </View>
          </View>
        </View>
        <View wrap={false}>
          {totales.map(([etiqueta, valor]) => (
            <View key={etiqueta} style={styles.subtotal}>
              <Text>{etiqueta}</Text><Text>{importe(valor)}</Text>
            </View>
          ))}
          <View style={styles.saldo}><Text>Saldo a la fecha</Text><Text>{importe(r.saldo)}</Text></View>
          {r.retencionFiscal > 0 ? <Text style={styles.nota}>Retención fiscal incluida en el DTE {importe(r.retencionFiscal)}</Text> : null}
        </View>
        <Text style={styles.seccion} minPresenceAhead={40}>Abonos y pagos</Text>
        {reporte.cobros.length === 0 ? <Text>Sin abonos ni pagos registrados.</Text> : (
          <View>
            <View style={styles.tablaCabecera} fixed>
              {encabezados.map((texto, i) => (
                <Text key={texto} style={[styles.celda, { width: anchos[i], textAlign: i === 4 ? 'right' : 'left' }]}>{texto}</Text>
              ))}
            </View>
            {reporte.cobros.map((c, index) => {
              const local = horaLocalRegistrada(c.fechaUtc, c.desfaseMinutos)
              const celdas = [
                `${fecha(local.slice(0, 10))} ${local.slice(11)}\nUTC${indicarDesfase(c.desfaseMinutos)}`,
                [c.otroMedio ?? c.forma, c.banco].filter(Boolean).join('\n'),
                c.referencia ?? '', c.anulado ? 'Anulado' : 'Vigente', importe(c.importe),
              ]
              return <View key={c.id} wrap={false} style={[styles.registro, { backgroundColor: index % 2 ? '#F5F8FC' : '#FFFFFF' }]}>
                <View style={styles.fila}>
                  {celdas.map((texto, i) => (
                    <Text key={i} style={[styles.celda, { width: anchos[i], textAlign: i === 4 ? 'right' : 'left' }]}>{texto}</Text>
                  ))}
                </View>
                {c.comentario ? <Text style={styles.comentario}>{c.comentario}</Text> : null}
              </View>
            })}
          </View>
        )}
        <View fixed style={styles.pie}>
          <Text>{reporte.numeroControl}</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>,
  ).toBlob()
}
