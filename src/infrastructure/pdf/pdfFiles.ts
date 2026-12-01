import type { DteDocument } from '../../domain/documents/dte'

export function construirUrlQr(document: DteDocument): string {
  const { ambiente, codigoGeneracion, fecEmi } = document.identificacion
  const params = new URLSearchParams({
    ambiente: String(ambiente ?? '01'),
    codGen: codigoGeneracion,
    fechaEmi: String(fecEmi ?? '').slice(0, 10),
  })
  return `https://admin.factura.gob.sv/consultaPublica?${params.toString()}`
}

export function nombreArchivoPdf(document: DteDocument): string {
  return `DTE-${document.identificacion.tipoDte}-${document.identificacion.codigoGeneracion}.pdf`
}

export function descargarBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = window.document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  window.document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export async function imprimirBlob(blob: Blob) {
  const url = URL.createObjectURL(blob)
  const frame = window.document.createElement('iframe')
  frame.style.position = 'fixed'
  frame.style.right = '0'
  frame.style.bottom = '0'
  frame.style.width = '0'
  frame.style.height = '0'
  frame.style.border = '0'
  frame.src = url
  frame.onload = () => {
    const win = frame.contentWindow
    if (win) {
      win.focus()
      win.print()
    }
  }
  window.document.body.appendChild(frame)
  setTimeout(() => {
    frame.remove()
    URL.revokeObjectURL(url)
  }, 60000)
}
