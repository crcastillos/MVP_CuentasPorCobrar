import { Image, Text, View } from '@react-pdf/renderer'
import type { DteIdentificacion } from '../../../domain/documents/dte'
import { formatDate } from '../../../shared/format'
import { styles } from '../theme'

interface DocumentHeaderProps {
  identificacion: DteIdentificacion
  documentTitle: string
  qrDataUrl: string
  selloRecibido?: string | null
  variant: 'classic' | 'compact'
}

const MODELO_FACTURACION: Record<number, string> = { 1: 'Previo', 2: 'Diferido' }
const TIPO_TRANSMISION: Record<number, string> = { 1: 'Normal', 2: 'Contingencia' }

export function DocumentHeader({ identificacion, documentTitle, qrDataUrl, selloRecibido, variant }: DocumentHeaderProps) {
  const compact = variant === 'compact'
  const titleTop = compact ? 33.7 : 48.7
  const subtitleTop = compact ? 47.7 : 62.7
  const qrTop = compact ? 63 : 78
  const firstRowTop = compact ? 75.7 : 90.7
  const rowGap = 11

  const leftLabel = { position: 'absolute' as const, left: 20, width: 82, textAlign: 'right' as const }
  const leftValue = { position: 'absolute' as const, left: 106, width: 175 }
  const rightLabel = { position: 'absolute' as const, left: 300, width: 215, textAlign: 'right' as const }
  const rightValue = { position: 'absolute' as const, left: 519, width: 66 }

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: 612, height: 132 }}>
      <Text style={[styles.text, { position: 'absolute', left: 0, top: titleTop, width: 612, textAlign: 'center' }]}>
        DOCUMENTO TRIBUTARIO ELECTRÓNICO
      </Text>
      <Text style={[styles.text, { position: 'absolute', left: 0, top: subtitleTop, width: 612, textAlign: 'center' }]}>
        {documentTitle}
      </Text>

      <Image src={qrDataUrl} style={{ position: 'absolute', left: 282, top: qrTop, width: 47, height: 47 }} />

      <Text style={[styles.text, styles.bold, leftLabel, { top: firstRowTop }]}>Código de Generación:</Text>
      <Text style={[styles.text, leftValue, { top: firstRowTop }]}>{identificacion.codigoGeneracion}</Text>

      <Text style={[styles.text, styles.bold, leftLabel, { top: firstRowTop + rowGap }]}>Número de Control :</Text>
      <Text style={[styles.text, leftValue, { top: firstRowTop + rowGap }]}>{identificacion.numeroControl}</Text>

      <Text style={[styles.text, styles.bold, leftLabel, { top: firstRowTop + rowGap * 2 }]}>Sello de Recepción:</Text>
      <Text style={[styles.text, { ...leftValue, fontSize: 6 }, { top: firstRowTop + rowGap * 2 + 1.7 }]}>
        {selloRecibido ?? ''}
      </Text>

      <Text style={[styles.text, rightLabel, { top: firstRowTop }]}>Modelo de Facturación:</Text>
      <Text style={[styles.text, rightValue, { top: firstRowTop }]}>
        {MODELO_FACTURACION[identificacion.tipoModelo] ?? '-'}
      </Text>

      <Text style={[styles.text, rightLabel, { top: firstRowTop + rowGap }]}>Tipo de Transmisión:</Text>
      <Text style={[styles.text, rightValue, { top: firstRowTop + rowGap }]}>
        {TIPO_TRANSMISION[identificacion.tipoOperacion] ?? '-'}
      </Text>

      <Text style={[styles.text, rightLabel, { top: firstRowTop + rowGap * 2 }]}>Fecha y Hora de Generación:</Text>
      <Text style={[styles.text, rightValue, { top: firstRowTop + rowGap * 2 }]}>
        {`${formatDate(identificacion.fecEmi)} ${identificacion.horEmi}`}
      </Text>
    </View>
  )
}
