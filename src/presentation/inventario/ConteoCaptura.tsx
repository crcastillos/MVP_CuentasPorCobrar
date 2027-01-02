import { useState } from 'react'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { Input } from '@/presentation/shadcn/ui/input'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { Combobox } from '../ui/Combobox'
import type { ProductoIngreso } from '../../infrastructure/http/inventario'

export type ConteoLectura = { estanteId: number; revision: string; noEntregados: {descargoId:number;ventaId:number;ingresoLineaId:number;cantidad:string|null;seguimiento:boolean}[]; lineas: {
  productoId: number; codigo:string; nombre:string; unidad: string; fisico: string; disponible: string; pendiente: string; vencido?:string
  origenes: { ingresoLineaId: number; lote: string | null; serie: string | null; cantidad: string; costoUnitario: string; caducidad: string | null; pendiente:boolean; vencido?:boolean }[]
}[] }
export type ConteoCapturaDatos = { revision: string; estanteId: number; motivo: string; responsable: string; lineas: {
  productoId: number; unidad:string; contado: string | null; origenes: { ingresoLineaId: number; cantidad: string }[]
}[] }
const decimal = (s: string) => /^\d+(?:\.\d{1,4})?$/.test(s) ? BigInt(s.split('.')[0]) * 10000n + BigInt((s.split('.')[1] ?? '').padEnd(4, '0')) : null

