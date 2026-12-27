import { useId, useState, useCallback } from 'react'
import {
  aplicarAnticipo, corregirVinculoAnticipo, retirarAnticipo, vincularAnticipo, listarCobros,
  type ResumenFinanciero, type ResultadoFinanciero,
} from '../../infrastructure/http/cobros'
import { ApiError } from '../../infrastructure/http/client'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { Money } from '../ui/Money'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { useClaveOperacion, useLecturaFinanciera } from './finanzasUi'
import { Pagination } from '../documents/components/Pagination'
import { ErrorState, LoadingState } from '../ui/States'

export type ModoAnticipo = 'aplicar' | 'retirar' | 'vincular' | 'corregir'
const titulos = { aplicar: 'Aplicar anticipo', retirar: 'Retirar aplicación', vincular: 'Vincular cobro existente', corregir: 'Corregir vínculo' }

export function AnticipoCuentaDialog({ info, modo: inicial, cerrar, guardado, actualizar }: {
  info: ResumenFinanciero; modo: ModoAnticipo; cerrar: () => void; guardado: (r: ResultadoFinanciero) => void; actualizar: () => void
}) {
  const anticipo = info.anticipo!
  const [modo, setModo] = useState(inicial)
  const [coincidencia, setCoincidencia] = useState(anticipo.estado === 'por_conciliar')
  const [distinto, setDistinto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [evidencia, setEvidencia] = useState('')
  const [cobro, setCobro] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [revisar, setRevisar] = useState(false)
  const [conflicto, setConflicto] = useState(false)
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(50)
  const [buscar, setBuscar] = useState('')
  const clave = useClaveOperacion()
  const leer = useCallback((signal: AbortSignal) => listarCobros(info.documentoId, pagina, tamano, signal, { buscar, estado: 'vigente' }), [info.documentoId, pagina, tamano, buscar])
  const cobros = useLecturaFinanciera(modo === 'vincular' ? leer : null)
  const requiereMotivo = modo !== 'aplicar' || distinto
  function revisarDatos() {
    if (modo === 'aplicar' && coincidencia && !distinto) {
      setError('Revisa el cobro existente o explica por qué son pagos distintos.')
      return
    }
    if (requiereMotivo && !motivo.trim() || modo === 'vincular' && (!cobro || !evidencia.trim())) {
      setError('Completa el motivo y, para vincular, selecciona el cobro e indica la evidencia.')
      return
    }
    setError(''); setRevisar(true)
  }
  const saldo = modo === 'aplicar' ? info.saldo - Number(anticipo.importe)
    : modo === 'retirar' ? info.saldo + Number(anticipo.importe) : info.saldo
  async function guardar() {
    const base = { revision: info.revision, anticipoId: anticipo.id }
    const datos = { ...base, revisionAnticipo: anticipo.revision, motivo: motivo.trim(), evidencia: evidencia.trim(), cobroId: Number(cobro) }
    const operacion = clave({ modo, ...datos })
    setOcupado(true); setError('')
    try {
      const r = modo === 'aplicar'
        ? await aplicarAnticipo(info.documentoId, { ...base, clave: operacion, revisionAnticipo: anticipo.revision, justificacion: motivo.trim() || null })
        : modo === 'retirar' ? await retirarAnticipo(info.documentoId, { ...base, clave: operacion, motivo: motivo.trim() })
        : modo === 'corregir' ? await corregirVinculoAnticipo(info.documentoId, { ...base, clave: operacion, motivo: motivo.trim() })
        : await vincularAnticipo(info.documentoId, { ...base, clave: operacion, revisionAnticipo: anticipo.revision, cobroId: Number(cobro), evidencia: evidencia.trim(), motivo: motivo.trim() })
      guardado(r); cerrar()
    } catch (e) {
      if (e instanceof ApiError && e.codigo === 'ANTICIPO_POR_CONCILIAR' && modo === 'aplicar') {
        setCoincidencia(true); setRevisar(false); setError('Hay un cobro que podría corresponder al anticipo. Revisa antes de continuar.')
        return
      }
      setConflicto(e instanceof ApiError && e.status === 409)
      setError(e instanceof ApiError && e.status === 409
        ? 'La cuenta cambió o el anticipo requiere revisión. Tu captura se conserva. Cierra y revisa el saldo actualizado.'
        : e instanceof Error ? e.message : 'No pudimos confirmar la operación. Reintenta con los mismos datos.')
    } finally { setOcupado(false) }
  }
  return <FormDialog open title={titulos[modo]} onClose={cerrar} saving={ocupado} size="lg" footer={<>
    <Button variant="secondary" disabled={ocupado} onClick={() => revisar ? setRevisar(false) : cerrar()}>{revisar ? 'Volver a editar' : 'Cancelar'}</Button>
    <Button disabled={ocupado || conflicto} onClick={() => revisar ? void guardar() : revisarDatos()}>
      {revisar ? titulos[modo] : 'Revisar datos'}
    </Button>
  </>}>
    <div className="space-y-4">
      <p className="text-sm text-slate">{modo === 'vincular' || modo === 'corregir'
        ? 'El vínculo conserva el cobro original y su saldo.' : modo === 'retirar'
          ? 'Se retirará la aplicación del anticipo y se actualizará el saldo.' : 'Se aplicará el importe completo del anticipo a esta cuenta.'}</p>
      <dl className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-lg bg-sky-soft p-3"><dt className="text-xs text-sky-deep">Anticipo</dt><dd className="text-lg font-semibold"><Money value={anticipo.importe} moneda={info.moneda} /></dd></div>
        <div className="rounded-lg border border-line p-3"><dt className="text-xs">Saldo actual</dt><dd><Money value={info.saldo} moneda={info.moneda} /></dd></div>
        <div className="rounded-lg bg-warn-soft p-3"><dt className="text-xs text-warn-deep">Saldo resultante</dt><dd className="font-semibold"><Money value={saldo} moneda={info.moneda} /></dd></div>
      </dl>
      <p className="text-sm">Fecha del anticipo {anticipo.fechaPago.split('-').reverse().join('/')} · Referencia {anticipo.referencia}</p>
      {coincidencia && !revisar && <div className="space-y-2 rounded-lg border border-warn-line bg-warn-soft p-3 text-sm text-warn-deep">
        <p>Puede existir un cobro correspondiente. Vincúlalo si la evidencia confirma que es el mismo; si son distintos, explica la diferencia.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => { setModo('vincular'); setDistinto(false); setError('') }}>Vincular cobro existente</Button>
          <Button variant="secondary" onClick={() => { setModo('aplicar'); setDistinto(true); setError('') }}>Son pagos distintos</Button>
        </div>
      </div>}
      {!revisar && <>
        {modo === 'vincular' && <>
          <Field label="Buscar cobro" htmlFor="anticipo-buscar">
            <input id="anticipo-buscar" className="w-full rounded-lg border border-line p-2" value={buscar}
              placeholder="Referencia, forma o banco" onChange={e => { setBuscar(e.target.value); setPagina(1); setCobro('') }} />
          </Field>
          {cobros.error && <ErrorState message={cobros.error} onRetry={cobros.recargar} />}
          {!cobros.data && !cobros.error && <LoadingState label="Consultando cobros…" />}
          <Field label="Cobro existente" htmlFor="anticipo-cobro" required>
            <select id="anticipo-cobro" className="w-full rounded-lg border border-line p-2" value={cobro} onChange={e => setCobro(e.target.value)} required>
              <option value="">Selecciona un cobro</option>
              {cobros.data?.items.filter(c => !c.anuladoEn && c.anticipoId == null && c.importe === Number(anticipo.importe)).map(c => <option key={c.id} value={c.id}>{c.fechaUtc.slice(0, 10)} · {c.importe} {info.moneda} · {c.referencia ?? c.formaNombre}</option>)}
            </select>
          </Field>
          {cobros.data && cobros.data.total > cobros.data.pageSize && <Pagination page={cobros.data.page}
            pageSize={cobros.data.pageSize} total={cobros.data.total} onPageChange={n => { setPagina(n); setCobro('') }}
            onPageSizeChange={n => { setTamano(n); setPagina(1); setCobro('') }} />}
          <MotivoAnticipo etiqueta="Evidencia del vínculo" valor={evidencia} cambiar={setEvidencia} />
        </>}
        <MotivoAnticipo etiqueta={distinto ? 'Por qué son pagos distintos' : requiereMotivo ? 'Motivo' : 'Justificación de pagos distintos (si corresponde)'} valor={motivo} cambiar={setMotivo} />
      </>}
      {revisar && <><p>{motivo}</p>{evidencia && <p>{evidencia}</p>}</>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {conflicto && <Button variant="secondary" onClick={() => { actualizar(); setRevisar(false); setConflicto(false); setError('Revisa el resumen actualizado antes de confirmar.') }}>Actualizar resumen</Button>}
    </div>
  </FormDialog>
}

function MotivoAnticipo({ etiqueta, valor, cambiar }: { etiqueta: string; valor: string; cambiar: (v: string) => void }) {
  const id = useId()
  return <Field label={etiqueta} htmlFor={id}>
    <Textarea id={id} rows={4} maxLength={150} value={valor} onChange={e => cambiar(e.target.value)} />
    <p className="text-xs text-slate">{150 - valor.length}/150</p>
  </Field>
}
