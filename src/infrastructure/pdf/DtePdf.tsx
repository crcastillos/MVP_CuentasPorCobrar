import type { DteDocument } from '../../domain/documents/dte'
import {
  ComprobanteCreditoFiscalV3,
  ComprobanteCreditoFiscalV4,
  FacturaV2,
  NotaCreditoV4,
} from './templates'

export function DtePdfDocument({ document, qrDataUrl }: { document: DteDocument; qrDataUrl: string }) {
  const key = `${document.identificacion.tipoDte}-${document.identificacion.version}`
  switch (key) {
    case '01-2':
      return <FacturaV2 document={document} qrDataUrl={qrDataUrl} />
    case '03-3':
      return <ComprobanteCreditoFiscalV3 document={document} qrDataUrl={qrDataUrl} />
    case '03-4':
      return <ComprobanteCreditoFiscalV4 document={document} qrDataUrl={qrDataUrl} />
    case '05-4':
      return <NotaCreditoV4 document={document} qrDataUrl={qrDataUrl} />
    default:
      throw new Error(`No existe una plantilla para el DTE ${key}.`)
  }
}
