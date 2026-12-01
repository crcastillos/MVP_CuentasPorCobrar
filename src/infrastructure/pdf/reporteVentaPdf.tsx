import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import { horaLocalRegistrada, indicarDesfase } from '../../domain/payments/fechaCobro'
import { money } from '../../shared/format'
import type { ReporteVenta } from '../http/reportes'

const azul = '#0F2F63'
const gris = '#43556C'
const borde = '#DDE6F1'
const styles = StyleSheet.create({
  pagina: { paddingHorizontal: 42, paddingTop: 78, paddingBottom: 56, fontFamily: 'Helvetica', fontSize: 10, color: '#17283E' },
  encabezado: { position: 'absolute', top: 32, left: 42, right: 42, flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: borde },
  marca: { fontSize: 12, fontFamily: 'Helvetica-Bold', color: azul },
  corte: { fontSize: 9, color: gris },
  titulo: { fontSize: 23, lineHeight: 1.15, fontFamily: 'Helvetica-Bold', color: azul, marginBottom: 12 },
  identificacion: { marginBottom: 18, padding: 11, backgroundColor: '#F2F6FB', lineHeight: 1.5 },
  datos: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 5, fontSize: 9, color: gris },
  dato: { width: '50%', paddingRight: 6 },
  cliente: { fontSize: 12, fontFamily: 'Helvetica-Bold' },
  subtotal: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: borde, paddingVertical: 5, paddingHorizontal: 8 },
  saldo: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: azul, color: '#FFFFFF', fontFamily: 'Helvetica-Bold', padding: 9, marginTop: 5 },
  nota: { color: gris, fontSize: 8, marginTop: 6 },
  seccion: { fontSize: 13, fontFamily: 'Helvetica-Bold', color: azul, marginTop: 18, marginBottom: 7 },
  fila: { flexDirection: 'row' },
  tablaCabecera: { flexDirection: 'row', backgroundColor: azul, color: '#FFFFFF', fontFamily: 'Helvetica-Bold' },
  registro: { borderBottomWidth: 1, borderBottomColor: borde },
  celda: { paddingVertical: 7, paddingHorizontal: 6, fontSize: 9, lineHeight: 1.25 },
  comentario: { fontSize: 8, color: gris, paddingHorizontal: 6, paddingBottom: 6 },
  pie: { position: 'absolute', left: 42, right: 42, bottom: 27, paddingTop: 9, borderTopWidth: 1, borderTopColor: borde, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8, color: gris },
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
        <Text style={styles.titulo}>Resumen ejecutivo de venta</Text>
        <View style={styles.identificacion} wrap={false}>
          <Text style={styles.cliente}>{reporte.cliente}</Text>
          <Text>Emisor {reporte.emisor}</Text>
          <Text>DTE {reporte.numeroControl}</Text>
          <View style={styles.datos}>
            <Text style={styles.dato}>Emisión {fecha(reporte.fechaEmision)}</Text>
            <Text style={styles.dato}>Condición {reporte.condicion}</Text>
            <Text style={styles.dato}>Vencimiento {r.fechaVencimiento ? fecha(r.fechaVencimiento) : 'No aplica'}</Text>
            <Text style={styles.dato}>Estado {reporte.estado}</Text>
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
