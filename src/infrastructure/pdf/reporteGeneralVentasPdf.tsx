import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import { money } from '../../shared/format'
import type { GrupoReporteGeneral, ReporteGeneralVentas } from '../http/reportes'

const navy = '#0F2F63'
const slate = '#43556C'
const line = '#DDE6F1'
const styles = StyleSheet.create({
  page: { paddingHorizontal: 40, paddingTop: 50, paddingBottom: 46, fontFamily: 'Helvetica', fontSize: 8.5, color: '#17283E' },
  header: { position: 'absolute', left: 40, right: 40, top: 22, flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: line, paddingBottom: 6 },
  brand: { fontFamily: 'Helvetica-Bold', fontSize: 10, color: navy },
  cut: { color: slate },
  title: { fontFamily: 'Helvetica-Bold', fontSize: 17, color: navy, marginBottom: 2 },
  period: { fontFamily: 'Helvetica-Bold', fontSize: 9.5, color: navy, marginBottom: 4 },
  filters: { marginBottom: 4, fontSize: 8, lineHeight: 1.3, color: slate },
  section: { marginTop: 6, marginBottom: 3, fontSize: 10.5, fontFamily: 'Helvetica-Bold', color: navy },
  group: { marginTop: 6, paddingVertical: 3, paddingHorizontal: 5, fontSize: 9.5, fontFamily: 'Helvetica-Bold', color: navy },
  sales: { backgroundColor: '#EAF2FB' },
  balance: { backgroundColor: '#E1F2EF' },
  tax: { backgroundColor: '#EFF1F5' },
  balanceLayout: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 2 },
  ledger: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  breakdown: { width: 183, backgroundColor: '#E1F2EF', padding: 5 },
  breakdownTitle: { fontFamily: 'Helvetica-Bold', color: navy, marginBottom: 3 },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 4, paddingVertical: 1.5, fontSize: 8 },
  issuer: { backgroundColor: navy, color: '#FFFFFF', padding: 5, fontSize: 10.5, fontFamily: 'Helvetica-Bold' },
  note: { fontSize: 8, lineHeight: 1.3, color: slate, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: line, paddingVertical: 2.5, paddingHorizontal: 7 },
  highlight: { backgroundColor: '#EAF2FB', color: navy, fontFamily: 'Helvetica-Bold' },
  stripe: { backgroundColor: '#F5F8FC' },
  metric: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingRight: 6 },
  amount: { width: 100, textAlign: 'right' },
  rank: { width: 26 },
  count: { width: 42, textAlign: 'right' },
  footer: { position: 'absolute', bottom: 22, left: 40, right: 40, borderTopWidth: 1, borderTopColor: line, paddingTop: 6, color: slate, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8 },
})

const fecha = (iso: string) => iso.split('-').reverse().join('/')

export function generarReporteGeneralPdf(reporte: ReporteGeneralVentas): Promise<Blob> {
  const { filtros } = reporte
  return pdf(
    <Document title="Resumen general de ventas" author="INNOVASAL Finanzas" language="es">
      <Page size="LETTER" style={styles.page}>
        <View fixed style={styles.header}>
          <Text style={styles.brand}>INNOVASAL Finanzas</Text>
          <Text style={styles.cut}>Corte {fecha(reporte.fechaCorte)}</Text>
        </View>
        <Text style={styles.title}>Resumen general de ventas</Text>
        <Text style={styles.period}>{fecha(filtros.desde)} a {fecha(filtros.hasta)} · {reporte.ambiente}</Text>
        <Text style={styles.filters}>
          {filtros.emisor ? `Emisor ${filtros.emisor} · ` : ''}
          Cliente {reporte.clienteSeleccionado ?? filtros.cliente ?? (filtros.clienteId ? 'no disponible' : 'todos')}
          {' · '}NIT {filtros.nitCliente ?? 'todos'} · DTE {filtros.numeroControl ?? 'todos'}
        </Text>
        <Text style={styles.note}>{reporte.alcance}</Text>
        {reporte.grupos.length === 0 ? <Text style={styles.section}>No hay DTE que coincidan con los filtros.</Text> : (
          reporte.grupos.map((grupo, indice) => seccionEmisor(grupo, reporte, indice > 0))
        )}
        <View fixed style={styles.footer}>
          <Text>Resumen general de ventas</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>,
  ).toBlob()
}

