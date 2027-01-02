import { useCallback, useRef, useState } from 'react'
import { detallePendiente, registrarDisposicion, type PendienteConteo } from '../../infrastructure/http/conteos'
import { ApiError } from '../../infrastructure/http/client'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { FormDialog } from '../ui/FormDialog'
import { Button } from '../ui/Button'
import { ErrorState, LoadingState } from '../ui/States'
import { DisposicionCaptura, type DisposicionDatos } from './DisposicionCaptura'

export function BajaPendiente({ origen, cerrado, guardado }: { origen: PendienteConteo; cerrado: () => void; guardado: () => void }) {
  const leer = useCallback((s: AbortSignal) => detallePendiente(origen.ingresoLineaId, s), [origen.ingresoLineaId])
  const consulta = useLecturaFinanciera(leer)
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false), [conflicto, setConflicto] = useState(false)
  const intento = useRef<{ huella: string; clave: string } | null>(null)
  async function guardar(datos: DisposicionDatos) {
    if (!consulta.data || consulta.consultando || ocupado || conflicto) return
    const huella = JSON.stringify({ ...datos, revision: consulta.data.revision })
    if (intento.current?.huella !== huella) intento.current = { huella, clave: crypto.randomUUID() }
    setOcupado(true); setError('')
    try {
      await registrarDisposicion({ ...datos, clave: intento.current.clave, revision: consulta.data.revision, verificacionFisica: true })
      guardado()
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) { setConflicto(true); setError('El inventario cambió. Actualiza el saldo y revisa la captura antes de confirmar.') }
      else setError(e instanceof Error ? e.message : 'No pudimos confirmar la baja. Reintenta con los mismos datos.')
    } finally { setOcupado(false) }
  }
  return <FormDialog open title="Baja o recuperación" size="lg" onClose={cerrado} saving={ocupado}>
    {consulta.error ? <ErrorState message="No pudimos consultar el origen." onRetry={consulta.recargar} /> : !consulta.data ? <LoadingState label="Consultando saldo…" /> : <>
      <DisposicionCaptura recuperacion origen={{ ...origen, ...consulta.data }} cerrar={cerrado} confirmar={d => void guardar(d)} bloqueado={ocupado || conflicto || consulta.consultando || !!consulta.error} />
      {error && <p role="alert" className="text-danger">{error}</p>}
      {conflicto && <Button variant="secondary" onClick={() => { consulta.recargar(); setConflicto(false); setError('Revisa la captura con el saldo actualizado.') }}>Actualizar saldo</Button>}
    </>}
  </FormDialog>
}
