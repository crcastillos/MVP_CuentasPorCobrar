import { pdf } from '@react-pdf/renderer'
import QRCode from 'qrcode'
import type { DteDocument } from '../../domain/documents/dte'
import { construirUrlQr } from './pdfFiles'
import { DtePdfDocument } from './DtePdf'

export async function generarQrDataUrl(document: DteDocument): Promise<string> {
  return QRCode.toDataURL(construirUrlQr(document), {
    errorCorrectionLevel: 'M',
    margin: 0,
    width: 420,
    color: { dark: '#000000ff', light: '#ffffffff' },
  })
}

export async function generarPdf(document: DteDocument): Promise<Blob> {
  const qrDataUrl = await generarQrDataUrl(document)
  return pdf(<DtePdfDocument document={document} qrDataUrl={qrDataUrl} />).toBlob()
}
