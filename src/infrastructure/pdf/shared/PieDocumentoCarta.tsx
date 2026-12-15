import { StyleSheet, Text, View } from '@react-pdf/renderer'
import { coloresInnovasal, fuenteInnovasal, margenCartaInnovasal } from './estiloInnovasal'

const estilos = StyleSheet.create({
  pie: {
    position: 'absolute', top: 743, left: margenCartaInnovasal, right: margenCartaInnovasal, height: 24,
    borderTopWidth: 0.75, borderTopColor: coloresInnovasal.borde, paddingTop: 8,
    flexDirection: 'row', justifyContent: 'space-between',
  },
  texto: { fontFamily: fuenteInnovasal, fontSize: 9, color: coloresInnovasal.metadatos },
})

export function PieDocumentoCarta({ referencia }: { referencia: string }) {
  return <View fixed style={estilos.pie}>
    <Text style={estilos.texto}>{referencia}</Text>
    <Text style={estilos.texto} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
  </View>
}