export function ConteoCaptura({ lectura, productos, cerrar, confirmar, bloqueado }: {
  lectura: ConteoLectura; productos: ProductoIngreso[]; cerrar: () => void; confirmar: (datos: ConteoCapturaDatos) => void; bloqueado: boolean
}) {
  const [adicionales,setAdicionales]=useState<ConteoLectura['lineas']>([])
  const lineas=[...lectura.lineas,...adicionales]
  const [contados, setContados] = useState<Record<number, string>>({})
  const [origenes, setOrigenes] = useState<Record<number, string>>({})
  const [motivo, setMotivo] = useState(''), [responsable, setResponsable] = useState('')
  const [revision, setRevision] = useState(false), [error, setError] = useState('')
  function revisar() {
    if (!motivo.trim() || !responsable.trim()) return setError('Indica el motivo y el responsable del conteo.')
    if (!Object.values(contados).some(v => v !== '')) return setError('Cuenta al menos un producto. Deja en blanco los que no verificaste.')
    if (Object.values(contados).some(v => v !== '' && decimal(v) === null) || Object.values(origenes).some(v => v !== '' && decimal(v) === null)) return setError('Usa cantidades positivas o cero, con hasta cuatro decimales.')
    for (const l of lineas) for (const o of l.origenes) {
      const n = decimal(origenes[o.ingresoLineaId] ?? ''), max = decimal(o.cantidad)
      if (n !== null && (max === null || n > max || (o.serie && n !== 0n && n !== 10000n))) return setError('Revisa la cantidad del origen. Una serie se cuenta completa.')
      const contado=decimal(contados[l.productoId]??''), fisico=decimal(l.fisico)
      if(n!==null && n>0n && (contado===null || fisico===null || contado>=fisico)) return setError('Asigna orígenes solo cuando falten unidades.')
    }
    setError(''); setRevision(true)
  }
  const datos: ConteoCapturaDatos = { revision: lectura.revision, estanteId: lectura.estanteId, motivo: motivo.trim(), responsable: responsable.trim(),
    lineas: lineas.map(l => ({ productoId: l.productoId, unidad:l.unidad, contado: contados[l.productoId] || null,
      origenes: l.origenes.filter(o => (decimal(origenes[o.ingresoLineaId]??'')??0n)>0n).map(o => ({ ingresoLineaId: o.ingresoLineaId, cantidad: origenes[o.ingresoLineaId] })) })) }
  return <section className="space-y-4">
    <p className="text-sm text-slate">Escribe 0 si verificaste que no hay unidades. Deja en blanco lo que aún no contaste.</p>
    {lectura.noEntregados.length>0 && <div className="rounded-lg border border-line p-3"><h3 className="font-semibold">Mercancía sin entregar</h3>{lectura.noEntregados.map(x=><p key={x.descargoId}>Venta {x.ventaId} · {x.seguimiento && x.cantidad!==null ? x.cantidad : 'Cantidad por verificar'}</p>)}<p className="text-sm">Estas unidades ya se descontaron de existencias. Revisa su entrega o reintegro por separado.</p></div>}
    {!revision && <Field label="Agregar producto encontrado" htmlFor="conteo-producto"><Combobox id="conteo-producto" etiqueta="Agregar producto encontrado" placeholder="Buscar producto" valor={null} buscar={async t=>({results:productos.filter(p=>p.unidadCodigo && !lineas.some(l=>l.productoId===p.id) && `${p.codigo} ${p.nombre}`.toLowerCase().includes(t.toLowerCase())).map(p=>({id:String(p.id),text:`${p.codigo} · ${p.nombre}`}))})} alCambiar={e=>{const p=productos.find(p=>String(p.id)===e?.id);if(p?.unidadCodigo)setAdicionales(v=>[...v,{productoId:p.id,codigo:p.codigo,nombre:p.nombre,unidad:p.unidadCodigo!,fisico:'0',disponible:'0',pendiente:'0',origenes:[]}])}}/></Field>}
    {lineas.map(l => <div key={l.productoId} className="space-y-3 rounded-xl border border-line p-4">
      <h3 className="font-semibold">{l.codigo} · {l.nombre} · Unidad {l.unidad}</h3>
      <p className="text-sm tabular-nums">Físico {l.fisico} · Disponible operativo {l.disponible} · Pendiente {l.pendiente}{l.vencido!=null&&` · Vencido ${l.vencido}`}</p>
      {contados[l.productoId]!==undefined && decimal(contados[l.productoId])!==null && decimal(l.fisico)!==null && <p className="text-sm tabular-nums">{decimal(contados[l.productoId])===decimal(l.fisico)?'Sin diferencia':decimal(contados[l.productoId])!<decimal(l.fisico)!?'Faltan unidades respecto al físico registrado.':'Hay unidades adicionales por conciliar.'}</p>}
      {revision ? <p>Contado: {contados[l.productoId] || 'Sin contar'}</p> : <Field label="Cantidad contada" htmlFor={`contado-${l.productoId}`}><Input id={`contado-${l.productoId}`} inputMode="decimal" value={contados[l.productoId] ?? ''} onChange={e => setContados(v => ({ ...v, [l.productoId]: e.target.value }))} /></Field>}
      {!revision && l.origenes.map(o => <Field key={o.ingresoLineaId} label={`${o.serie ? `Serie ${o.serie}` : o.lote ? `Lote ${o.lote}` : 'Origen'} · ${o.pendiente?'Pendiente':o.vencido?'Vencido':'Disponible'} ${o.cantidad} ${l.unidad}`} htmlFor={`origen-${o.ingresoLineaId}`}>
        <Input id={`origen-${o.ingresoLineaId}`} inputMode="decimal" value={origenes[o.ingresoLineaId] ?? ''} onChange={e => setOrigenes(v => ({ ...v, [o.ingresoLineaId]: e.target.value }))} />
      </Field>)}
    </div>)}
    {revision ? <p>Las diferencias sin origen acreditado quedan por conciliar y no modifican existencias.</p> : <>
      <Field label="Responsable" htmlFor="conteo-responsable"><Input id="conteo-responsable" value={responsable} onChange={e => setResponsable(e.target.value)} /></Field>
      <Field label="Motivo" htmlFor="conteo-motivo"><Textarea id="conteo-motivo" value={motivo} onChange={e => setMotivo(e.target.value)} /></Field>
    </>}
    {error && <p role="alert" className="text-danger">{error}</p>}
    <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => revision ? setRevision(false) : cerrar()}>{revision ? 'Volver a editar' : 'Cancelar'}</Button>
      <Button disabled={bloqueado} onClick={() => revision ? confirmar(datos) : revisar()}>{revision ? 'Confirmar conteo' : 'Revisar conteo'}</Button></div>
  </section>
}
