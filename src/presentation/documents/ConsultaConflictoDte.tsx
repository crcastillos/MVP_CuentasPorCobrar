import { useEffect, useState } from 'react'
import { listDocuments, type DocumentListItem } from '../../infrastructure/http/dte'
import { Button } from '../ui/Button'
import { FormDialog } from '../ui/FormDialog'
import { Field } from '../ui/Field'
import { Input } from '@/presentation/shadcn/ui/input'

/** Consulta de solo lectura; el formulario que originó el conflicto permanece montado. */
export function ConsultaConflictoDte() {
  const [abierto, setAbierto] = useState(false)
  const [buscar, setBuscar] = useState('')
  const [filtro, setFiltro] = useState('')
  const [items, setItems] = useState<DocumentListItem[]>([])
  const [estado, setEstado] = useState<'carga' | 'listo' | 'error'>('carga')
  const [pagina, setPagina] = useState(1)
  const [total, setTotal] = useState(0)
  useEffect(() => {
    if (!abierto) return
    const control = new AbortController()
    listDocuments({ numeroControl: filtro, page: pagina, pageSize: 20 }, control.signal)
      .then(r => { setItems(r.items); setTotal(r.total); setEstado('listo') })
      .catch(() => { if (!control.signal.aborted) setEstado('error') })
    return () => control.abort()
  }, [abierto, filtro, pagina])
  return <>
    <Button type="button" variant="secondary" onClick={() => { setEstado('carga'); setAbierto(true) }}>Consultar DTE registrados</Button>
    {abierto && <FormDialog open title="Consultar DTE registrados" subtitle="Consulta de solo lectura. Tu captura se conserva."
      onClose={() => setAbierto(false)} size="lg" footer={<Button type="button" variant="secondary" onClick={() => setAbierto(false)}>Volver a la captura</Button>}>
      <form className="space-y-2" onSubmit={e => { e.preventDefault(); setEstado('carga'); setPagina(1); setFiltro(buscar.trim()) }}>
        <Field label="Número de DTE" htmlFor="consulta-conflicto-control"><Input id="consulta-conflicto-control" value={buscar} onChange={e => setBuscar(e.target.value)} /></Field>
        <Button type="submit" variant="secondary">Buscar</Button>
      </form>
      {estado === 'carga' ? <p role="status">Consultando documentos…</p> : estado === 'error' ? <p role="alert">No pudimos consultar los documentos con tu acceso.</p> :
        <div className="mt-3 space-y-2">{items.length ? items.map(d => <div key={d.id} className="rounded-lg border border-line p-3">
          <p className="font-semibold">{d.numeroControl ?? 'Sin número de control'}</p><p>{d.receptorNombre} · DTE-{d.tipoDte}</p>
          <p className="break-all text-sm">{d.codigoGeneracion ?? 'Sin código de generación'}</p>
        </div>) : <p>No hay documentos que coincidan.</p>}
          <div className="flex gap-2"><Button type="button" variant="secondary" disabled={pagina === 1} onClick={() => { setEstado('carga'); setPagina(p => p - 1) }}>Anterior</Button>
          <Button type="button" variant="secondary" disabled={pagina * 20 >= total} onClick={() => { setEstado('carga'); setPagina(p => p + 1) }}>Siguiente</Button></div>
        </div>}
    </FormDialog>}
  </>
}
