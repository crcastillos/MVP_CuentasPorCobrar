import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import { horaLocalRegistrada, indicarDesfase } from '../../domain/payments/fechaCobro'
import { money } from '../../shared/format'
import type { ReporteVenta } from '../http/reportes'

// Paleta casi monocroma: el documento debe leerse igual impreso en blanco y negro.
const tinta = '#111827'
const gris = '#565D66'
const linea = '#C9CED6'
const negrita = 'Helvetica-Bold'
const styles = StyleSheet.create({
  pagina: { paddingHorizontal: 48, paddingTop: 58, paddingBottom: 58, fontFamily: 'Helvetica', fontSize: 9.5, color: tinta },
  encabezado: { position: 'absolute', top: 26, left: 48, right: 48, flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 7, borderBottomWidth: 0.5, borderBottomColor: linea, fontSize: 8, color: gris },
  marca: { fontFamily: negrita },
  titulo: { fontSize: 22, lineHeight: 1.2, fontFamily: negrita, marginBottom: 16 },
  resumen: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 },
  columnaCliente: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingRight: 20 },
  columnaSaldo: { width: 180, alignItems: 'flex-end' },
  etiqueta: { fontSize: 7.5, lineHeight: 1.3, color: gris, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 3 },
  cliente: { fontSize: 13, lineHeight: 1.3, fontFamily: negrita, marginBottom: 4 },
  secundario: { fontSize: 9, lineHeight: 1.4, color: gris },
  saldoCifra: { fontSize: 26, lineHeight: 1.15, fontFamily: negrita },
  estado: { fontSize: 10, lineHeight: 1.3, fontFamily: negrita, marginTop: 4, textAlign: 'right' },
  datos: { flexDirection: 'row', paddingVertical: 10, borderTopWidth: 0.75, borderBottomWidth: 0.75, borderColor: linea, marginBottom: 18 },
  dato: { flexGrow: 1, flexBasis: 0 },
  valor: { fontSize: 10, lineHeight: 1.3 },
  importes: { marginBottom: 6 },
  renglon: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderBottomWidth: 0.5, borderBottomColor: linea },
  total: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 7, marginTop: -0.5, borderTopWidth: 1.5, borderTopColor: tinta, fontFamily: negrita, fontSize: 12 },
  nota: { color: gris, fontSize: 8, marginTop: 5 },
  seccion: { fontSize: 12, lineHeight: 1.3, fontFamily: negrita, marginTop: 20, marginBottom: 6 },
  fila: { flexDirection: 'row' },
  tablaCabecera: { flexDirection: 'row', borderBottomWidth: 0.75, borderBottomColor: tinta },
  celdaCabecera: { paddingBottom: 5, paddingRight: 6, fontSize: 7.5, fontFamily: negrita, color: gris, textTransform: 'uppercase', letterSpacing: 0.3 },
  registro: { borderBottomWidth: 0.5, borderBottomColor: linea, paddingVertical: 3 },
  celda: { paddingVertical: 3, paddingRight: 6, fontSize: 9, lineHeight: 1.3 },
  anulado: { color: gris, textDecoration: 'line-through' },
  comentario: { fontSize: 8, lineHeight: 1.3, color: gris, paddingBottom: 3 },
  pie: { position: 'absolute', left: 48, right: 48, bottom: 26, paddingTop: 7, borderTopWidth: 0.5, borderTopColor: linea, flexDirection: 'row', justifyContent: 'space-between', fontSize: 7.5, color: gris },
})

const anchos = ['21%', '27%', '23%', '13%', '16%']
const encabezados = ['Fecha y hora', 'Forma e institución', 'Referencia', 'Estado', 'Importe']
const fecha = (iso: string) => iso.split('-').reverse().join('/')
// Evita cortar con guion nombres y estados.
const sinGuiones = (palabra: string) => [palabra]

