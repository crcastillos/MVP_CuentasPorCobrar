import { useRef, useState } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { confirmarInvalidacion, previsualizarInvalidacion, type PreviaInvalidacion } from '../../infrastructure/http/invalidacion'
import { InvalidacionDialog, type CapturaInvalidacion } from './InvalidacionDialog'

export function InvalidacionDte({ id, cerrar, guardado }: { id: number; cerrar: () => void; guardado: () => void }) {
  const [previa, setPrevia] = useState<PreviaInvalidacion>()
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState('')
  const clave = useRef(crypto.randomUUID())
  const bloqueo = useRef(false)
  async function revisar(datos: CapturaInvalidacion) {
    if (bloqueo.current) return
    bloqueo.current = true; setOcupado(true); setError('')
    try { setPrevia(await previsualizarInvalidacion(id, { ...datos, verificacion: { ...datos.verificacion, resultado: 'recibido' } })) }
    catch (e) { setError(e instanceof ApiError ? e.message : 'No pudimos revisar la invalidación. Intenta de nuevo.') }
    finally { bloqueo.current = false; setOcupado(false) }
  }
  async function confirmar(datos: CapturaInvalidacion) {
    if (!previa?.puedeConfirmar || bloqueo.current) return
    bloqueo.current = true; setOcupado(true); setError('')
    try {
      await confirmarInvalidacion(id, { ...datos, verificacion: { ...datos.verificacion, resultado: 'recibido' }, clave: clave.current, revision: previa.revision })
      guardado()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No pudimos confirmar el resultado. Reintenta con los mismos datos.')
    } finally { bloqueo.current = false; setOcupado(false) }
  }
  return <InvalidacionDialog cerrar={cerrar} revisar={datos => void revisar(datos)} confirmar={datos => void confirmar(datos)}
    previa={previa} ocupado={ocupado} error={error} />
}
