import { Font } from '@react-pdf/renderer'
import interRegular from './inter/Inter-Regular.woff?url'
import interMedium from './inter/Inter-Medium.woff?url'
import interSemiBold from './inter/Inter-SemiBold.woff?url'
import interBold from './inter/Inter-Bold.woff?url'
import logo from '/logo-innovasal.png?url'

export const coloresInnovasal = {
  texto: '#0B2241',
  secundario: '#475569',
  tenue: '#64748B',
  metadatos: '#64748B',
  borde: '#DCE4EC',
  lineaSutil: '#EDF2F6',
  lineaFuerte: '#CBD5E1',
  superficie: '#FFFFFF',
}

export const margenCartaInnovasal = 56.16
export const fuenteInnovasal = 'Inter Innovasal'
export const logoInnovasal = logo

Font.register({
  family: fuenteInnovasal,
  fonts: [
    { src: interRegular, fontWeight: 400 },
    { src: interMedium, fontWeight: 500 },
    { src: interSemiBold, fontWeight: 600 },
    { src: interBold, fontWeight: 700 },
  ],
})