function seccionEmisor(grupo: GrupoReporteGeneral, reporte: ReporteGeneralVentas, salto: boolean) {
  const importe = (valor: number | null) => valor == null ? 'No disponible'
    : `${grupo.moneda === 'USD' ? '$' : `${grupo.moneda} `}${money(valor)}`
  const desglose = grupo.desgloseSaldo
  const componentesSaldo = [
    ['Base sin IVA', desglose.baseSinIva],
    ['IVA del saldo', desglose.iva],
    ...(desglose.otrosImportes !== 0 ? [['Otros importes y ajustes', desglose.otrosImportes] as const] : []),
    ...(desglose.sinDesglose !== 0 ? [['Saldo sin desglose', desglose.sinDesglose] as const] : []),
  ] as const
  const bloques = [
    {
      titulo: 'Ventas del período · Sin IVA', estilo: styles.sales, nota: null, incluyeDesglose: false,
      filas: [
        ['Ventas antes de notas de crédito', grupo.ingresosAntesDeNotas],
        ['Notas de crédito emitidas', grupo.devoluciones],
        ['Ventas netas', grupo.ingresosNetos, true],
      ],
    },
    {
      titulo: 'Cobros y saldo al corte', estilo: styles.balance, nota: reporte.alcanceCobros, incluyeDesglose: true,
      filas: [
        ['Venta total consultada', grupo.totalPagarDte],
        ['Menos cobros registrados', grupo.cobradoAlCorte],
        ['Menos retenciones aplicadas', grupo.rentaRetenidaItems],
        ['Menos notas de crédito aplicadas', grupo.notasAplicadasAlSaldo],
        ['Saldo pendiente', grupo.saldoAlCorte, true],
      ],
    },
    {
      titulo: 'Impuestos y retenciones', estilo: styles.tax, nota: reporte.alcanceFiscal, incluyeDesglose: false,
      filas: [
        ['IVA de ventas', grupo.ivaVentas],
        ['IVA de notas de crédito', grupo.ivaNotas],
        ['IVA por pagar estimado', grupo.ivaPorPagar, true],
        ['Renta retenida en ítems', grupo.rentaRetenidaItems],
        ['Renta retenida según los DTE', grupo.rentaRetenidaDte],
      ],
    },
  ] as const
  return (
    <View key={`${grupo.emisorId}:${grupo.moneda}`} break={salto} style={{ marginTop: 12 }}>
      <View wrap={false}>
        <Text style={styles.issuer}>{grupo.emisor || 'Emisor sin nombre'} · {grupo.moneda}</Text>
        <Text style={styles.note}>
          {grupo.nit ? `NIT ${grupo.nit} · ` : ''}{grupo.ventas} {grupo.ventas === 1 ? 'venta' : 'ventas'} · {grupo.notas} {grupo.notas === 1 ? 'nota de crédito' : 'notas de crédito'}
        </Text>
      </View>
      {bloques.map(({ titulo, estilo, nota, filas, incluyeDesglose }) => (
        <View key={titulo} wrap={false}>
          <Text style={[styles.group, estilo]}>{titulo}</Text>
          {nota ? <Text style={styles.note}>{nota}</Text> : null}
          <View style={incluyeDesglose ? styles.balanceLayout : {}}>
            <View style={incluyeDesglose ? styles.ledger : {}}>
              {filas.map(([etiqueta, valor, destacado]) => (
                <View key={etiqueta} style={destacado ? [styles.row, styles.highlight, estilo] : styles.row}>
                  <Text style={styles.metric}>{etiqueta}</Text><Text style={styles.amount}>{importe(valor)}</Text>
                </View>
              ))}
            </View>
            {incluyeDesglose ? <View style={styles.breakdown}>
              <Text style={styles.breakdownTitle}>Composición del saldo pendiente</Text>
              {componentesSaldo.map(([etiqueta, valor]) => (
                <View key={etiqueta} style={styles.breakdownRow}>
                  <Text>{etiqueta}</Text><Text>{importe(valor)}</Text>
                </View>
              ))}
              {desglose.nota ? <Text style={styles.note}>{desglose.nota}</Text> : null}
            </View> : null}
          </View>
        </View>
      ))}
      {grupo.dteSinBase || grupo.dteSinIva ? <Text style={styles.note}>
        Datos incompletos en DTE · Sin base de venta {grupo.dteSinBase} · Sin IVA verificable {grupo.dteSinIva}.
      </Text> : null}
      <View wrap={false}>
        <Text style={styles.section}>Clientes con más compras netas sin IVA</Text>
        {grupo.clientes.length === 0 ? <Text style={styles.note}>Sin clientes con compras netas positivas y base verificable.</Text> : (
          <>
            <View style={[styles.row, styles.highlight]}>
              <Text style={styles.rank}>N.º</Text><Text style={styles.metric}>Cliente</Text>
              <Text style={styles.count}>Ventas</Text><Text style={styles.amount}>Compras netas sin IVA</Text>
            </View>
            {grupo.clientes.map((cliente, indice) => (
              <View key={indice} style={indice % 2 === 0 ? styles.row : [styles.row, styles.stripe]}>
                <Text style={styles.rank}>{indice + 1}</Text><Text style={styles.metric}>{cliente.nombre}</Text>
                <Text style={styles.count}>{cliente.ventas}</Text><Text style={styles.amount}>{importe(cliente.comprasNetas)}</Text>
              </View>
            ))}
          </>
        )}
      </View>
    </View>
  )
}
