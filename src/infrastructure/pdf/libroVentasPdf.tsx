import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import {
  columnas, encabezadoLibro, fechaLibro, importe, importeResumen, mesLibro, resumenLibro, tituloLibro, type LibroVentas,
} from '../../application/documents/libroVentas'

const anchos = [19, 48, 147, 120, 101, 43, 40, 40, 39, 38, 38, 38, 39, 39]
const estilos = StyleSheet.create({
  pagina: { fontFamily: 'Helvetica', fontSize: 7.5, color: '#17202a',
    paddingTop: 122, paddingHorizontal: 24, paddingBottom: 24 },
  encabezado: { position: 'absolute', top: 16, left: 24, right: 24 },
  titulo: { textAlign: 'center', fontFamily: 'Helvetica-Bold', fontSize: 13, height: 16 },
  contribuyente: { textAlign: 'center', fontFamily: 'Helvetica-Bold', fontSize: 9, height: 22 },
  periodo: { flexDirection: 'row', justifyContent: 'space-between', height: 14 },
  fila: { flexDirection: 'row', alignItems: 'stretch' },
  titulos: { height: 54, backgroundColor: '#f4f4f4', fontFamily: 'Helvetica-Bold', textAlign: 'center', fontSize: 7 },
  celda: { borderWidth: 0.45, borderColor: '#858585', padding: 2 },
  codigo: { fontFamily: 'Courier', fontSize: 6.5 },
  total: { fontFamily: 'Helvetica-Bold', backgroundColor: '#f4f4f4' },
  encabezadoResumen: { marginTop: 12, marginBottom: 3, fontFamily: 'Helvetica-Bold', fontSize: 9 },
  nota: { marginTop: 5, fontSize: 7 },
})

const anchoTabla = anchos.reduce((a, b) => a + b, 0)
const anchoDatos = anchos.slice(0, 6).reduce((a, b) => a + b, 0)
const codigoEnLineas = (codigo: string, longitud: number) =>
  codigo.match(new RegExp(`.{1,${longitud}}`, 'gu'))?.join('\n') ?? ''

export function generarLibroVentasPdf(libro: LibroVentas) {
  return pdf(
    <Document title={tituloLibro} language="es">
      <Page size="A4" orientation="landscape" style={estilos.pagina}>
        <View fixed style={estilos.encabezado}>
          <Text style={estilos.titulo}>{tituloLibro}</Text>
          <Text style={estilos.contribuyente}>{libro.contribuyente}</Text>
          <View style={estilos.periodo}>
            <Text>NRC {libro.nrc ?? ''}</Text><Text>{mesLibro(libro)}</Text><Text>Folio N.º ______</Text>
          </View>
          <View style={[estilos.fila, estilos.titulos]}>
            {[...encabezadoLibro, ...columnas.map(([, titulo]) => titulo)].map((titulo, i) =>
              <Text key={titulo} style={[estilos.celda, { width: anchos[i] }]}>{titulo}</Text>)}
          </View>
        </View>
        {libro.filas.map(fila => (
          <View key={fila.numero} wrap={false} style={estilos.fila}>
            <Text style={[estilos.celda, { width: anchos[0] }]}>{fila.numero}</Text>
            <Text style={[estilos.celda, { width: anchos[1] }]}>{fechaLibro(fila.fechaEmision)}</Text>
            <Text style={[estilos.celda, estilos.codigo, { width: anchos[2] }]}>{codigoEnLineas(fila.correlativo, 36)}</Text>
            <Text style={[estilos.celda, estilos.codigo, { width: anchos[3] }]}>{codigoEnLineas(fila.numeroControl, 29)}</Text>
            <Text style={[estilos.celda, { width: anchos[4] }]}>{fila.cliente ?? ''}</Text>
            <Text style={[estilos.celda, estilos.codigo, { width: anchos[5] }]}>{codigoEnLineas(fila.nrcCliente ?? '', 9)}</Text>
            {columnas.map(([clave], i) => celdaImporte(anchos[i + 6], importe(fila.importes[clave]), clave))}
          </View>
        ))}
        {!libro.filas.length && <Text style={[estilos.celda, { width: anchoTabla }]}>
          Sin documentos para el detalle de contribuyentes del período.
        </Text>}
        <View wrap={false}>
          <View style={[estilos.fila, estilos.total]}>
            <Text style={[estilos.celda, { width: anchoDatos }]}>Totales</Text>
            {columnas.map(([clave], i) => celdaImporte(anchos[i + 6], importe(libro.totales[clave]), clave))}
          </View>
          <Text style={estilos.encabezadoResumen}>Resumen ventas</Text>
          {resumenLibro(libro).map(([etiqueta, valor]) => (
            <View key={etiqueta} style={estilos.fila}>
              <Text style={[estilos.celda, { width: 140 }]}>{etiqueta}</Text>
              {celdaImporte(75, importeResumen(valor))}
            </View>
          ))}
        </View>
        {libro.avisos.map(aviso => <Text key={aviso} style={estilos.nota}>{aviso}</Text>)}
      </Page>
    </Document>,
  ).toBlob()
}

function celdaImporte(ancho: number, texto: string, clave?: string) {
  const fontSize = Math.min(7.5, (ancho - 5) / (Math.max(texto.length, 1) * 0.58))
  return <Text key={clave} style={[estilos.celda, { width: ancho, textAlign: 'right', fontSize }]}>{texto}</Text>
}
