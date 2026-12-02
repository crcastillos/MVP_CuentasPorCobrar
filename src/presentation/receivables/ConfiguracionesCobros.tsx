import { useCallback, useState, type FormEvent } from 'react'
import { getMe } from '../../infrastructure/http/auth'
import {
  cambiarForma, catalogosCobros, eliminarBanco, guardarBanco, type BancoCobro,
} from '../../infrastructure/http/cobros'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { PageHeader } from '../ui/Layout'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import {
  confirmarCambio, controlFinanciero, mensajeError, notificarFinanzas, useLecturaFinanciera,
} from './finanzasUi'

export function ConfiguracionesCobros() {
  const leer = useCallback(async (signal: AbortSignal) => {
    const usuario = await getMe()
    const admin = usuario.roles.includes('Admin')
    return { admin, catalogos: await catalogosCobros(admin, signal) }
  }, [])
  const consulta = useLecturaFinanciera(leer)
  const [editor, setEditor] = useState<BancoCobro | 'nuevo' | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [tab, setTab] = useState<'formas' | 'bancos'>('formas')
  const datos = consulta.data

  async function cambiar(operacion: () => Promise<void>) {
    if (ocupado) return
    setOcupado(true)
    try {
      await operacion()
      consulta.recargar()
    } catch (error) {
      notificarFinanzas(mensajeError(error), 'error')
    } finally {
      setOcupado(false)
    }
  }

  async function borrar(banco: BancoCobro) {
    if (!await confirmarCambio('Eliminar institución bancaria', banco.nombre, 'Eliminar', true)) return
    await cambiar(() => eliminarBanco(banco.id))
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader
        eyebrow="Configuración"
        title="Configuraciones"
        description="Formas de pago e instituciones bancarias disponibles para los cobros."
      />
      <Card className="space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant={tab === 'formas' ? 'info' : 'ghost'} aria-pressed={tab === 'formas'}
            onClick={() => setTab('formas')}>Formas de pago</Button>
          <Button size="sm" variant={tab === 'bancos' ? 'info' : 'ghost'} aria-pressed={tab === 'bancos'}
            onClick={() => setTab('bancos')}>Instituciones bancarias</Button>
        </div>
        {consulta.error ? <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-danger">{consulta.error}</p>
          <Button size="sm" variant="secondary" onClick={consulta.recargar}>Reintentar</Button>
        </div> : null}
        {!datos && !consulta.error ? <p role="status" className="text-sm text-slate">Cargando catálogos…</p> : null}
        {datos && tab === 'formas' ? (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {datos.catalogos.formas.map((forma) => (
              <li key={forma.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-ink">{forma.codigo} · {forma.nombre}</p>
                  <p className="text-[11px] text-slate">{forma.activo ? 'Activa' : 'Inactiva'}</p>
                </div>
                {datos.admin ? <Button size="sm" variant="secondary" disabled={ocupado}
                  aria-label={`${forma.activo ? 'Desactivar' : 'Activar'} ${forma.nombre}`}
                  onClick={() => void cambiar(() => cambiarForma(forma.id, !forma.activo))}>
                  {forma.activo ? 'Desactivar' : 'Activar'}
                </Button> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {datos && tab === 'bancos' ? (
          <section className="space-y-3">
            {datos.admin ? <Button size="sm" onClick={() => setEditor('nuevo')}>Agregar institución</Button> : null}
            {datos.catalogos.bancos.length === 0 ? <p className="text-sm text-slate">Todavía no hay instituciones disponibles.</p> : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {datos.catalogos.bancos.map((banco) => (
                  <li key={banco.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-ink">{banco.nombre}</p>
                      <p className="text-[11px] text-slate">{banco.activo ? 'Activa' : 'Inactiva'}{banco.enUso ? ' · Vinculada a cobros' : ''}</p>
                    </div>
                    {datos.admin ? <div className="flex gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => setEditor(banco)}>Editar</Button>
                      {!banco.enUso ? <Button size="sm" variant="danger" disabled={ocupado} onClick={() => void borrar(banco)}>Eliminar</Button> : null}
                    </div> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
        {editor && datos?.admin ? <BancoDialog banco={editor === 'nuevo' ? undefined : editor}
          cerrar={() => setEditor(null)} guardado={() => {
            setEditor(null)
            consulta.recargar()
            notificarFinanzas('La institución bancaria se guardó correctamente.')
          }} /> : null}
      </Card>
    </div>
  )
}

function BancoDialog({ banco, cerrar, guardado }: { banco?: BancoCobro; cerrar: () => void; guardado: () => void }) {
  const [nombre, setNombre] = useState(banco?.nombre ?? '')
  const [activo, setActivo] = useState(banco?.activo ?? true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setError(undefined)
    try {
      await guardarBanco(banco?.id, nombre.trim(), activo)
      guardado()
    } catch (causa) {
      setError(mensajeError(causa))
    } finally {
      setSaving(false)
    }
  }

  return <FormDialog open title={banco ? 'Editar institución bancaria' : 'Agregar institución bancaria'}
    onClose={cerrar} saving={saving} footer={
      <>
        <Button variant="secondary" onClick={cerrar} disabled={saving}>Cancelar</Button>
        <Button type="submit" form="form-banco" disabled={saving}>Guardar institución</Button>
      </>
    }>
    <form id="form-banco" className="space-y-3" onSubmit={(e) => void guardar(e)}>
      <Field label="Nombre" htmlFor="banco-nombre" required>
        <input id="banco-nombre" className={controlFinanciero} required maxLength={150} value={nombre}
          onChange={(e) => setNombre(e.target.value)} />
      </Field>
      <label className="flex gap-2 text-sm text-ink">
        <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
        Activa para nuevos cobros
      </label>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
    </form>
  </FormDialog>
}
