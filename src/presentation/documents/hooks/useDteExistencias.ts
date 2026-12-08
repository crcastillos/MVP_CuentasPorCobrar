import { useEffect, useState } from 'react'
import type { DteFileEntry } from '../../../domain/documents/dte'
import { checkDocumentsExist } from '../../../infrastructure/http/dte'

/**
 * Verifica en el servidor cuáles DTE cargados ya están almacenados.
 * Si la consulta falla, devuelve el conjunto previo para no ocultar la acción de guardar.
 */
export function useDteExistencias(entries: DteFileEntry[]): ReadonlySet<string> {
  const [existentes, setExistentes] = useState<ReadonlySet<string>>(() => new Set())

  useEffect(() => {
    const codigos = Array.from(new Set(
      entries.flatMap((entry) => entry.document ? [entry.document.identificacion.codigoGeneracion] : []),
    ))
    if (codigos.length === 0) return

    const controller = new AbortController()
    checkDocumentsExist(codigos, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setExistentes(new Set(data.existentes))
      })
      .catch(() => {
        // Sin verificación se conserva el estado actual: la acción de guardar sigue activa.
      })
    return () => controller.abort()
  }, [entries])

  return existentes
}
