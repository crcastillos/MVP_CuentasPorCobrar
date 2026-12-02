import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import { money } from '../../shared/format'
import type { ImportesCartera, ReporteCartera } from '../http/reportes'

const azul = '#0F2F63'
const linea = '#DDE6F1'
const gris = '#43556C'
const titulo = 'Cuentas por cobrar'
const fecha = (iso: string) => iso.split('-').reverse().join('/')

const estilos = StyleSheet.create({
  pagina: { paddingHorizontal: 24, paddingTop: 40, paddingBottom: 30, fontFamily: 'Helvetica', fontSize: 8, color: '#17283E' },
  encabezado: { position: 'absolute', top: 15, left: 24, right: 24, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center', paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: linea },
  titulo: { fontFamily: 'Helvetica-Bold', color: azul, fontSize: 13 },
  nota: { color: gris, fontSize: 8, lineHeight: 1.2, marginBottom: 3 },
  totales: { flexDirection: 'row', flexWrap: 'wrap', padding: 5, gap: 8, backgroundColor: '#EAF2FB', marginBottom: 4, color: azul },
  fila: { flexDirection: 'row', borderBottomColor: linea, borderBottomWidth: 1 },
  etiquetas: { backgroundColor: azul, color: '#FFFFFF', fontFamily: 'Helvetica-Bold' },
  alterna: { backgroundColor: '#F5F8FC' },
  celda: { paddingHorizontal: 3, paddingVertical: 3, lineHeight: 1.2 },
  detalle: { color: gris, fontSize: 7, marginTop: 1 },
  saldo: { fontFamily: 'Helvetica-Bold', color: azul },
  pie: { position: 'absolute', left: 24, right: 24, bottom: 13, borderTopWidth: 1,
    borderTopColor: linea, paddingTop: 3, color: gris, textAlign: 'right' },
})

const columnas = [
  ['Documento', '23%'], ['Cliente', '19%'], ['Estado', '10%'], ['Total DTE', '8%'],
  ['Abonos', '8%'], ['Retención aplicada', '8%'], ['Notas aplicadas', '8%'],
  ['Retención en DTE', '8%'], ['Saldo', '8%'],
] as const

const importes = (i: ImportesCartera) => [i.totalDte, i.abonos, i.retencionAplicada, i.notasAplicadas, i.retencionDte, i.saldo]

export function generarReporteCarteraPdf(reporte: ReporteCartera): Promise<Blob> {
  const { filtros } = reporte
  return pdf(
    <Document title={titulo} author="INNOVASAL Finanzas" language="es">
      <Page size="LETTER" orientation="landscape" style={estilos.pagina}>
        <View fixed style={estilos.encabezado}>
          <Text style={estilos.titulo}>{titulo}</Text>
          <Text>INNOVASAL Finanzas · Corte {fecha(reporte.fechaCorte)}</Text>
        </View>
        <Text style={estilos.nota}>
          Emisión {fecha(filtros.desde)} a {fecha(filtros.hasta)} · {reporte.resumenFiltros} · {reporte.documentos.length} documentos
        </Text>
        <Text style={estilos.nota}>{reporte.alcance}</Text>
        {reporte.totales.map((t) => (
          <View wrap={false} key={t.moneda} style={estilos.totales}>
            <Text style={estilos.saldo}>Total {t.moneda}</Text>
            {importes(t.importes).map((valor, i) => (
              <Text key={columnas[i + 3][0]}>{columnas[i + 3][0]} {money(valor)}</Text>
            ))}
            <Text style={estilos.saldo}>Saldo vencido {money(t.saldoVencido)}</Text>
          </View>
        ))}
        {reporte.documentos.length ? (
          <View>
            <View fixed style={[estilos.fila, estilos.etiquetas]}>
              {columnas.map(([nombre, width], i) => (
                <Text key={nombre} style={[estilos.celda, { width, textAlign: i >= 3 ? 'right' : 'left' }]}>{nombre}</Text>
              ))}
            </View>
            {reporte.documentos.map((d, indice) => (
              <View wrap={false} key={d.id} style={indice % 2 === 0 ? estilos.fila : [estilos.fila, estilos.alterna]}>
                <View style={[estilos.celda, { width: columnas[0][1] }]}>
                  <Text>{d.numeroControl}</Text>
                  <Text style={estilos.detalle}>
                    Emite {fecha(d.fechaEmision)}{d.fechaVencimiento ? ` · Vence ${fecha(d.fechaVencimiento)}` : ''}
                  </Text>
                  <Text style={estilos.detalle}>{d.emisor}</Text>
                </View>
                <View style={[estilos.celda, { width: columnas[1][1] }]}>
                  <Text>{d.cliente}</Text>
                  {d.identificacionCliente ? <Text style={estilos.detalle}>{d.identificacionCliente}</Text> : null}
                </View>
                <View style={[estilos.celda, { width: columnas[2][1] }]}>
                  <Text>{d.estadoTexto}</Text>
                  <Text style={estilos.detalle}>{d.condicionTexto} · {d.moneda}</Text>
                  {d.diasVencido > 0 ? <Text style={estilos.detalle}>{d.diasVencido} d de mora</Text> : null}
                </View>
                {importes(d.importes).map((valor, i) => (
                  <View key={columnas[i + 3][0]} style={[estilos.celda, { width: columnas[i + 3][1], textAlign: 'right' }]}>
                    <Text style={i === 5 ? estilos.saldo : undefined}>{money(valor)}</Text>
                    {i === 1 && d.cantidadAbonos > 0 ? (
                      <Text style={estilos.detalle}>{d.cantidadAbonos} {d.cantidadAbonos === 1 ? 'abono' : 'abonos'}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ))}
          </View>
        ) : <Text>No hay documentos que coincidan con los filtros.</Text>}
        <Text fixed style={estilos.pie} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
      </Page>
    </Document>,
  ).toBlob()
}
