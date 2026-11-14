import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { listDocuments, getDocumentJson, uploadDocument, type DocumentListItem } from '../api/dte'
import { useGeneratedPdf } from '../hooks/useGeneratedPdf'
import { PdfPreview } from './PdfPreview'
import { validarEstructuraDte } from '../lib/dteValidation'
import { nombreArchivoPdf } from '../lib/pdfFiles'
import { getTemplate } from '../pdf/registry'
import type { DteDocument } from '../types/dte'

export interface LocalDocumento {
  raw: unknown
  fileName: string
}

interface ConnectedPanelProps {
  currentDocument: LocalDocumento | null
}

export function ConnectedPanel({ currentDocument }: ConnectedPanelProps) {
  const { email, login, logout } = useAuth()
  return email ? (
    <DocumentosGuardados email={email} onLogout={logout} currentDocument={currentDocument} />
  ) : (
    <LoginForm onLogin={login} />
  )
}

function LoginForm({ onLogin }: { onLogin: (email: string, password: string) => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onLogin(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible iniciar sesión.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <h2 className="font-display text-[15px] font-semibold text-navy">Acceder a documentos guardados</h2>
      <p className="mt-1 text-[12px] text-slate">Inicia sesión para guardar y reabrir tus DTE persistidos.</p>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-2">
        <input
          className="rounded-lg border border-line px-3 py-2 text-[13px] text-ink"
          type="email"
          placeholder="Correo"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="rounded-lg border border-line px-3 py-2 text-[13px] text-ink"
          type="password"
          placeholder="Contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error ? <p className="text-[12px] text-danger">{error}</p> : null}
        <button
          className="mt-1 rounded-lg bg-navy px-4 py-2 text-[13px] font-medium text-white disabled:opacity-60"
          type="submit"
          disabled={busy}
        >
          {busy ? 'Iniciando…' : 'Iniciar sesión'}
        </button>
      </form>
    </section>
  )
}

function DocumentosGuardados({
  email,
  onLogout,
  currentDocument,
}: {
  email: string
  onLogout: () => Promise<void>
  currentDocument: LocalDocumento | null
}) {
  const [items, setItems] = useState<DocumentListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [document, setDocument] = useState<DteDocument | null>(null)
  const [fileName, setFileName] = useState('')
  const [subtitle, setSubtitle] = useState('')

  const pdf = useGeneratedPdf(document)

  const cargar = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await listDocuments()
      setItems(res.items)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible cargar los documentos.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const guardar = useCallback(async () => {
    if (!currentDocument) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await uploadDocument(currentDocument.raw)
      setNotice(`Documento guardado: ${currentDocument.fileName}`)
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible guardar el documento.')
    } finally {
      setSaving(false)
    }
  }, [currentDocument, cargar])

  const abrir = useCallback(async (item: DocumentListItem) => {
    setError(null)
    setNotice(null)
    try {
      const json = await getDocumentJson(item.id)
      const doc = validarEstructuraDte(json)
      const template = getTemplate(doc.identificacion.tipoDte, doc.identificacion.version)
      setDocument(doc)
      setFileName(nombreArchivoPdf(doc))
      setSubtitle(template ? `${template.name} · ${template.shortName} Ver. ${template.version}` : 'Representación gráfica')
    } catch (err) {
      setDocument(null)
      setError(err instanceof Error ? err.message : 'No fue posible abrir el documento.')
    }
  }, [])

  return (
    <section className="rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <h2 className="font-display text-[15px] font-semibold text-navy">Documentos guardados</h2>
          <p className="text-[11px] text-slate">Conectado como {email}</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="rounded-lg border border-line px-3 py-1.5 text-[12px] text-navy" onClick={() => void cargar()}>
            Actualizar
          </button>
          <button className="rounded-lg border border-line px-3 py-1.5 text-[12px] text-navy" onClick={() => void onLogout()}>
            Salir
          </button>
        </div>
      </div>

      <div className="p-4">
        {currentDocument ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal/30 bg-teal-soft/40 px-3 py-2">
            <span className="min-w-0 truncate text-[12px] text-navy">
              Documento actual: <span className="font-mono">{currentDocument.fileName}</span>
            </span>
            <button
              className="rounded-lg bg-navy px-3 py-1.5 text-[12px] font-medium text-white disabled:opacity-60"
              onClick={() => void guardar()}
              disabled={saving}
            >
              {saving ? 'Guardando…' : 'Guardar en servidor'}
            </button>
          </div>
        ) : null}

        {notice ? <p className="mb-3 text-[12px] text-[#0a7c6c]">{notice}</p> : null}
        {loading ? <p className="text-[12px] text-slate">Cargando…</p> : null}
        {!loading && items.length === 0 ? (
          <p className="text-[12px] text-slate">No hay documentos guardados.</p>
        ) : null}
        {items.length > 0 ? (
          <ul className="space-y-1.5">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-left hover:bg-[#fbfdff]"
                  onClick={() => void abrir(item)}
                >
                  <span className="font-mono text-[12px] text-navy">
                    DTE-{item.tipoDte} Ver. {item.version} · {item.numeroControl}
                  </span>
                  <span className="text-[11px] text-slate">{item.emisorNombre}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {error ? <p className="mt-3 text-[12px] text-danger">{error}</p> : null}

        {pdf.status === 'loading' ? (
          <p className="mt-4 text-[12px] text-slate">Generando representación gráfica…</p>
        ) : null}
        {pdf.status === 'ready' && pdf.url && pdf.blob ? (
          <div className="mt-4 overflow-hidden rounded-2xl">
            <PdfPreview url={pdf.url} blob={pdf.blob} fileName={fileName} title="Representación gráfica del DTE" subtitle={subtitle} />
          </div>
        ) : null}
      </div>
    </section>
  )
}
