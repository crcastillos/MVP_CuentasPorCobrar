import { Font } from '@react-pdf/renderer'
import interRegular from './inter/Inter-Regular.woff?url'
import interMedium from './inter/Inter-Medium.woff?url'
import interSemiBold from './inter/Inter-SemiBold.woff?url'
import interBold from './inter/Inter-Bold.woff?url'
import logo from '/logo-innovasal.png?url'

export const coloresInnovasal = {
  texto: '#233138',
  secundario: '#334155',
  tenue: '#475569',
  metadatos: '#64748B',
  acento: '#007078',
  separadorTurquesa: '#99C6C9',
  superficie: '#F8FAFC',
  borde: '#E2E8F0',
}

export const margenCartaInnovasal = 42.5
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
