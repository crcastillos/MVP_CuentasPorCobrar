import { useCallback, useMemo, useState } from 'react'
import type { DteFileEntry } from '../../../domain/documents/dte'
import { leerArchivosDte } from '../../../infrastructure/browser/dteFiles'

const mergeEntries = (prev: DteFileEntry[], next: DteFileEntry[]) => {
  const byName = new Map(prev.map((entry) => [entry.fileName, entry]))
  next.forEach((entry) => byName.set(entry.fileName, entry))
  return Array.from(byName.values())
}

export function useDteWorkspace() {
  const [entries, setEntries] = useState<DteFileEntry[]>([])
  const [discarded, setDiscarded] = useState<string[]>([])
  const [isReading, setIsReading] = useState(false)
  const [selectedName, setSelectedName] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const addFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return
      setIsReading(true)
      try {
        const { entries: nuevos, descartados } = await leerArchivosDte(files)
        const merged = mergeEntries(entries, nuevos)

        setEntries(merged)
        setSelectedName((current) => {
          if (current && merged.some((entry) => entry.fileName === current)) return current
          const primeroValido = nuevos.find((entry) => entry.document)
          return primeroValido?.fileName ?? nuevos[0]?.fileName ?? merged[0]?.fileName ?? null
        })
        setDiscarded(descartados)

        const validos = nuevos.filter((entry) => entry.document).length
        const invalidos = nuevos.length - validos
        const partes: string[] = []
        if (validos) partes.push(`${validos} ${validos === 1 ? 'archivo válido' : 'archivos válidos'}`)
        if (invalidos) partes.push(`${invalidos} con errores de validación`)
        if (descartados.length) {
          partes.push(
            `${descartados.length} ${descartados.length === 1 ? 'no es JSON y se omitió' : 'no son JSON y se omitieron'}`,
          )
        }
        setNotice(partes.length ? `Se leyeron ${partes.join(' · ')}.` : 'No se encontraron archivos JSON.')
      } finally {
        setIsReading(false)
      }
    },
    [entries],
  )

  const removeEntry = useCallback(
    (fileName: string) => {
      const next = entries.filter((entry) => entry.fileName !== fileName)
      setEntries(next)
      setSelectedName((current) => (current === fileName ? (next[0]?.fileName ?? null) : current))
    },
    [entries],
  )

  const clear = useCallback(() => {
    setEntries([])
    setDiscarded([])
    setSelectedName(null)
    setNotice(null)
  }, [])

  const selected = useMemo(
    () => entries.find((entry) => entry.fileName === selectedName) ?? null,
    [entries, selectedName],
  )

  return {
    entries,
    discarded,
    isReading,
    selected,
    selectedName,
    notice,
    addFiles,
    removeEntry,
    clear,
    select: setSelectedName,
  }
}
