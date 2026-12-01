import { useEffect, useRef, useState } from 'react'
import type { DteDocument } from '../../../domain/documents/dte'


interface PdfState {
  status: 'idle' | 'loading' | 'ready' | 'error'
  blob?: Blob
  url?: string
  error?: string
}

const cache = new Map<string, { blob: Blob; url: string }>()

export function useGeneratedPdf(document: DteDocument | null) {
  const [state, setState] = useState<PdfState>({ status: 'idle' })
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (!document) {
      setState({ status: 'idle' })
      return
    }

    const key = document.identificacion.codigoGeneracion
    const cached = cache.get(key)
    if (cached) {
      setState({ status: 'ready', blob: cached.blob, url: cached.url })
      return
    }

    let cancelled = false
    setState({ status: 'loading' })

    import('../../../infrastructure/pdf/generate')
      .then(({ generarPdf }) => generarPdf(document))
      .then((blob) => {
        if (cancelled) return
        const url = URL.createObjectURL(blob)
        cache.set(key, { blob, url })
        setState({ status: 'ready', blob, url })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = error instanceof Error ? error.message : 'No fue posible generar el PDF.'
        setState({ status: 'error', error: message })
      })

    return () => {
      cancelled = true
    }
  }, [document])

  return state
}
