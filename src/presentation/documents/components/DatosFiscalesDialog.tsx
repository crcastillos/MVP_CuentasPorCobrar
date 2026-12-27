import { useState, type FormEvent } from 'react'
import { Button } from '../../ui/Button'
import { Field } from '../../ui/Field'
import { FormDialog } from '../../ui/FormDialog'
import { Input } from '@/presentation/shadcn/ui/input'
import { ConsultaConflictoDte } from '../ConsultaConflictoDte'

export interface DatosFiscalesCaptura {
  codigoGeneracion: string
  numeroControl: string
  selloRecepcion: string
}

/** Solo captura y revisa valores proporcionados por el usuario; la API valida su formato y unicidad. */
export function DatosFiscalesDialog({ inicial, ocupado, error, consultar, cerrar, confirmar }: {
  inicial?: DatosFiscalesCaptura; ocupado?: boolean; error?: string; consultar?: boolean
  cerrar: () => void; confirmar: (datos: DatosFiscalesCaptura) => void
}) {
  const [datos, setDatos] = useState<DatosFiscalesCaptura>(inicial ?? { codigoGeneracion: '', numeroControl: '', selloRecepcion: '' })
  const [campoError, setCampoError] = useState<keyof DatosFiscalesCaptura>()
  function revisar(e: FormEvent) {
    e.preventDefault()
    const campo = (Object.keys(datos) as (keyof DatosFiscalesCaptura)[]).find(k => !datos[k].trim())
    if (campo) { setCampoError(campo); requestAnimationFrame(() => document.getElementById(`datos-fiscales-${campo}`)?.focus()); return }
    setCampoError(undefined)
    confirmar({ codigoGeneracion: datos.codigoGeneracion.trim(), numeroControl: datos.numeroControl.trim(), selloRecepcion: datos.selloRecepcion.trim() })
  }
  const campo = (id: keyof DatosFiscalesCaptura, etiqueta: string) => <Field label={etiqueta} htmlFor={`datos-fiscales-${id}`} required
    error={campoError === id ? `Ingresa ${etiqueta.toLowerCase()}.` : undefined} errorId={`datos-fiscales-error-${id}`}>
    <Input id={`datos-fiscales-${id}`} value={datos[id]} autoComplete="off" aria-invalid={campoError === id || undefined}
      aria-describedby={campoError === id ? `datos-fiscales-error-${id}` : undefined} onChange={e => { setDatos(d => ({ ...d, [id]: e.target.value })); setCampoError(undefined) }} />
  </Field>
  return <FormDialog open title="Ingresar datos fiscales" onClose={cerrar} saving={ocupado} size="lg" footer={<>
    <Button type="button" variant="secondary" disabled={ocupado} onClick={cerrar}>Cancelar</Button>
    <Button type="submit" form="datos-fiscales-form" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar datos fiscales'}</Button>
  </>}>
    <form id="datos-fiscales-form" className="space-y-3" noValidate onSubmit={revisar}>
      <p className="text-sm text-slate">Ingresa los datos que ya tienes. Esta acción no envía el documento a Hacienda.</p>
      {campo('codigoGeneracion', 'Código de generación')}
      {campo('numeroControl', 'Número de control')}
      {campo('selloRecepcion', 'Sello de recepción')}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {consultar && <ConsultaConflictoDte />}
    </form>
  </FormDialog>
}
