import { useState } from 'react'
import { FormDialog } from '../ui/FormDialog'
import { Field } from '../ui/Field'
import { Button } from '../ui/Button'
import { Input } from '@/presentation/shadcn/ui/input'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { ayudaDisposicion } from './disposicionTexto'

export type LineaReintegrable = {
  descargoId: number; productoId: number; unidad: string; lote: string | null; serie: string | null
  cantidadDescargada: string; cantidadEntregada: string; cantidadReintegrada: string
  cantidadReintegrable: string | null; caducidad: string | null; motivo: string | null
}
export type ReintegroCaptura = {
  verificacionFisica: true; motivo: string; referenciaVerificacion: string
  lineas: { descargoId: number; cantidad: string; estanteId: number; condicion: string }[]
}

// Presentación independiente. El llamador aporta elegibilidad y ubicaciones del servidor.
const decimal = (s: string) => /^\d+(?:\.\d{1,4})?$/.test(s)
  ? BigInt(s.split('.')[0]) * 10000n + BigInt((s.split('.')[1] ?? '').padEnd(4, '0')) : null

export function ReintegroDialog({ lineas, estantes, cerrar, confirmar, guardando = false, errorServidor }: {
  lineas: LineaReintegrable[]; estantes: { id: number; nombre: string }[]
  cerrar: () => void; confirmar: (datos: ReintegroCaptura) => void
  guardando?: boolean; errorServidor?: string
}) {
  const [captura, setCaptura] = useState<Record<number, { cantidad: string; estante: string; condicion: string }>>({})
  const [motivo, setMotivo] = useState(''), [referencia, setReferencia] = useState('')
  const [verificado, setVerificado] = useState(false)
  const [error, setError] = useState(''), [revision, setRevision] = useState(false)
  function cambiar(id: number, datos: Partial<{ cantidad: string; estante: string; condicion: string }>) {
    setCaptura(prev => ({ ...prev, [id]: { ...(prev[id] ?? { cantidad: '', estante: '', condicion: '' }), ...datos } }))
  }
  const seleccion = lineas.filter(l => captura[l.descargoId]?.cantidad)
  function revisar() {
    if (!verificado || !motivo.trim() || !referencia.trim() || !seleccion.length) return setError('Indica el motivo, la verificación física y al menos una cantidad.')
    for (const l of seleccion) {
      const c = captura[l.descargoId], q = decimal(c.cantidad), max = l.cantidadReintegrable === null ? null : decimal(l.cantidadReintegrable)
      if (q === null || q <= 0n || max === null || q > max || (l.serie && q !== 10000n) || !c.estante || !c.condicion)
        return setError('Revisa la cantidad, la ubicación y la condición de cada producto seleccionado.')
    }
    setError(''); setRevision(true)
  }
  function enviar() {
    confirmar({ verificacionFisica: true, motivo: motivo.trim(), referenciaVerificacion: referencia.trim(),
      lineas: seleccion.map(l => { const c = captura[l.descargoId]; return { descargoId: l.descargoId,
        cantidad: c.cantidad, estanteId: Number(c.estante), condicion: c.condicion } }) })
  }
  return <FormDialog open title={revision ? 'Revisar reintegro' : 'Reintegrar mercancía no entregada'} size="lg"
    saving={guardando} onClose={cerrar} footer={<>
      <Button variant="secondary" disabled={guardando} onClick={revision ? () => setRevision(false) : cerrar}>{revision ? 'Volver a editar' : 'Cancelar'}</Button>
      <Button disabled={guardando} onClick={revision ? enviar : revisar}>{revision ? 'Confirmar reintegro' : 'Revisar reintegro'}</Button>
    </>}>
    <div className="space-y-4">
      <p className="text-sm text-slate">Confirma físicamente la mercancía antes de reintegrarla. La mercancía que requiere revisión queda fuera del stock disponible.</p>
      {(revision ? seleccion : lineas).map(l => <div key={l.descargoId} className="space-y-3 rounded-lg border border-line p-3">
        <h3 className="font-semibold">Producto {l.productoId} · {l.serie ? `Serie ${l.serie}` : l.lote ? `Lote ${l.lote}` : l.unidad}</h3>
        <p className="text-sm tabular-nums">Descargado {l.cantidadDescargada} · Entregado {l.cantidadEntregada} · Reintegrado {l.cantidadReintegrada} · Reintegrable {l.cantidadReintegrable ?? 'Sin verificar'} {l.unidad}</p>
        {revision ? <p className="text-sm">{captura[l.descargoId].cantidad} {l.unidad} · {estantes.find(e => String(e.id) === captura[l.descargoId].estante)?.nombre} · {({ apta: 'Apta', danada: 'Dañada', vencida: 'Vencida' } as Record<string, string>)[captura[l.descargoId].condicion]}</p>
          : l.motivo || l.cantidadReintegrable === null ? <p className="text-sm text-warning">{l.motivo ?? 'Origen sin verificar.'}</p> : <>
            <Field label="Cantidad a reintegrar" htmlFor={`cantidad-${l.descargoId}`}><Input id={`cantidad-${l.descargoId}`} inputMode="decimal" value={captura[l.descargoId]?.cantidad ?? ''} onChange={e => cambiar(l.descargoId, { cantidad: e.target.value })} /></Field>
            <Field label="Estante destino" htmlFor={`estante-${l.descargoId}`}><select className="rounded-lg border border-line p-2" id={`estante-${l.descargoId}`} value={captura[l.descargoId]?.estante ?? ''} onChange={e => cambiar(l.descargoId, { estante: e.target.value })}><option value="">Selecciona un estante</option>{estantes.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></Field>
            <Field label="Condición" htmlFor={`condicion-${l.descargoId}`} hint={['danada', 'vencida'].includes(captura[l.descargoId]?.condicion ?? '') ? ayudaDisposicion : undefined} hintId={`ayuda-condicion-${l.descargoId}`}><select className="rounded-lg border border-line p-2" id={`condicion-${l.descargoId}`} aria-describedby={['danada', 'vencida'].includes(captura[l.descargoId]?.condicion ?? '') ? `ayuda-condicion-${l.descargoId}` : undefined} value={captura[l.descargoId]?.condicion ?? ''} onChange={e => cambiar(l.descargoId, { condicion: e.target.value })}><option value="">Selecciona la condición</option><option value="apta">Apto</option><option value="danada">Dañado</option><option value="vencida">Vencido</option></select></Field>
          </>}
      </div>)}
      {revision ? <p className="text-sm">Motivo · {motivo}<br />Verificación · {referencia}</p> : <>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={verificado} onChange={e => setVerificado(e.target.checked)} /> Confirmo que verifiqué físicamente la mercancía.</label>
        <Field label="Motivo" htmlFor="reintegro-motivo"><Textarea id="reintegro-motivo" value={motivo} onChange={e => setMotivo(e.target.value)} /></Field>
        <Field label="Referencia de verificación física" htmlFor="reintegro-ref"><Input id="reintegro-ref" value={referencia} onChange={e => setReferencia(e.target.value)} /></Field>
      </>}
      {(errorServidor || error) && <p role="alert" className="text-sm text-danger">{errorServidor || error}</p>}
    </div>
  </FormDialog>
}
