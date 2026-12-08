import { useEffect, useRef, useState } from 'react'
import type { DteDocument } from '../../../domain/documents/dte'

export interface PdfVariant {
  blob: Blob
  url: string
}

interface PdfState {
  status: 'idle' | 'loading' | 'ready' | 'error'
  estandar?: PdfVariant
  institucional?: PdfVariant
  error?: string
}

const cache = new Map<string, { estandar: PdfVariant; institucional: PdfVariant }>()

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
      setState({ status: 'ready', ...cached })
      return
    }

    let cancelled = false
    setState({ status: 'loading' })

    import('../../../infrastructure/pdf/generate')
      .then(({ generarPdfs }) => generarPdfs(document))
      .then(({ estandar, institucional }) => {
        if (cancelled) return
        const variantes = {
          estandar: { blob: estandar, url: URL.createObjectURL(estandar) },
          institucional: { blob: institucional, url: URL.createObjectURL(institucional) },
        }
        cache.set(key, variantes)
        setState({ status: 'ready', ...variantes })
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