export function generarReporteVentaPdf(reporte: ReporteVenta): Promise<Blob> {
  const r = reporte.resumen
  const importe = (valor: number) => `${r.moneda === 'USD' ? '$' : `${r.moneda} `}${money(valor)}`
  const totales = [
    ['Total de la venta', r.totalPagar], ['Abonos y pagos vigentes', r.totalCobrado],
    ['Retenciones aplicadas', r.totalRetenido], ['Notas de crédito aplicadas', r.totalNotas],
  ] as const
  const datos = [
    ['Emisión', fecha(reporte.fechaEmision)],
    ['Vencimiento', r.fechaVencimiento ? fecha(r.fechaVencimiento) : 'No aplica'],
    ['Condición de pago', reporte.condicion],
  ] as const

  return pdf(
    <Document title={`Resumen de venta - ${reporte.numeroControl}`} author="INNOVASAL Finanzas" language="es">
      <Page size="LETTER" style={styles.pagina}>
        <View fixed style={styles.encabezado}>
          <Text style={styles.marca}>INNOVASAL Finanzas</Text>
          <Text>Corte {fecha(reporte.fechaCorte)}</Text>
        </View>
        <Text style={styles.titulo}>Resumen de venta</Text>
        <View style={styles.resumen} wrap={false}>
          <View style={styles.columnaCliente}>
            <Text style={styles.etiqueta}>Cliente</Text>
            <Text style={styles.cliente} hyphenationCallback={sinGuiones}>{reporte.cliente}</Text>
            <Text style={styles.secundario}>DTE {reporte.numeroControl}</Text>
            <Text style={styles.secundario}>Emisor {reporte.emisor}</Text>
          </View>
          <View style={styles.columnaSaldo}>
            <Text style={styles.etiqueta}>Saldo a la fecha</Text>
            <Text style={styles.saldoCifra}>{importe(r.saldo)}</Text>
            <Text style={styles.estado} hyphenationCallback={sinGuiones}>{reporte.estado}</Text>
          </View>
        </View>
        <View style={styles.datos} wrap={false}>
          {datos.map(([etiqueta, valor]) => (
            <View key={etiqueta} style={styles.dato}>
              <Text style={styles.etiqueta}>{etiqueta}</Text>
              <Text style={styles.valor}>{valor}</Text>
            </View>
          ))}
        </View>
        <View style={styles.importes} wrap={false}>
          {totales.map(([etiqueta, valor]) => (
            <View key={etiqueta} style={styles.renglon}>
              <Text style={{ color: gris }}>{etiqueta}</Text><Text>{importe(valor)}</Text>
            </View>
          ))}
          <View style={styles.total}><Text>Saldo a la fecha</Text><Text>{importe(r.saldo)}</Text></View>
          {r.retencionFiscal > 0 ? <Text style={styles.nota}>Retención fiscal incluida en el DTE {importe(r.retencionFiscal)}</Text> : null}
        </View>
        <Text style={styles.seccion} minPresenceAhead={60}>Abonos y pagos</Text>
        {reporte.cobros.length === 0 ? <Text style={styles.secundario}>Sin abonos registrados.</Text> : (
          <View>
            <View style={styles.tablaCabecera} fixed>
              {encabezados.map((texto, i) => (
                <Text key={texto} style={[styles.celdaCabecera, { width: anchos[i] }, i === 4 ? { textAlign: 'right', paddingRight: 0 } : {}]}>{texto}</Text>
              ))}
            </View>
            {reporte.cobros.map((c) => {
              const local = horaLocalRegistrada(c.fechaUtc, c.desfaseMinutos)
              const celdas = [
                `${fecha(local.slice(0, 10))} ${local.slice(11)}\nUTC${indicarDesfase(c.desfaseMinutos)}`,
                [c.otroMedio ?? c.forma, c.banco].filter(Boolean).join('\n'),
                c.referencia ?? '', c.anulado ? 'Anulado' : 'Vigente', importe(c.importe),
              ]
              return <View key={c.id} wrap={false} style={styles.registro}>
                <View style={styles.fila}>
                  {celdas.map((texto, i) => (
                    <Text key={i} style={[
                      styles.celda, { width: anchos[i] },
                      i === 4 ? { textAlign: 'right', paddingRight: 0, fontFamily: negrita } : {},
                      c.anulado && i === 4 ? styles.anulado : {},
                      c.anulado && i === 3 ? { fontFamily: negrita } : {},
                    ]}>{texto}</Text>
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
