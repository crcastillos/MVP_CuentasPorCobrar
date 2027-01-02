import { useState } from 'react'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { Input } from '@/presentation/shadcn/ui/input'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import type { PendienteConteo } from '../../infrastructure/http/conteos'

export type DisposicionDatos = { ingresoLineaId: number; accion: 'baja' | 'recuperacion'; cantidad: string; motivo: string; responsable: string; evidencia: string }
const decimal = (s: string) => /^\d+(?:\.\d{1,4})?$/.test(s) ? BigInt(s.split('.')[0]) * 10000n + BigInt((s.split('.')[1] ?? '').padEnd(4, '0')) : null
export function DisposicionCaptura({ origen, cerrar, confirmar, bloqueado, recuperacion = false }: { origen: PendienteConteo; cerrar: () => void; confirmar: (datos: DisposicionDatos) => void; bloqueado: boolean; recuperacion?: boolean }) {
  const [accion, setAccion] = useState<'baja' | 'recuperacion'>('baja')
  const [cantidad, setCantidad] = useState(''), [motivo, setMotivo] = useState(''), [responsable, setResponsable] = useState(''), [evidencia, setEvidencia] = useState('')
  const [revision, setRevision] = useState(false), [error, setError] = useState('')
  const [verificado, setVerificado] = useState(false)
  const [fechaHoy] = useState(() => {
    const hoy = new Intl.DateTimeFormat('en-CA',{timeZone:'America/El_Salvador',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
    return ['year','month','day'].map(t=>hoy.find(p=>p.type===t)?.value).join('-')
  })
  const vencido = origen.condicion === 'vencida' || Boolean(origen.caducidad && origen.caducidad < fechaHoy)
  function revisar() {
    const n = decimal(cantidad), max = decimal(origen.pendiente)
    if (n === null || n <= 0n || max === null || n > max || (origen.serie && n !== 10000n)) return setError('Indica una cantidad válida dentro del pendiente. Las series se resuelven completas.')
    if (!verificado || !motivo.trim() || !responsable.trim() || !evidencia.trim()) return setError('Confirma la verificación física y completa motivo, responsable y evidencia.')
    setError(''); setRevision(true)
  }
  return <section className="space-y-4">
    <p>Producto {origen.productoId} · Estante {origen.estanteId} · Pendiente {origen.pendiente} {origen.unidad}</p>
    {origen.serie && <p>Serie {origen.serie}</p>}{origen.lote && <p>Lote {origen.lote}</p>}
    {revision ? <div className="space-y-2"><h3 className="font-semibold">Revisar {accion === 'baja' ? 'baja' : 'recuperación'}</h3>
      <p>{cantidad} {origen.unidad} · {accion === 'baja' ? 'Físico disminuye; disponible sin cambio.' : 'Físico sin cambio; disponible aumenta.'}</p><p>Motivo: {motivo}</p><p>Responsable: {responsable}</p>{evidencia && <p>Evidencia: {evidencia}</p>}</div> : <>
      <Field label="Acción" htmlFor="disposicion-accion"><select id="disposicion-accion" value={accion} onChange={e => setAccion(e.target.value as typeof accion)}><option value="baja">Registrar baja</option>{recuperacion && !vencido && <option value="recuperacion">Registrar recuperación verificada</option>}</select></Field>
      {vencido && <p className="text-sm">El producto está vencido y no puede recuperarse para venta o uso interno.</p>}
      <Field label="Cantidad" htmlFor="disposicion-cantidad"><Input id="disposicion-cantidad" inputMode="decimal" value={cantidad} onChange={e => setCantidad(e.target.value)} /></Field>
      <Field label="Responsable" htmlFor="disposicion-responsable"><Input id="disposicion-responsable" value={responsable} onChange={e => setResponsable(e.target.value)} /></Field>
      <Field label="Motivo" htmlFor="disposicion-motivo"><Textarea id="disposicion-motivo" value={motivo} onChange={e => setMotivo(e.target.value)} /></Field>
      <Field label="Referencia de evidencia" htmlFor="disposicion-evidencia"><Input id="disposicion-evidencia" value={evidencia} onChange={e => setEvidencia(e.target.value)} /></Field>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={verificado} onChange={e => setVerificado(e.target.checked)} /> Confirmo que verifiqué físicamente la mercancía y su condición.</label>
    </>}
    {error && <p role="alert" className="text-danger">{error}</p>}
    <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => revision ? setRevision(false) : cerrar()}>{revision ? 'Volver a editar' : 'Cancelar'}</Button>
      <Button disabled={bloqueado} onClick={() => revision ? confirmar({ ingresoLineaId: origen.ingresoLineaId, accion, cantidad, motivo, responsable, evidencia }) : revisar()}>{revision ? 'Confirmar' : 'Revisar'}</Button></div>
  </section>
}
