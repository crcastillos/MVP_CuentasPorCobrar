import { Document, Image, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import type { DocumentoPresupuesto } from '../http/presupuestos'
import { coloresInnovasal as color, fuenteInnovasal, logoInnovasal, margenCartaInnovasal } from './shared/estiloInnovasal'
import { PieDocumentoCarta } from './shared/PieDocumentoCarta'

const estilos = StyleSheet.create({
  pagina: {
    fontFamily: fuenteInnovasal, fontSize: 10.5, color: color.texto,
    paddingTop: 104, paddingHorizontal: margenCartaInnovasal, paddingBottom: 54,
  },
  paginaConAviso: { paddingTop: 118 },
  encabezado: {
    position: 'absolute', top: 34, left: margenCartaInnovasal, right: margenCartaInnovasal,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderBottomWidth: 1.5, borderBottomColor: color.acento, paddingBottom: 11,
  },
  titulo: { fontSize: 22.5, fontWeight: 700, letterSpacing: -0.56 },
  metadatos: { fontWeight: 500, color: color.metadatos, marginTop: 3.5 },
  logo: { width: 157, height: 42, objectFit: 'contain' },
  marca: { fontWeight: 700, color: color.acento, fontSize: 9, marginTop: 3 },
  cliente: { padding: 10.5, backgroundColor: color.superficie, borderWidth: 0.75, borderColor: color.borde, borderRadius: 4.5 },
  dato: { flexDirection: 'row', alignItems: 'flex-start' },
  datoSiguiente: { marginTop: 3 },
  etiqueta: { width: 112.5, fontWeight: 600 },
  valor: { flex: 1, color: color.secundario },
  medio: { fontWeight: 500 },
  tabla: { marginTop: 15 },
  cabecera: {
    flexDirection: 'row', backgroundColor: color.superficie, paddingVertical: 6, fontWeight: 600,
    borderTopWidth: 0.75, borderBottomWidth: 0.75, borderColor: color.separadorTurquesa,
  },
  fila: { paddingVertical: 6, borderBottomWidth: 0.75, borderBottomColor: color.borde },
  ultimaFila: { borderBottomWidth: 0 },
  columnas: { flexDirection: 'row', alignItems: 'flex-start' },
  descripcion: { flex: 1, paddingHorizontal: 9 },
  descripcionConColumnasAnchas: { paddingRight: 2 },
  numero: { textAlign: 'right', paddingHorizontal: 9 },
  margenNumeroExtenso: { paddingHorizontal: 2 },
  cantidad: { width: 72 },
  unitario: { width: 108 },
  importe: { width: 84 },
  cantidadExtensa: { width: 122 },
  unitarioExtenso: { width: 149 },
  importeExtenso: { width: 178 },
  numeroExtenso: { fontSize: 9 },
  comentario: { marginTop: 1.5, color: color.tenue },
  comentarioAncho: { paddingHorizontal: 9 },
  totales: { marginTop: 12, width: 240, alignSelf: 'flex-end' },
  totalesAnchos: { width: 300 },
  totalFila: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, paddingHorizontal: 9, columnGap: 7 },
  totalesBorde: { borderBottomWidth: 0.75, borderBottomColor: color.borde },
  total: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', columnGap: 7, marginTop: 6,
    borderTopWidth: 1.5, borderTopColor: color.acento, padding: 9, backgroundColor: color.superficie,
    borderBottomLeftRadius: 2, borderBottomRightRadius: 2, fontWeight: 700, fontSize: 12,
  },
  totalValor: { color: color.acento, textAlign: 'right' },
  totalValorExtenso: { fontSize: 9 },
  nota: { marginTop: 6, color: color.tenue, fontSize: 9, paddingHorizontal: 9 },
  comentarios: { marginTop: 18, paddingTop: 12, borderTopWidth: 0.75, borderTopColor: color.borde },
  comentariosTitulo: { fontWeight: 600 },
  bloque: { marginTop: 4.5, flexDirection: 'row', color: color.tenue },
  prefijo: { width: 18 },
  textoBloque: { flex: 1 },
  negrita: { fontWeight: 700 },
  tenue: { color: color.tenue },
  secundario: { color: color.secundario },
})

