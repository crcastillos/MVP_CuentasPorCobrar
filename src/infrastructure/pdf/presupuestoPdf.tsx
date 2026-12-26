import type { ReactNode } from 'react'
import { Document, Image, Link, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer'
import type { DocumentoPresupuesto } from '../http/presupuestos'
import { coloresInnovasal as color, fuenteInnovasal, logoInnovasal, margenCartaInnovasal } from './shared/estiloInnovasal'
import { PieDocumentoCarta } from './shared/PieDocumentoCarta'

const estilos = StyleSheet.create({
  pagina: {
    fontFamily: fuenteInnovasal, fontSize: 9, color: color.secundario,
    paddingTop: 82, paddingHorizontal: margenCartaInnovasal, paddingBottom: 64,
  },
  paginaConAviso: { paddingTop: 94 },
  encabezado: {
    position: 'absolute', top: 30.24, left: margenCartaInnovasal, right: margenCartaInnovasal,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', columnGap: 18,
    borderBottomWidth: 0.75, borderBottomColor: color.lineaFuerte, paddingBottom: 9,
  },
  bloqueTitulo: { flex: 1 },
  titulo: { fontSize: 16.5, fontWeight: 600, lineHeight: 1.05, letterSpacing: -0.33, color: color.texto },
  metadatos: { flexDirection: 'row', alignItems: 'baseline', marginTop: 3.75, columnGap: 4.5 },
  metadatoReferencia: { fontSize: 7.875, fontWeight: 600, color: color.texto, lineHeight: 1.4, letterSpacing: 0.08 },
  metadatoSeparador: { fontSize: 7.875, color: color.lineaFuerte, lineHeight: 1.4 },
  metadatoFecha: { fontSize: 7.875, color: color.tenue, lineHeight: 1.4 },
  marca: { fontSize: 8, fontWeight: 600, color: color.texto, lineHeight: 1.3, marginTop: 2.25 },
  logo: { width: 111, height: 29.7, objectFit: 'contain' },
  dato: { flexDirection: 'row', alignItems: 'baseline' },
  datoSiguiente: { marginTop: 3 },
  etiquetaCliente: { width: 48, marginRight: 12, fontSize: 7.875, fontWeight: 500, lineHeight: 1.45, color: color.tenue },
  valorCliente: { flex: 1, fontSize: 9, fontWeight: 400, lineHeight: 1.45, color: color.secundario },
  nombreCliente: { fontSize: 10.125, fontWeight: 600, lineHeight: 1.35, letterSpacing: -0.08, color: color.texto },
  enlaceCliente: { color: color.secundario, textDecoration: 'none' },
  tabla: { marginTop: 12 },
  cabecera: {
    flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 6,
    borderTopWidth: 0.75, borderTopColor: color.texto,
    borderBottomWidth: 0.75, borderBottomColor: color.borde,
  },
  cabeceraTexto: { fontSize: 8.25, fontWeight: 500, lineHeight: 1.3, color: color.tenue },
  descripcion: { flex: 1, paddingRight: 9 },
  descripcionExtensa: { paddingRight: 2 },
  cantidad: { width: 57, paddingHorizontal: 9 },
  unitario: { width: 93, paddingHorizontal: 9 },
  importe: { width: 76.5, paddingLeft: 9, paddingRight: 0 },
  cantidadExtensa: { width: 115, paddingHorizontal: 2 },
  unitarioExtenso: { width: 137, paddingHorizontal: 2 },
  importeExtenso: { width: 155, paddingLeft: 2, paddingRight: 0 },
  numero: { textAlign: 'right' },
  numeroTexto: { fontSize: 9.375, lineHeight: 1.35, color: color.secundario },
  numeroExtenso: { fontSize: 8.5 },
  importeTexto: { color: color.texto, fontWeight: 600 },
  fila: { paddingVertical: 7.5, borderBottomWidth: 0.75, borderBottomColor: color.lineaSutil },
  sinBorde: { borderBottomWidth: 0 },
  columnas: { flexDirection: 'row', alignItems: 'flex-start' },
  tituloLinea: { fontSize: 9.75, lineHeight: 1.4, color: color.texto },
  codigoLinea: { fontSize: 8.625, fontWeight: 500, letterSpacing: 0.08, color: color.tenue },
  separadorLinea: { fontWeight: 400, color: color.lineaFuerte },
  nombreLinea: { fontWeight: 600, color: color.texto },
  comentario: { marginTop: 2.25, fontSize: 9, lineHeight: 1.5, color: color.tenue },
  comentarioAncho: { paddingHorizontal: 9 },
  continuacion: { fontSize: 9, fontWeight: 500, lineHeight: 1.5, color: color.tenue },
  totales: { marginTop: 13.5, width: 189, alignSelf: 'flex-end' },
  totalesAnchos: { width: 250 },
  totalFila: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline',
    paddingVertical: 3, columnGap: 15,
  },
  totalEtiqueta: { fontSize: 9, lineHeight: 1.45, color: color.secundario },
  totalValor: { fontSize: 9, fontWeight: 500, lineHeight: 1.45, textAlign: 'right', color: color.texto },
  totalValorExtenso: { fontSize: 8 },
  total: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 15,
    marginTop: 6, borderTopWidth: 0.75, borderTopColor: color.texto, paddingTop: 7.5,
  },
  totalEtiquetaPrincipal: { fontSize: 9.75, fontWeight: 600, lineHeight: 1.3, color: color.texto },
  totalValorPrincipal: {
    fontSize: 16.5, fontWeight: 600, lineHeight: 1.2, letterSpacing: -0.33,
    textAlign: 'right', color: color.texto,
  },
  totalValorPrincipalExtenso: { fontSize: 9, letterSpacing: 0 },
  nota: { marginTop: 4.5, fontSize: 8, lineHeight: 1.4, textAlign: 'right', color: color.tenue },
  comentarios: {
    marginTop: 16.5, paddingTop: 10.5, borderTopWidth: 0.75, borderTopColor: color.borde,
  },
  comentariosTitulo: { fontSize: 8.625, fontWeight: 600, lineHeight: 1.4, color: color.texto },
  bloque: { marginTop: 4.5, flexDirection: 'row', color: color.secundario },
  prefijo: { width: 12, fontSize: 9, lineHeight: 1.5, color: color.secundario },
  textoBloque: { flex: 1, fontSize: 9, lineHeight: 1.5, color: color.secundario },
  negrita: { fontWeight: 700 },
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

  const filasCliente: { etiqueta: string; contenido: ReactNode }[] = []
  if (nombre) {
    filasCliente.push({
      etiqueta: 'Cliente',
      contenido: <Text style={[estilos.valorCliente, estilos.nombreCliente]} hyphenationCallback={partirPalabra}>{nombre}</Text>,
    })
  }
  if (domicilio) {
    filasCliente.push({
      etiqueta: 'Domicilio',
      contenido: <Text style={estilos.valorCliente} hyphenationCallback={partirPalabra}>{domicilio}</Text>,
    })
  }
  if (correo || telefono) {
    filasCliente.push({
      etiqueta: 'Contacto',
      contenido: <Text style={estilos.valorCliente} hyphenationCallback={partirPalabra}>
        {correo && <Link src={`mailto:${correo}`} style={estilos.enlaceCliente}>{correo}</Link>}
        {correo && telefono ? ' · ' : null}
        {telefono}
      </Text>,
    })
  }

  const lineas = datos.lineas.map((linea, indice) => {
    const tieneNombre = Boolean(linea.nombre)
    return {
      indice,
      codigo: tieneNombre ? linea.codigo : null,
      nombre: tieneNombre ? linea.nombre : 'Línea informativa',
      unidad: tieneNombre ? (linea.unidadCodigo ? `(${linea.unidadCodigo}) ${linea.unidadNombre ?? ''}` : 'Sin verificar') : null,
      cantidad: linea.cantidad ?? '—',
      unitario: linea.precioUnitario ? moneda(linea.precioUnitario) : '—',
      importe: moneda(linea.importe),
      comentarios: fragmentarComentario(linea.comentario),
      informativa: !tieneNombre,
    }
  })
  const columnasAnchas = lineas.some(l => l.cantidad.length > 9 || l.unitario.length > 14 || l.importe.length > 10)
  const baseDescripcion = columnasAnchas ? [estilos.descripcion, estilos.descripcionExtensa] : [estilos.descripcion]
  const anchoCantidad = columnasAnchas ? estilos.cantidadExtensa : estilos.cantidad
  const anchoUnitario = columnasAnchas ? estilos.unitarioExtenso : estilos.unitario
  const anchoImporte = columnasAnchas ? estilos.importeExtenso : estilos.importe
  const escalaNumero = columnasAnchas ? estilos.numeroExtenso : undefined
  const subtotal = moneda(datos.subtotal)
  const total = moneda(datos.total)
  const totales = [{ etiqueta: conIva ? 'Subtotal con IVA' : 'Subtotal', valor: subtotal }]
  if (datos.iva !== null) totales.push({ etiqueta: 'IVA', valor: moneda(datos.iva) })
  const totalesAnchos = total.length > 20 || totales.some(fila => fila.valor.length > 24)
  let numero = 0

  return <Document title="Presupuesto" language="es-SV">
    <Page size="LETTER" style={aviso ? [estilos.pagina, estilos.paginaConAviso] : estilos.pagina} wrap>
      <View fixed style={estilos.encabezado}>
        <View style={estilos.bloqueTitulo}>
          <Text style={estilos.titulo}>Presupuesto</Text>
          <View style={estilos.metadatos}>
            <Text style={estilos.metadatoReferencia}>{referencia}</Text>
            <Text style={estilos.metadatoSeparador}>·</Text>
            <Text style={estilos.metadatoFecha}>{fechaCreacion}</Text>
          </View>
          {aviso && <Text style={estilos.marca}>{aviso}</Text>}
        </View>
        <Image src={logoInnovasal} style={estilos.logo} />
      </View>

      {filasCliente.length > 0 && <View>
        {filasCliente.map((fila, i) => <View key={fila.etiqueta} style={i ? [estilos.dato, estilos.datoSiguiente] : estilos.dato}>
          <Text style={estilos.etiquetaCliente}>{fila.etiqueta}</Text>
          {fila.contenido}
        </View>)}
      </View>}

      <View style={estilos.tabla}>
        <View fixed style={estilos.cabecera} minPresenceAhead={30}>
          <Text style={[...baseDescripcion, estilos.cabeceraTexto]}>Descripción</Text>
          <Text style={[estilos.numero, anchoCantidad, estilos.cabeceraTexto]}>Cantidad</Text>
          <Text style={[estilos.numero, anchoUnitario, estilos.cabeceraTexto]}>Unitario {conIva ? 'con IVA' : 'sin IVA'}</Text>
          <Text style={[estilos.numero, anchoImporte, estilos.cabeceraTexto]}>Importe</Text>
        </View>
        {lineas.map((linea) => {
          const [comentario, ...continuaciones] = linea.comentarios
          return <View key={linea.indice}>
            <View wrap={false} style={continuaciones.length ? [estilos.fila, estilos.sinBorde] : estilos.fila}>
              <View style={estilos.columnas}>
                <View style={baseDescripcion}>
                  <Text style={estilos.tituloLinea} hyphenationCallback={columnasAnchas ? partirPalabraEnColumnaEstrecha : partirPalabra}>
                    {linea.codigo ? <><Text style={estilos.codigoLinea}>{linea.codigo}</Text><Text style={estilos.separadorLinea}> · </Text></> : null}
                    <Text style={estilos.nombreLinea}>{linea.nombre}</Text>
                  </Text>
                  {linea.unidad && <Text style={estilos.comentario}>Unidad: {linea.unidad}</Text>}
                  {comentario && !columnasAnchas && <Text style={estilos.comentario} hyphenationCallback={partirPalabra}>{comentario}</Text>}
                </View>
                <Text style={[estilos.numero, anchoCantidad, estilos.numeroTexto, escalaNumero]} hyphenationCallback={noPartir}>{linea.cantidad}</Text>
                <Text style={[estilos.numero, anchoUnitario, estilos.numeroTexto, escalaNumero]} hyphenationCallback={noPartir}>{linea.unitario}</Text>
                <Text style={[estilos.numero, anchoImporte, estilos.numeroTexto, estilos.importeTexto, escalaNumero]} hyphenationCallback={noPartir}>{linea.importe}</Text>
              </View>
              {comentario && columnasAnchas &&
                <Text style={[estilos.comentario, estilos.comentarioAncho]} hyphenationCallback={partirPalabra}>{comentario}</Text>}
            </View>
            {continuaciones.map((texto, parte) =>
              <View key={parte} wrap={false}
                style={[estilos.fila, parte < continuaciones.length - 1 ? estilos.sinBorde : undefined, estilos.comentarioAncho]}>
                <Text style={estilos.continuacion}>Continuación · línea {linea.indice + 1}</Text>
                <Text style={estilos.comentario} hyphenationCallback={partirPalabra}>{texto}</Text>
              </View>)}
          </View>
        })}
      </View>

      <View style={totalesAnchos ? [estilos.totales, estilos.totalesAnchos] : estilos.totales} wrap={false}>
        {totales.map(({ etiqueta, valor }) => <View key={etiqueta} style={estilos.totalFila}>
          <Text style={estilos.totalEtiqueta}>{etiqueta}</Text>
          <Text style={valor.length > 24 ? [estilos.totalValor, estilos.totalValorExtenso] : estilos.totalValor} hyphenationCallback={noPartir}>{valor}</Text>
        </View>)}
        <View style={estilos.total}>
          <Text style={estilos.totalEtiquetaPrincipal}>Total</Text>
          <Text style={total.length > 20 ? [estilos.totalValorPrincipal, estilos.totalValorPrincipalExtenso] : estilos.totalValorPrincipal} hyphenationCallback={noPartir}>{total}</Text>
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
