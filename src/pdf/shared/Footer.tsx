import { Text, View } from '@react-pdf/renderer'
import { styles } from '../theme'

export interface FooterLayout {
  height: number
  letrasTop: number
  letrasLabelLeft: number
  letrasLabelWidth: number
  letrasValueLeft: number
  letrasValueWidth: number
  condicionTop: number
  condicionLabelLeft: number
  condicionLabelWidth: number
  condicionValueLeft: number
  observacionesTop: number
  observacionesLabelLeft: number
  observacionesLabelWidth: number
  observacionesValueLeft: number
  observacionesValueWidth: number
}

interface FooterProps {
  layout: FooterLayout
  letras: string
  condicion: string
  observaciones: string
  marginTop?: number
}

export function FiscalFooter({ layout, letras, condicion, observaciones, marginTop = 10 }: FooterProps) {
  const base = { fontSize: 7, lineHeight: 1.16 }
  return (
    <View style={[styles.roundedBox, { height: layout.height, width: 545, marginTop }]}>
      <Text
        style={[
          base,
          { position: 'absolute', left: layout.letrasLabelLeft, top: layout.letrasTop, width: layout.letrasLabelWidth, textAlign: 'right' },
        ]}
      >
        Valor en Letras:
      </Text>
      <Text style={[base, { position: 'absolute', left: layout.letrasValueLeft, top: layout.letrasTop, width: layout.letrasValueWidth }]}>
        {letras}
      </Text>

      <Text
        style={[
          base,
          {
            position: 'absolute',
            left: layout.condicionLabelLeft,
            top: layout.condicionTop,
            width: layout.condicionLabelWidth,
            textAlign: 'right',
          },
        ]}
      >
        Condición de la Operación:
      </Text>
      <Text style={[base, { position: 'absolute', left: layout.condicionValueLeft, top: layout.condicionTop, width: 165 }]}>
        {condicion}
      </Text>

      <Text
        style={[
          base,
          {
            position: 'absolute',
            left: layout.observacionesLabelLeft,
            top: layout.observacionesTop,
            width: layout.observacionesLabelWidth,
            textAlign: 'right',
          },
        ]}
      >
        Observaciones:
      </Text>
      <Text
        style={[
          base,
          {
            position: 'absolute',
            left: layout.observacionesValueLeft,
            top: layout.observacionesTop,
            width: layout.observacionesValueWidth,
          },
        ]}
      >
        {observaciones}
      </Text>
    </View>
  )
}

export interface ResponsablesProps {
  emisorNombre: string
  emisorDocumento: string
  receptorNombre: string
  receptorDocumento: string
}

export function ResponsablesBox(props: ResponsablesProps) {
  const base = { fontSize: 7, lineHeight: 1.16 }
  const row = (top: number, responsable: string, nombre: string, documento: string) => (
    <>
      <Text style={[base, { position: 'absolute', left: 8, top, width: 119, textAlign: 'right' }]}>{responsable}</Text>
      <Text style={[base, { position: 'absolute', left: 131, top }]}>{nombre}</Text>
      <Text style={[base, { position: 'absolute', left: 341, top, width: 96, textAlign: 'right' }]}>
        N° de Documento:
      </Text>
      <Text style={[base, { position: 'absolute', left: 441, top }]}>{documento}</Text>
    </>
  )

  return (
    <View style={[styles.roundedBox, { width: 545, height: 30, marginTop: 5 }]}>
      {row(4.8, 'Responsable por parte del emisor:', props.emisorNombre, props.emisorDocumento)}
      {row(19.8, 'Responsable por parte del Receptor:', props.receptorNombre, props.receptorDocumento)}
    </View>
  )
}
