import { useCallback, useRef, useState } from 'react'
import { consultarReintegros, registrarReintegro } from '../../infrastructure/http/reintegros'
import { opcionesIngreso } from '../../infrastructure/http/inventario'
import { ApiError } from '../../infrastructure/http/client'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { ErrorState, LoadingState } from '../ui/States'
import { FormDialog } from '../ui/FormDialog'
import { Button } from '../ui/Button'
import { ReintegroDialog, type ReintegroCaptura } from './ReintegroDialog'

export function ReintegroVenta({ ventaId, cerrar, guardado }: { ventaId: number; cerrar: () => void; guardado: () => void }) {
  const leer = useCallback(async (signal: AbortSignal) => {
    const [detalle, opciones] = await Promise.all([consultarReintegros(ventaId, signal), opcionesIngreso(signal)])
    return { detalle, estantes: opciones.estantes }
  }, [ventaId])
  const consulta = useLecturaFinanciera(leer)
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState('')
  const [incierto, setIncierto] = useState(false)
  const intento = useRef<{ huella: string; clave: string } | null>(null)
  const bloqueo = useRef(false)
  async function guardar(captura: ReintegroCaptura) {
    if (!consulta.data || bloqueo.current) return
    const huella = JSON.stringify(captura)
    if (incierto && intento.current?.huella !== huella) {
      setError('Reintenta con los mismos datos para confirmar el resultado anterior.'); return
    }
    if (intento.current?.huella !== huella) intento.current = { huella, clave: crypto.randomUUID() }
    bloqueo.current = true; setOcupado(true); setError('')
    try {
      await registrarReintegro(ventaId, { ...captura, clave: intento.current.clave, revision: consulta.data.detalle.revision })
      guardado()
    } catch (e) {
      if (e instanceof ApiError && e.status < 500) {
        setIncierto(false)
        setError(e.codigo === 'REINTEGRO_CAMBIO' ? 'La entrega cambió. Revisa las cantidades actuales antes de confirmar.' : e.message)
      } else { setIncierto(true); setError('No pudimos confirmar el resultado. Reintenta con los mismos datos.') }
    } finally { bloqueo.current = false; setOcupado(false) }
  }
  if (!consulta.data) return <FormDialog open title="Reintegrar mercancía no entregada" onClose={cerrar}
    footer={<Button variant="secondary" onClick={cerrar}>Cerrar</Button>}>
    {consulta.error ? <ErrorState message="No pudimos consultar el reintegro." onRetry={consulta.recargar} /> : <LoadingState label="Consultando mercancía…" />}
  </FormDialog>
  return <ReintegroDialog lineas={consulta.data.detalle.lineas}
    estantes={consulta.data.estantes.map(e => ({ id: e.id, nombre: `${e.bodega} · ${e.codigo} ${e.nombre ?? ''}` }))}
    cerrar={() => { if (!ocupado && !incierto) cerrar() }} confirmar={datos => void guardar(datos)}
    guardando={ocupado} errorServidor={error} />
}
