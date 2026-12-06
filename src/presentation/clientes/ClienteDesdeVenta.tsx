import { useCallback, useState } from 'react'
import { receptorDeVenta } from '../../infrastructure/http/clientes'
import { Button } from '../ui/Button'
import { FormDialog } from '../ui/FormDialog'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { ClienteDialog } from './ClienteDialog'

export function ClienteDesdeVenta({ id, mensaje, cerrar }: { id: number; mensaje?: string; cerrar?: () => void }) {
  const leer = useCallback((signal: AbortSignal) => receptorDeVenta(id, signal), [id])
  const consulta = useLecturaFinanciera(leer)
  const [editar, setEditar] = useState(false)
  const venta = consulta.data

  if (editar && venta) return <ClienteDialog venta={venta} documentoId={id}
    cerrar={() => setEditar(false)} guardado={() => { setEditar(false); consulta.recargar(); cerrar?.() }} />

  const accion = venta && !venta.existe ? (
    <Button size="sm" variant="secondary" onClick={() => setEditar(true)}>Guardar como cliente</Button>
  ) : venta?.existe && venta.coincidencias.some((c) => c.identificacion && !c.activo) ? (
    <p role="status" className="text-sm text-slate">El cliente ya está registrado y está inactivo.</p>
  ) : null
  const error = consulta.error ? <div className="flex flex-wrap items-center gap-2">
    <p role="alert" className="text-xs text-danger">{consulta.error}</p>
    <Button variant="secondary" size="sm" onClick={consulta.recargar}>Reintentar</Button>
  </div> : null

  if (mensaje && cerrar) return <FormDialog open title="DTE guardado" size="sm" onClose={cerrar}
    footer={<>{accion}<Button onClick={cerrar}>Entendido</Button></>}>
    <p className="text-sm text-ink">{mensaje}</p>
    {!venta && !error ? <p role="status" className="mt-2 text-xs text-slate">Consultando cliente…</p> : null}
    {error}
  </FormDialog>

  return accion || error
}
