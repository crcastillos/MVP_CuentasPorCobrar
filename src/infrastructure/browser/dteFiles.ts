import type { DteDocument, DteFileEntry } from '../../domain/documents/dte'
import { advertenciasDte, DteValidationError, validarEstructuraDte } from '../../domain/documents/dteValidation'
import { getTemplate } from '../../application/documents/registry'

const MAX_BYTES = 6 * 1024 * 1024

const crearId = () => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `dte-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export const esArchivoJson = (file: File) => {
  const name = file.name.toLowerCase()
  return name.endsWith('.json') || file.type === 'application/json'
}

export interface ReadDteResult {
  entries: DteFileEntry[]
  descartados: string[]
}

export async function leerArchivosDte(files: File[]): Promise<ReadDteResult> {
  const descartados: string[] = []
  const jsonFiles = files.filter((file) => {
    if (!esArchivoJson(file)) {
      descartados.push(file.name)
      return false
    }
    return true
  })

  const entries = await Promise.all(jsonFiles.map((file) => leerArchivoDte(file)))
  return { entries, descartados }
}

async function leerArchivoDte(file: File): Promise<DteFileEntry> {
  const base: Omit<DteFileEntry, 'document' | 'error' | 'warnings'> = {
    id: crearId(),
    fileName: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    size: file.size,
    raw: null,
  }

  if (file.size > MAX_BYTES) {
    return {
      ...base,
      document: null,
      error: `El archivo supera el tamaño máximo admitido (${(MAX_BYTES / 1024 / 1024).toFixed(0)} MB).`,
      warnings: [],
    }
  }

  let texto: string
  try {
    texto = await file.text()
  } catch {
    return { ...base, document: null, error: 'No fue posible leer el archivo desde el dispositivo.', warnings: [] }
  }

  let raw: unknown
  try {
    raw = JSON.parse(texto.replace(/^\uFEFF/, ''))
  } catch (error) {
    const detalle = error instanceof Error ? error.message : 'contenido ilegible'
    return {
      ...base,
      document: null,
      error: `El archivo tiene extensión JSON pero su contenido no es un JSON válido (${detalle}).`,
      warnings: [],
    }
  }

  let document: DteDocument
  try {
    document = validarEstructuraDte(raw)
  } catch (error) {
    if (error instanceof DteValidationError) {
      return {
        ...base,
        raw,
        document: null,
        error: `El JSON no tiene la estructura esperada de un DTE:\n${error.findings.map((f) => `• ${f}`).join('\n')}`,
        warnings: [],
      }
    }
    return { ...base, raw, document: null, error: 'Ocurrió un error inesperado al validar el JSON.', warnings: [] }
  }

  const template = getTemplate(document.identificacion.tipoDte, document.identificacion.version)
  if (!template) {
    const tipo = document.identificacion.tipoDte
    return {
      ...base,
      raw,
      document,
      error: `El documento es un DTE tipo ${tipo}, pero no existe una plantilla de representación gráfica disponible para ese tipo.`,
      warnings: [],
    }
  }

  return { ...base, raw, document, error: null, warnings: advertenciasDte(document) }
}
