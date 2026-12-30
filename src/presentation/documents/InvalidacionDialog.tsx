import { useState } from 'react'
import { FormDialog } from '../ui/FormDialog'
import { Field } from '../ui/Field'
import { Button } from '../ui/Button'
import { Input } from '@/presentation/shadcn/ui/input'
import { Textarea } from '@/presentation/shadcn/ui/textarea'

export type CapturaInvalidacion = {
  contenidoJson: string; selloRecibido: string
  verificacion: { tipo: 'constancia' | 'consulta_manual'; referencia: string; fecha: string; resultado: string }
}
export function InvalidacionDialog({ cerrar, revisar, confirmar, previa, ocupado, error }: {
  cerrar: () => void; revisar: (datos: CapturaInvalidacion) => void
  confirmar: (datos: CapturaInvalidacion) => void
  previa?: { puedeConfirmar: boolean; motivos: string[]; codigoGeneracion: string }
  ocupado?: boolean; error?: string
}) {
  const [json, setJson] = useState(''), [sello, setSello] = useState('')
  const [tipo, setTipo] = useState<'constancia' | 'consulta_manual'>('constancia')
  const [referencia, setReferencia] = useState(''), [fecha, setFecha] = useState('')
  const [local, setLocal] = useState('')
  function continuar() {
    if (!json.trim() || !sello.trim() || !referencia.trim() || !fecha) {
      setLocal('Completa los datos y la verificación de la invalidación.'); return
    }
    try { JSON.parse(json) } catch { setLocal('El contenido JSON no es válido. Revísalo antes de continuar.'); return }
    setLocal('')
    const datos = { contenidoJson: json, selloRecibido: sello, verificacion: { tipo, referencia, fecha, resultado: 'recibido' } }
    if (previa?.puedeConfirmar) confirmar(datos)
    else revisar(datos)
  }
  return <FormDialog open title={previa ? 'Revisar invalidación fiscal' : 'Registrar invalidación fiscal'} onClose={cerrar} saving={ocupado} size="lg"
    footer={<><Button variant="secondary" onClick={cerrar} disabled={ocupado}>Cerrar</Button><Button onClick={continuar} disabled={ocupado || Boolean(previa && !previa.puedeConfirmar)}>{previa ? 'Confirmar invalidación' : 'Revisar datos'}</Button></>}>
    <div className="space-y-3">
      <p className="rounded-lg bg-warning-soft p-3 text-sm text-warning">Una invalidación acreditada bloquea nuevos cobros y despachos. Las devoluciones de bienes entregados siguen disponibles.</p>
      {previa ? <><p className="break-words text-sm">Código de generación · {previa.codigoGeneracion}</p>{previa.motivos.map(m => <p key={m}>{m}</p>)}</> : <>
        <Field label="JSON de invalidación" htmlFor="inv-json"><Textarea id="inv-json" value={json} onChange={e => setJson(e.target.value)} /></Field>
        <Field label="Sello recibido" htmlFor="inv-sello"><Input id="inv-sello" value={sello} onChange={e => setSello(e.target.value)} /></Field>
        <Field label="Verificación" htmlFor="inv-tipo"><select id="inv-tipo" className="rounded-lg border border-line p-2" value={tipo} onChange={e => setTipo(e.target.value as typeof tipo)}><option value="constancia">Constancia oficial</option><option value="consulta_manual">Consulta manual documentada</option></select></Field>
        <Field label="Referencia de verificación" htmlFor="inv-ref"><Input id="inv-ref" value={referencia} onChange={e => setReferencia(e.target.value)} /></Field>
        <Field label="Fecha de verificación" htmlFor="inv-fecha"><Input id="inv-fecha" type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></Field>
        <p className="text-sm text-slate">Registra únicamente una invalidación cuya recepción esté acreditada.</p>
      </>}
      {(error || local) && <p role="alert" className="text-sm text-danger">{error || local}</p>}
    </div>
  </FormDialog>
}
