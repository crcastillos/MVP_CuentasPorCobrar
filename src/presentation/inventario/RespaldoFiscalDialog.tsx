import { useRef, useState } from 'react'
import { corregirRespaldo, previsualizarRespaldo, vincularRespaldo, type Fuente, type Preparacion, type Respaldo } from '../../infrastructure/http/respaldoFiscal'
import { listDocuments } from '../../infrastructure/http/dte'
import { ApiError } from '../../infrastructure/http/client'
import { FormDialog } from '../ui/FormDialog'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { Combobox } from '../ui/Combobox'
import { Badge } from '../ui/Card'
import { Input } from '@/presentation/shadcn/ui/input'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
export const tiposRespaldo = { nota_credito: 'Nota de crédito', retorno: 'Evento de retorno', invalidacion: 'Invalidación' }
const notas = { aplicada: 'Aplicada', sin_aplicar: 'Sin aplicar', retirada: 'Retirada', pendiente_revision: 'Por verificar' }
export function RespaldoFiscalDialog({ id, cerrar, guardado, corregir }: { id: number; cerrar: () => void; guardado: () => void; corregir?: Respaldo }) {
  const [fuente, setFuente] = useState<'nota' | 'json'>('nota'), [documento, setDocumento] = useState<{ id: string; text: string } | null>(null)
  const [json, setJson] = useState(''), [sello, setSello] = useState(''), [tipo, setTipo] = useState<'constancia' | 'consulta_manual'>('constancia')
  const [referencia, setReferencia] = useState(''), [fecha, setFecha] = useState('')
  const [previa, setPrevia] = useState<Preparacion>(), [valores, setValores] = useState<Record<string, string>>({})
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false), [incierto, setIncierto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const intento = useRef<{ huella: string; clave: string } | null>(null)
  const datos: Fuente = { documentoId: fuente === 'nota' && documento ? Number(documento.id) : null, contenidoJson: fuente === 'json' ? json : null, selloRecibido: sello || null,
    verificacion: referencia && fecha ? { tipo, referencia, fecha, resultado: 'recibido' } : null }
  async function revisar() {
    if ((!datos.documentoId && !datos.contenidoJson) || !referencia || !fecha || !sello) return setError('Completa la fuente, el sello y la referencia de verificación.')
    setOcupado(true); setError('')
    try {
      const resultado = await previsualizarRespaldo(id, datos)
      if (corregir && resultado.codigoGeneracion !== corregir.codigoGeneracion) { setError('Selecciona el respaldo original para corregir su asignación.'); return }
      setPrevia(resultado)
      setValores(corregir ? Object.fromEntries(corregir.coberturas.filter(c => c.lineaDevolucionId != null).map(c => [`${c.devolucionId}:${c.lineaDevolucionId}:${c.numeroItemFiscal}`, c.cantidad])) : {})
    } catch (e) { setError(e instanceof ApiError ? e.message : 'No pudimos revisar el respaldo. Intenta de nuevo.') } finally { setOcupado(false) }
  }
  async function guardar() {
    if (!previa?.puedeConfirmar || ocupado) return
    const coberturas = Object.entries(valores).filter(([, v]) => v.trim()).map(([k, cantidad]) => {
      const [devolucionId, lineaDevolucionId, numeroItemFiscal] = k.split(':').map(Number)
      return { devolucionId, lineaDevolucionId, numeroItemFiscal, cantidad }
    })
    if (previa.tipo !== 'invalidacion' && !coberturas.length) return setError('Indica las cantidades que cubre cada renglón.')
    if (corregir && !motivo.trim()) return setError('Indica el motivo de la corrección.')
    const payload = { ...datos, revision: previa.revision, coberturas, motivo: motivo.trim() }
    const huella = JSON.stringify(payload)
    if (intento.current?.huella !== huella) intento.current = { huella, clave: crypto.randomUUID() }
    setOcupado(true); setError('')
    try {
      if (corregir) await corregirRespaldo(id, corregir.id, { revision: previa.revision, coberturas, motivo: motivo.trim(), clave: intento.current.clave })
      else await vincularRespaldo(id, { ...payload, clave: intento.current.clave })
      guardado()
    }
    catch (e) { if (e instanceof ApiError && e.status < 500) { setError(e.message); setIncierto(false) } else { setIncierto(true); setError('No pudimos confirmar el vínculo. Reintenta con los mismos datos.') } }
    finally { setOcupado(false) }
  }
  return <FormDialog open title={previa ? 'Revisar respaldo fiscal' : corregir ? 'Corregir asignación' : 'Vincular respaldo fiscal'} onClose={() => { if (!ocupado && !incierto) cerrar() }} saving={ocupado} size="lg"
    footer={previa ? <><Button variant="secondary" disabled={ocupado || incierto} onClick={() => { setPrevia(undefined); setError('') }}>Volver a editar</Button><Button disabled={ocupado || !previa.puedeConfirmar} onClick={() => void guardar()}>{incierto ? 'Reintentar vínculo' : 'Confirmar vínculo'}</Button></>
      : <><Button variant="secondary" onClick={cerrar}>Cancelar</Button><Button disabled={ocupado} onClick={() => void revisar()}>Previsualizar respaldo</Button></>}>
    {previa ? <div className="space-y-3">
      <h3 className="font-semibold">{tiposRespaldo[previa.tipo]}</h3><p>{previa.codigoGeneracion} · {previa.fecha}</p>
      {previa.numeroControl && <p>Control: {previa.numeroControl}</p>}
      <Badge tone={previa.estadoVerificacion === 'verificado' ? 'success' : 'warn'}>{previa.estadoVerificacion === 'verificado' ? 'Verificado' : 'Por verificar'}</Badge>
      {previa.motivos.map(m => <p key={m}>{m}</p>)}
      {previa.estadoNota && <p>Nota de crédito · {notas[previa.estadoNota]}</p>}
      {previa.documentos.map(d => <p key={d.documentoId}>Venta {d.ventaId} · {d.numeroControl ?? d.codigoGeneracion} · {d.fecha}</p>)}
      {previa.tipo !== 'invalidacion' && previa.devoluciones.map(d => <div key={d.id} className="space-y-2 rounded-xl border border-line p-3"><h3 className="font-semibold">Devolución {d.id}</h3>
        {d.lineas.map(l => <div key={l.id}><p>{l.descripcion} · Unidad {l.unidad} · Disponible {l.disponible}</p>
          {previa.renglones.filter(r => previa.documentos.some(doc => doc.ventaId === d.ventaId && doc.codigoGeneracion === r.documentoCodigoGeneracion)).map(r => { const k = `${d.id}:${l.id}:${r.numeroItemFiscal}`; return <Field key={k} label={`Renglón ${r.numeroItemFiscal} · ${r.descripcion} · ${r.unidad} · Disponible ${r.disponible}`} htmlFor={k}>
            <Input id={k} inputMode="decimal" value={valores[k] ?? ''} disabled={incierto} onChange={e => setValores(v => ({ ...v, [k]: e.target.value }))} /></Field> })}</div>)}</div>)}
      {corregir && <Field label="Motivo de corrección" htmlFor="respaldo-motivo"><Textarea id="respaldo-motivo" value={motivo} disabled={incierto} onChange={e => setMotivo(e.target.value)} /></Field>}
    </div> : <div className="space-y-3">
      <Field label="Fuente" htmlFor="respaldo-fuente"><select id="respaldo-fuente" value={fuente} onChange={e => setFuente(e.target.value as typeof fuente)} className="rounded-lg border border-line p-2"><option value="nota">Nota registrada</option><option value="json">Contenido JSON</option></select></Field>
      {fuente === 'nota' ? <Field label="Nota registrada" htmlFor="respaldo-nota"><Combobox id="respaldo-nota" etiqueta="Nota registrada" placeholder="Buscar código o control" valor={documento}
        buscar={async (texto, pagina, signal) => { const r = await listDocuments({ codigoGeneracion: texto, page: pagina, pageSize: 20 }, signal); return { results: r.items.filter(d => d.tipoDte === '05').map(d => ({ id: String(d.id), text: d.numeroControl ?? d.codigoGeneracion ?? String(d.id) })), pagination: { more: pagina * 20 < r.total } } }}
        alCambiar={setDocumento} /></Field> : <Field label="JSON del respaldo emitido" htmlFor="respaldo-json"><Textarea id="respaldo-json" value={json} onChange={e => setJson(e.target.value)} /></Field>}
      <Field label="Sello de recepción" htmlFor="respaldo-sello"><Input id="respaldo-sello" value={sello} onChange={e => setSello(e.target.value)} /></Field>
      <Field label="Verificación" htmlFor="respaldo-tipo"><select id="respaldo-tipo" className="rounded-lg border border-line p-2" value={tipo} onChange={e => setTipo(e.target.value as typeof tipo)}><option value="constancia">Constancia oficial</option><option value="consulta_manual">Consulta manual documentada</option></select></Field>
      <Field label="Referencia de la evidencia" htmlFor="respaldo-ref"><Input id="respaldo-ref" value={referencia} onChange={e => setReferencia(e.target.value)} /></Field>
      <Field label="Fecha de verificación" htmlFor="respaldo-fecha"><Input id="respaldo-fecha" type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></Field>
    </div>}
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
  </FormDialog>
}
export function RespaldoFiscalResumen({ respaldo }: { respaldo: Respaldo }) {
  return <div className="space-y-1 rounded-xl border border-line p-3"><h3 className="font-semibold">{tiposRespaldo[respaldo.tipo]}</h3>
    <p>{respaldo.codigoGeneracion} · {respaldo.fecha}</p>{respaldo.numeroControl && <p>Control: {respaldo.numeroControl}</p>}
    <Badge tone="success">Vinculado</Badge>{respaldo.estadoNota && <Badge tone="neutral">{notas[respaldo.estadoNota]}</Badge>}
    {respaldo.coberturas.map((c, i) => <p key={i} className="text-sm">Devolución {c.devolucionId} · Renglón fiscal {c.numeroItemFiscal} · {c.cantidad}</p>)}</div>
}
