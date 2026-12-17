import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { documentoPresupuesto, type DocumentoPresupuesto } from '../../infrastructure/http/presupuestos'
import { descargarBlob, imprimirBlob } from '../../infrastructure/pdf/pdfFiles'
import { Button } from '../ui/Button'
import { DialogoVistaPrevia } from './DialogoVistaPrevia'
import { estadosPresupuesto } from './estadosPresupuesto'

const PdfPreview = lazy(() => import('../documents/components/PdfPreview').then(m => ({ default: m.PdfPreview })))
const preparando = 'Preparando vista previa…'
const inaccesible = 'No pudimos abrir esta versión del presupuesto.'
const sinPermiso = 'Ya no tienes permiso para ver, imprimir o descargar este presupuesto.'
const errorDescarga = 'No se pudo descargar el PDF. Inténtalo de nuevo.'
const clasificaciones = {
  comercial: 'Copia comercial vigente', interno: 'Uso interno · No enviar',
  vencido: 'Copia histórica · Vencido · No enviar', sustituido: 'Copia histórica · Sustituido · No enviar',
}
type Accion = 'imprimir' | 'descargar' | 'abrir'
type Vista = { datos: DocumentoPresupuesto; blob: Blob; url: string }

function bloqueoExportacion({ estado, uso }: Pick<DocumentoPresupuesto, 'estado' | 'uso'>): string | undefined {
  if (estado === 'aprobado' && uso === 'comercial') return undefined
  if (uso === 'vencido' || uso === 'sustituido') return 'Esta copia histórica solo se puede consultar.'
  return estado === 'aprobado' ? 'Solo puedes descargar o imprimir la versión comercial vigente.'
    : 'Podrás descargar o imprimir esta versión cuando esté aprobada y comercialmente vigente.'
}

export function VistaPreviaPresupuesto({ id, version, origen, cerrar }: {
  id: number; version: number; origen?: HTMLButtonElement; cerrar: () => void
}) {
  const [vista, setVista] = useState<Vista>()
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [intento, reintentar] = useState(0)
  const operacion = useRef<AbortController>(null)
  const avisoError = useRef<HTMLParagraphElement>(null)

  useEffect(() => () => { if (vista) URL.revokeObjectURL(vista.url) }, [vista])
  useEffect(() => () => operacion.current?.abort(), [])
  useEffect(() => {
    if (error && !vista) avisoError.current?.focus()
  }, [error, vista])

  useEffect(() => {
    if (!origen) return
    const controller = new AbortController()
    operacion.current = controller
    const { signal } = controller
    obtener(id, signal).then(datos => preparar(datos, signal)).then(nueva => {
      if (nueva) setVista(nueva)
    }).catch(causa => {
      if (!signal.aborted) setError(causa instanceof ApiError && [401, 403].includes(causa.status) ? sinPermiso : inaccesible)
    })
    return () => controller.abort()
  }, [id, intento, origen])

  async function ejecutar(accion: Accion) {
    if (!vista || ocupado || bloqueoExportacion(vista.datos)) return
    const pestaña = accion === 'abrir' ? window.open('', '_blank') : null
    if (accion === 'abrir' && !pestaña) {
      setError('No se pudo abrir el PDF. Permite las ventanas emergentes o usa Descargar PDF.')
      return
    }
    if (pestaña) pestaña.opener = null
    const controller = new AbortController()
    const { signal } = controller
    operacion.current = controller
    setOcupado(true)
    setAviso('')
    setError('')
    let abierto = false
    try {
      const datos = await obtener(id, signal)
      if (signal.aborted) return
      if (bloqueoExportacion(datos) || JSON.stringify(datos) !== JSON.stringify(vista.datos)) {
        setVista(undefined)
        setAviso('El presupuesto cambió. Revisa la vista previa actualizada antes de continuar.')
        const nueva = await preparar(datos, signal)
        if (nueva) setVista(nueva)
        return
      }
      if (pestaña) {
        const url = URL.createObjectURL(vista.blob)
        pestaña.location.replace(url)
        abierto = true
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
      } else if (accion === 'imprimir') await imprimirBlob(vista.blob)
      else descargarBlob(vista.blob, `Presupuesto-P-${datos.referencia}.pdf`)
    } catch (causa) {
      if (signal.aborted) return
      if (causa instanceof ApiError && [401, 403, 404].includes(causa.status)) {
        setVista(undefined)
        setError(causa.status === 404 ? inaccesible : sinPermiso)
      } else {
        setError(accion === 'descargar' ? errorDescarga : 'No se pudo abrir el PDF para imprimir. Inténtalo de nuevo.')
      }
    } finally {
      if (pestaña && !abierto) pestaña.close()
      if (!signal.aborted) setOcupado(false)
    }
  }

  function descartarVista() {
    operacion.current?.abort()
    setVista(undefined)
    setError('')
    setAviso('')
    setOcupado(false)
    cerrar()
  }

  return <DialogoVistaPrevia version={version} origen={origen} cerrar={descartarVista}
    subtitulo={vista ? `P-${vista.datos.referencia} · Versión ${vista.datos.numeroVersion}` : `Versión ${version}`}>
    {origen && <div className="space-y-3 p-4 sm:p-5">
      {aviso && <p role="status" className="rounded-lg border border-warn-line bg-warn-soft px-3 py-2 text-sm text-warn">{aviso}</p>}
      {error && <p role="alert" tabIndex={-1} ref={avisoError}
        className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      {ocupado && <p role="status" className="text-sm text-slate">Verificando el acceso al presupuesto…</p>}
      {vista && <div className={`rounded-xl bg-(--estado-suave) px-4 py-3 text-sm text-(--estado) ${
        bloqueoExportacion(vista.datos) ? 'estado-observado' : 'estado-aprobado'}`}>
        <p className="font-semibold">{bloqueoExportacion(vista.datos) ? '!' : '✓'} {clasificaciones[vista.datos.uso]}</p>
        {vista.datos.validoHasta && <p>
          {vista.datos.vencido ? 'Vigencia vencida el' : 'Válido hasta'} {vista.datos.validoHasta.split('-').reverse().join('/')}
        </p>}
      </div>}
      {vista ? <Suspense fallback={<p role="status">{preparando}</p>}>
        <PdfPreview key={vista.url} archivo={vista} ocupado={ocupado} title="Presupuesto" mostrarInfo={false}
          bloqueoExportacion={bloqueoExportacion(vista.datos)}
          subtitle={`P-${vista.datos.referencia} · Versión ${vista.datos.numeroVersion} · ${estadosPresupuesto[vista.datos.estado]}`}
          ejecutar={accion => void ejecutar(accion)} />
      </Suspense> : error
        ? <Button variant="secondary" onClick={() => { setError(''); reintentar(n => n + 1) }}>Reintentar</Button>
        : <p role="status">{preparando}</p>}
      <Button variant="secondary" size="md" onClick={descartarVista}>Volver al detalle</Button>
    </div>}
  </DialogoVistaPrevia>
}

async function obtener(id: number, signal: AbortSignal) {
  const datos = await documentoPresupuesto(id, AbortSignal.any([signal, AbortSignal.timeout(15_000)]))
  if (datos.id !== id) throw new Error(inaccesible)
  return datos
}

async function preparar(datos: DocumentoPresupuesto, signal: AbortSignal): Promise<Vista | undefined> {
  if (signal.aborted) return
  const { generarPresupuestoPdf } = await import('../../infrastructure/pdf/presupuestoPdf')
  const blob = await generarPresupuestoPdf(datos)
  if (!signal.aborted) return { datos, blob, url: URL.createObjectURL(blob) }
}
