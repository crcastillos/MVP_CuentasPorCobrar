import { StyleSheet, Text, View } from '@react-pdf/renderer'
import { coloresInnovasal, fuenteInnovasal, margenCartaInnovasal } from './estiloInnovasal'

const estilos = StyleSheet.create({
  pie: {
    position: 'absolute', top: 733, left: margenCartaInnovasal, right: margenCartaInnovasal, height: 24,
    borderTopWidth: 0.75, borderTopColor: coloresInnovasal.borde, paddingTop: 7.5,
    flexDirection: 'row', justifyContent: 'space-between',
  },
  texto: { fontFamily: fuenteInnovasal, fontSize: 8.25, color: coloresInnovasal.tenue },
  referencia: { fontWeight: 600, color: coloresInnovasal.secundario },
})

export function PieDocumentoCarta({ referencia }: { referencia: string }) {
  return <View fixed style={estilos.pie}>
    <Text style={[estilos.texto, estilos.referencia]}>{referencia}</Text>
    {/* El render dinámico no debe llevar lineHeight: React-PDF omitiría la numeración. */}
    <Text style={estilos.texto} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
  </View>
}