function moneda(valor: string) {
  const [entero, decimales] = valor.split('.')
  const agrupado = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return decimales === undefined ? `$${agrupado}` : `$${agrupado}.${decimales}`
}

const partirPalabra = (palabra: string) => palabra.match(/.{1,18}/gu) ?? [palabra]
const partirPalabraEnColumnaEstrecha = (palabra: string) => palabra.match(/.{1,7}/gu) ?? [palabra]
const noPartir = (palabra: string) => [palabra]

function fragmentarComentario(texto: string) {
  const renglones = texto.split('\n')
  const maximo = 18
  return Array.from({ length: Math.ceil(renglones.length / maximo) }, (_, i) =>
    renglones.slice(i * maximo, (i + 1) * maximo).join('\n'))
}

export function presupuestoPdf(datos: DocumentoPresupuesto) {
  const referencia = `P-${datos.referencia}`
  const fechaCreacion = datos.fechaCreacion.split('-').reverse().join('/')
  const aviso = datos.uso === 'comercial' ? null
    : datos.uso === 'interno' ? 'Uso interno · No enviar' : 'Copia histórica · No enviar'
  const { nombre, domicilio, correo, telefono } = datos.cliente
  const conIva = datos.tipo === '01'
  const cliente = [
    { etiqueta: 'Cliente', valor: nombre },
    { etiqueta: 'Domicilio', valor: domicilio },
    { etiqueta: 'Correo electrónico', valor: correo },
    { etiqueta: 'Teléfono', valor: telefono },
  ].filter(dato => dato.valor)
  const lineas = datos.lineas.map(linea => ({
    descripcion: linea.nombre ? [linea.codigo, linea.nombre].filter(Boolean).join(' · ') : 'Línea informativa',
    cantidad: linea.cantidad ?? '—',
    unitario: linea.precioUnitario ? moneda(linea.precioUnitario) : '—',
    importe: moneda(linea.importe),
    comentarios: fragmentarComentario(linea.comentario),
  }))
  const columnasAnchas = lineas.some(l => l.cantidad.length > 9 || l.unitario.length > 14 || l.importe.length > 10)
  const descripcion = columnasAnchas ? [estilos.descripcion, estilos.descripcionConColumnasAnchas] : estilos.descripcion
  const cantidad = columnasAnchas ? [estilos.numero, estilos.margenNumeroExtenso, estilos.cantidadExtensa] : [estilos.numero, estilos.cantidad]
  const unitario = columnasAnchas ? [estilos.numero, estilos.margenNumeroExtenso, estilos.unitarioExtenso] : [estilos.numero, estilos.unitario]
  const importe = columnasAnchas ? [estilos.numero, estilos.margenNumeroExtenso, estilos.importeExtenso] : [estilos.numero, estilos.importe]
  const textoNumero = columnasAnchas ? estilos.numeroExtenso : estilos.secundario
  const subtotal = moneda(datos.subtotal)
  const total = moneda(datos.total)
  const totales = [{ etiqueta: conIva ? 'Subtotal con IVA' : 'Subtotal', valor: subtotal }]
  if (datos.iva !== null) totales.push({ etiqueta: 'IVA', valor: moneda(datos.iva) })
  const totalesAnchos = total.length > 20 || totales.some(fila => fila.valor.length > 24)
  let numero = 0

  return <Document title="Presupuesto" language="es-SV">
    <Page size="LETTER" style={aviso ? [estilos.pagina, estilos.paginaConAviso] : estilos.pagina} wrap>
      <View fixed style={estilos.encabezado}>
        <View>
          <Text style={estilos.titulo}>Presupuesto</Text>
          <Text style={estilos.metadatos}>{referencia} · {fechaCreacion}</Text>
          {aviso && <Text style={estilos.marca}>{aviso}</Text>}
        </View>
        <Image src={logoInnovasal} style={estilos.logo} />
      </View>
      <View wrap={false} style={estilos.cliente}>
        {cliente.map(({ etiqueta, valor }, i) => <View key={etiqueta} style={i ? [estilos.dato, estilos.datoSiguiente] : estilos.dato}>
          <Text style={estilos.etiqueta}>{etiqueta}</Text>
          <Text style={i ? estilos.valor : [estilos.valor, estilos.medio]} hyphenationCallback={partirPalabra}>{valor}</Text>
        </View>)}
      </View>
      <View style={estilos.tabla}>
        <View fixed style={estilos.cabecera} minPresenceAhead={30}>
          <Text style={descripcion}>Descripción</Text>
          <Text style={cantidad}>Cantidad</Text>
          <Text style={unitario}>Unitario {conIva ? 'con IVA' : 'sin IVA'}</Text>
          <Text style={importe}>Importe</Text>
        </View>
        {lineas.map((linea, indice) => {
          const [comentario, ...continuaciones] = linea.comentarios
          const separador = indice === lineas.length - 1 ? estilos.ultimaFila : estilos.fila
          return <View key={indice}>
            <View wrap={false} style={[estilos.fila, continuaciones.length ? estilos.ultimaFila : separador]}>
              <View style={estilos.columnas}>
                <View style={descripcion}>
                  <Text style={estilos.medio} hyphenationCallback={columnasAnchas ? partirPalabraEnColumnaEstrecha : partirPalabra}>
                    {linea.descripcion}
                  </Text>
                  {comentario && !columnasAnchas && <Text style={estilos.comentario} hyphenationCallback={partirPalabra}>{comentario}</Text>}
                </View>
                <Text style={[...cantidad, textoNumero]} hyphenationCallback={noPartir}>{linea.cantidad}</Text>
                <Text style={[...unitario, textoNumero]} hyphenationCallback={noPartir}>{linea.unitario}</Text>
                <Text style={[...importe, estilos.medio, columnasAnchas ? estilos.numeroExtenso : undefined]} hyphenationCallback={noPartir}>{linea.importe}</Text>
              </View>
              {comentario && columnasAnchas &&
                <Text style={[estilos.comentario, estilos.comentarioAncho]} hyphenationCallback={partirPalabra}>{comentario}</Text>}
            </View>
            {continuaciones.map((texto, parte) => <View key={parte} wrap={false}
              style={[estilos.fila, parte < continuaciones.length - 1 ? estilos.ultimaFila : separador, estilos.comentarioAncho]}>
              <Text style={estilos.medio}>Continuación · línea {indice + 1}</Text>
              <Text style={estilos.comentario} hyphenationCallback={partirPalabra}>{texto}</Text>
            </View>)}
          </View>
        })}
      </View>
      <View style={totalesAnchos ? [estilos.totales, estilos.totalesAnchos] : estilos.totales} wrap={false}>
        {totales.map(({ etiqueta, valor }, indice) => <View key={etiqueta}
          style={indice === totales.length - 1 ? [estilos.totalFila, estilos.totalesBorde] : estilos.totalFila}>
          <Text style={estilos.tenue}>{etiqueta}</Text>
          <Text style={valor.length > 24 ? [estilos.medio, estilos.totalValorExtenso] : estilos.medio} hyphenationCallback={noPartir}>{valor}</Text>
        </View>)}
        <View style={estilos.total}>
          <Text>Total USD</Text>
          <Text style={total.length > 20 ? [estilos.totalValor, estilos.totalValorExtenso] : estilos.totalValor} hyphenationCallback={noPartir}>{total}</Text>
        </View>
        {datos.notaRedondeo && <Text style={estilos.nota}>Los importes se redondean por línea.</Text>}
      </View>
      {datos.comentarios.length > 0 && <View style={estilos.comentarios}>
        <Text style={estilos.comentariosTitulo} minPresenceAhead={20}>Comentarios generales</Text>
        {datos.comentarios.map((bloque, indice) => {
          numero = bloque.formato === 'numero' ? numero + 1 : 0
          return <View style={estilos.bloque} key={indice}>
            {bloque.formato !== 'texto' && <Text style={estilos.prefijo}>{numero ? `${numero}.` : '•'}</Text>}
            <Text style={estilos.textoBloque} hyphenationCallback={partirPalabra} orphans={2} widows={2}>
              {bloque.segmentos.map((s, indice) => <Text key={indice} style={s.negrita ? estilos.negrita : undefined}>{s.texto}</Text>)}
            </Text>
          </View>
        })}
      </View>}
      <PieDocumentoCarta referencia={referencia} />
    </Page>
  </Document>
}

export const generarPresupuestoPdf = (datos: DocumentoPresupuesto) => pdf(presupuestoPdf(datos)).toBlob()
