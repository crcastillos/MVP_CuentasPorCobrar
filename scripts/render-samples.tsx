import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToBuffer } from '@react-pdf/renderer'
import QRCode from 'qrcode'
import { DtePdfDocument } from '../src/infrastructure/pdf/DtePdf'
import { validarEstructuraDte } from '../src/domain/documents/dteValidation'
import { construirUrlQr } from '../src/infrastructure/pdf/pdfFiles'

const sourceDir = process.argv[2]
const outputDir = process.argv[3] ?? 'G:/tmp/render'

mkdirSync(outputDir, { recursive: true })

const files = readdirSync(sourceDir).filter((file) => file.toLowerCase().endsWith('.json'))

for (const file of files) {
  const raw = JSON.parse(readFileSync(join(sourceDir, file), 'utf8').replace(/^\uFEFF/, ''))
  const document = validarEstructuraDte(raw)
  const key = `${document.identificacion.tipoDte}-${document.identificacion.version}`
  if (!['01-2', '03-3', '03-4', '05-4'].includes(key)) {
    console.log('skip', file, key)
    continue
  }
  const qr = await QRCode.toDataURL(construirUrlQr(document), { margin: 0, width: 420 })
  const buffer = await renderToBuffer(<DtePdfDocument document={document} qrDataUrl={qr} />)
  const name = `render_${key}_${file.replace(/\.json$/i, '')}.pdf`
  writeFileSync(join(outputDir, name), buffer)
  console.log('ok', name)
}
