import { useCallback, useRef, useState } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { listarAjustesRetorno, registrarAjusteRetorno } from '../../infrastructure/http/ajustesRetorno'
import { respaldosDocumento } from '../../infrastructure/http/respaldoFiscal'
import { useLecturaFinanciera } from './finanzasUi'
import { Button } from '../ui/Button'
import { Badge, Card } from '../ui/Card'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { Input } from '@/presentation/shadcn/ui/input'
import { Textarea } from '@/presentation/shadcn/ui/textarea'

export function AjustesRetorno({ documentoId, revision, moneda, permitido, actualizado }: {
  documentoId: number; revision: number; moneda: string; permitido: boolean; actualizado: () => void
}) {
  const leer = useCallback((signal: AbortSignal) => listarAjustesRetorno(documentoId, signal), [documentoId])
  const historial = useLecturaFinanciera(leer)
  const [abierto, setAbierto] = useState(false), [guardando, setGuardando] = useState(false)
  const [respaldo, setRespaldo] = useState(''), [importe, setImporte] = useState(''), [evidencia, setEvidencia] = useState('')
  const [error, setError] = useState(''), [revisionVisual, setRevisionVisual] = useState(false)
  const [incierto, setIncierto] = useState(false)
  const intento = useRef<{ huella: string; clave: string } | null>(null)
  const leerRespaldos = useCallback((signal: AbortSignal) => respaldosDocumento(documentoId, signal), [documentoId])
  const respaldos = useLecturaFinanciera(abierto ? leerRespaldos : null)
  const opciones = respaldos.data?.respaldos.filter(r => r.tipo === 'retorno') ?? []
  function revisar() {
    if (!opciones.some(r => String(r.id) === respaldo) || !/^\d{1,14}(?:\.\d{1,2})?$/.test(importe) ||
      !/[1-9]/.test(importe) || !evidencia.trim()) {
      setError('Selecciona el retorno, indica el importe positivo y documenta cómo corresponde a esta factura.'); return
    }
    setError(''); setRevisionVisual(true)
  }
  async function guardar() {
    if (guardando) return
    const datos = { revision, respaldoId: Number(respaldo), importe, evidencia: evidencia.trim() }
    const huella = JSON.stringify(datos)
    if (incierto && intento.current?.huella !== huella) return
    if (intento.current?.huella !== huella) intento.current = { huella, clave: crypto.randomUUID() }
    setGuardando(true); setError('')
    try {
      await registrarAjusteRetorno(documentoId, { ...datos, clave: intento.current.clave })
      setAbierto(false); setRevisionVisual(false); setIncierto(false); setImporte(''); setEvidencia(''); setRespaldo('')
      historial.recargar(); actualizado()
    } catch (e) {
      if (e instanceof ApiError && e.status < 500) {
        setIncierto(false)
        const mensajes: Record<string, string> = {
          AJUSTE_AMBIGUO: 'No podemos comprobar el importe de esta factura con el retorno. Revisa la cobertura y los importes del respaldo.',
          AJUSTE_DUPLICADO: 'Este retorno ya tiene un ajuste registrado. Consulta el historial.',
          REVISION_FINANCIERA: 'El saldo cambió. Revisa el resumen actualizado antes de confirmar.',
          DTE_INVALIDADO: 'El DTE está invalidado y no admite este ajuste.',
          CLAVE_REUTILIZADA: 'No pudimos identificar este intento. Revisa el historial antes de continuar.',
        }
        setError(mensajes[e.codigo ?? ''] ?? e.message)
        actualizado(); historial.recargar()
      } else { setIncierto(true); setError('No pudimos confirmar el resultado. Reintenta con los mismos datos.') }
    } finally { setGuardando(false) }
  }
  function cerrar() { if (!guardando && !incierto) { setAbierto(false); setRevisionVisual(false); setError('') } }
  return <Card className="space-y-3 p-4 sm:p-5">
    <h3 className="font-semibold text-navy">Ajustes por retorno</h3>
    {historial.error ? <p role="alert">No pudimos consultar los ajustes. <Button variant="secondary" onClick={historial.recargar}>Reintentar</Button></p>
      : !historial.data ? <p role="status" className="text-sm">Consultando ajustes…</p>
      : !historial.data.length ? <p className="text-sm text-slate">No hay ajustes registrados.</p>
      : historial.data.map(a => <div key={a.id} className="space-y-1 border-l-2 border-line pl-3">
        <Badge tone={a.estado === 'aplicado' ? 'success' : 'warn'}>{a.estado === 'aplicado' ? 'Aplicado' : 'Por conciliar'}</Badge>
        <p className="font-semibold tabular-nums">{moneda} {a.importe}</p>
        {a.estado === 'por_conciliar' && <p className="text-sm">El importe completo queda por conciliar. El saldo no se modificó.</p>}
        <p className="text-sm break-words">{a.evidencia}</p>
        <p className="text-xs text-slate">{a.actorId} · {new Date(a.registradoEnUtc).toLocaleString('es-SV', { timeZone: 'America/El_Salvador' })}</p>
      </div>)}
    {permitido && <Button variant="secondary" onClick={() => setAbierto(true)}>Registrar ajuste por retorno</Button>}
    {abierto && <FormDialog open title={revisionVisual ? 'Revisar ajuste por retorno' : 'Registrar ajuste por retorno'} onClose={cerrar} saving={guardando}
      footer={<><Button variant="secondary" disabled={guardando || incierto} onClick={revisionVisual ? () => { setRevisionVisual(false); setError('') } : cerrar}>{revisionVisual ? 'Volver a editar' : 'Cancelar'}</Button>
        <Button disabled={guardando || !opciones.length} onClick={revisionVisual ? () => void guardar() : revisar}>{revisionVisual ? 'Confirmar ajuste' : 'Revisar datos'}</Button></>}>
      <div className="space-y-3">
        <p className="text-sm text-slate">Solo se aplica un importe atribuible y comprobable a esta factura. Si supera el saldo, queda completo por conciliar.</p>
        {revisionVisual ? <><p className="font-semibold">{moneda} {importe}</p><p>Retorno · {opciones.find(r => String(r.id) === respaldo)?.codigoGeneracion}</p><p className="break-words">{evidencia}</p></> : <>
          {respaldos.error && <p role="alert">No pudimos consultar los retornos. <Button variant="secondary" onClick={respaldos.recargar}>Reintentar</Button></p>}
          {respaldos.data && !opciones.length && <p role="status">No hay un retorno vinculado disponible para esta factura.</p>}
          <Field label="Retorno vinculado" htmlFor="ajuste-respaldo"><select id="ajuste-respaldo" className="rounded-lg border border-line p-2" value={respaldo} onChange={e => setRespaldo(e.target.value)}>
            <option value="">Selecciona un retorno</option>{opciones.map(r => <option key={r.id} value={r.id}>{r.codigoGeneracion} · {r.fecha.slice(0, 10)}</option>)}
          </select></Field>
          <Field label={`Importe atribuible (${moneda})`} htmlFor="ajuste-importe"><Input id="ajuste-importe" inputMode="decimal" value={importe} onChange={e => setImporte(e.target.value)} /></Field>
          <Field label="Evidencia de atribución" htmlFor="ajuste-evidencia" hint="Indica cómo se comprueba el importe de esta factura en el retorno."><Textarea id="ajuste-evidencia" value={evidencia} onChange={e => setEvidencia(e.target.value)} /></Field>
        </>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    </FormDialog>}
  </Card>
}
