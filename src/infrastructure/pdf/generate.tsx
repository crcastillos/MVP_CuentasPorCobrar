import { pdf } from '@react-pdf/renderer'
import QRCode from 'qrcode'
import type { DteDocument } from '../../domain/documents/dte'
import { construirUrlQr } from './pdfFiles'
import { DtePdfDocument } from './DtePdf'
import type { DtePdfVariant } from './fiscalModel'

export async function generarQrDataUrl(document: DteDocument): Promise<string> {
  return QRCode.toDataURL(construirUrlQr(document), {
    errorCorrectionLevel: 'M',
    margin: 0,
    width: 420,
    color: { dark: '#000000ff', light: '#ffffffff' },
  })
}

export async function generarPdf(document: DteDocument, variant: DtePdfVariant = 'estandar'): Promise<Blob> {
  const qrDataUrl = await generarQrDataUrl(document)
  return pdf(<DtePdfDocument document={document} qrDataUrl={qrDataUrl} variant={variant} />).toBlob()
}

/** Genera las dos variantes de la representación gráfica compartiendo el mismo QR. */
export async function generarPdfs(document: DteDocument): Promise<Record<DtePdfVariant, Blob>> {
  const qrDataUrl = await generarQrDataUrl(document)
  const estandar = await pdf(<DtePdfDocument document={document} qrDataUrl={qrDataUrl} variant="estandar" />).toBlob()
  const institucional = await pdf(<DtePdfDocument document={document} qrDataUrl={qrDataUrl} variant="institucional" />).toBlob()
  return { estandar, institucional }
}
