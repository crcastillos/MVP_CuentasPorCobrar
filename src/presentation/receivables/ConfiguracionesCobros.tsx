import { useCallback, useState, type FormEvent } from 'react'
import { getMe } from '../../infrastructure/http/auth'
import {
  cambiarForma, catalogosCobros, eliminarBanco, guardarBanco,
  type BancoCobro, type CatalogosCobros,
} from '../../infrastructure/http/cobros'
import { Button } from '../ui/Button'
import { PageHeader } from '../ui/Layout'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { CatalogosMaestrosPanel } from './CatalogosMaestrosPanel'
import {
  BankIcon, CashIcon, ChevronRightIcon, CreditCardIcon, FileIcon, InfoIcon, SparkIcon,
} from '../ui/Icons'
import {
  confirmarCambio, controlFinanciero, mensajeError, notificarFinanzas, useLecturaFinanciera,
} from './finanzasUi'

type Seccion = 'formas' | 'bancos' | 'maestros'

interface DatosCatalogos {
  admin: boolean
  catalogos: CatalogosCobros
}

interface DefinicionSeccion {
  id: Seccion
  titulo: string
  descripcion: string
  Icono: typeof CreditCardIcon
  acento: string
}

const secciones: DefinicionSeccion[] = [
  {
    id: 'formas',
    titulo: 'Formas de pago',
    descripcion: 'Activa o desactiva las formas de pago disponibles al registrar cobros.',
    Icono: CreditCardIcon,
    acento: 'bg-navy/8 text-navy',
  },
  {
    id: 'bancos',
    titulo: 'Instituciones bancarias',
    descripcion: 'Administra el catálogo de bancos que se usan en los cobros.',
    Icono: BankIcon,
    acento: 'bg-sky-soft text-[#085d8e]',
  },
  {
    id: 'maestros',
    titulo: 'Catálogos maestros',
    descripcion: 'Consulta y administra los catálogos de referencia del receptor DTE.',
    Icono: FileIcon,
    acento: 'bg-teal-soft text-teal',
  },
]

const iconosForma: Record<string, typeof CashIcon> = {
  '01': CashIcon,
  '02': CreditCardIcon,
  '03': CreditCardIcon,
  '04': FileIcon,
  '05': BankIcon,
  '08': CreditCardIcon,
  '09': CreditCardIcon,
  '11': SparkIcon,
  '12': SparkIcon,
  '13': FileIcon,
  '14': BankIcon,
  '99': InfoIcon,
}

const iconoForma = (codigo: string) => iconosForma[codigo] ?? CashIcon

type EditorBanco = { tipo: 'nuevo' } | { tipo: 'editar'; banco: BancoCobro }

export function ConfiguracionesCobros() {
  const [seccion, setSeccion] = useState<Seccion | null>(null)
  const [guardandoMaestro, setGuardandoMaestro] = useState(false)
  const activa = secciones.find((item) => item.id === seccion) ?? null

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <PageHeader
        eyebrow="Configuración"
        title="Configuraciones"
        description="Selecciona una tarjeta para administrar sus opciones en una ventana independiente."
      />

      <div className="grid gap-3 sm:grid-cols-2">
        {secciones.map(({ id, titulo, descripcion, Icono, acento }) => (
          <button
            key={id}
            type="button"
            aria-label={titulo}
            aria-describedby={`config-${id}-descripcion`}
            onClick={() => setSeccion(id)}
            className="group flex h-full items-center justify-between gap-4 rounded-2xl border border-line bg-white p-5 text-left shadow-[0_18px_45px_-32px_rgba(15,47,99,0.45)] transition-colors hover:border-navy/40 hover:bg-[#f8fbff] focus-visible:outline-2 focus-visible:outline-navy"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-display text-[15px] font-semibold leading-tight text-navy">{titulo}</span>
              <span id={`config-${id}-descripcion`} className="mt-1.5 block text-[12px] leading-relaxed text-slate">
                {descripcion}
              </span>
              <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-navy group-hover:underline">
                Abrir configuración
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </span>
            </span>
            <span aria-hidden="true" className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${acento}`}>
              <Icono className="h-6 w-6" />
            </span>
          </button>
        ))}
      </div>

      {activa ? (
        <FormDialog
          open
          size={activa.id === 'maestros' ? 'xl' : 'lg'}
          saving={guardandoMaestro}
          title={activa.titulo}
          subtitle={activa.descripcion}
          onClose={() => setSeccion(null)}
        >
          {activa.id === 'maestros'
            ? <CatalogosMaestrosPanel ocupado={guardandoMaestro} setOcupado={setGuardandoMaestro} />
            : <PanelConfiguracion seccion={activa.id} />}
        </FormDialog>
      ) : null}
    </div>
  )
}

function PanelConfiguracion({ seccion }: { seccion: Exclude<Seccion, 'maestros'> }) {
  const leer = useCallback(async (signal: AbortSignal) => {
    const usuario = await getMe()
    const admin = usuario.roles.includes('Admin')
    return { admin, catalogos: await catalogosCobros(admin, signal) }
  }, [])
  const consulta = useLecturaFinanciera(leer)
  const [ocupado, setOcupado] = useState(false)
  const [editor, setEditor] = useState<EditorBanco | null>(null)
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
    if (editor?.tipo === 'editar' && editor.banco.id === banco.id) setEditor(null)
    await cambiar(() => eliminarBanco(banco.id))
  }

  const guardado = () => {
    setEditor(null)
    consulta.recargar()
    notificarFinanzas('La institución bancaria se guardó correctamente.')
  }

  if (!datos) {
    return consulta.error
      ? <EstadoError mensaje={consulta.error} reintentar={consulta.recargar} />
      : <p role="status" className="text-sm text-slate">Cargando catálogos…</p>
  }

  return (
    <div className="space-y-3">
      {consulta.error ? <EstadoError mensaje={consulta.error} reintentar={consulta.recargar} /> : null}
      {seccion === 'formas'
        ? <FormasPanel datos={datos} ocupado={ocupado} cambiar={cambiar} />
        : <BancosPanel datos={datos} ocupado={ocupado} editor={editor} setEditor={setEditor}
            guardado={guardado} borrar={borrar} />}
    </div>
  )
}

function EstadoError({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2">
      <p role="alert" className="text-sm text-danger">{mensaje}</p>
      <Button size="sm" variant="secondary" onClick={reintentar}>Reintentar</Button>
    </div>
  )
}

function FormasPanel({ datos, ocupado, cambiar }: {
  datos: DatosCatalogos
  ocupado: boolean
  cambiar: (operacion: () => Promise<void>) => Promise<void>
}) {
  const formas = datos.catalogos.formas
  const activas = formas.filter((forma) => forma.activo).length

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-[#f8fbff] px-3 py-2">
        <p className="text-[12px] text-slate">Formas de pago configuradas</p>
        <p className="text-[12px] font-semibold text-navy">{activas} de {formas.length} activas</p>
      </div>

      <ul className="space-y-2">
        {formas.map((forma) => {
          const Icono = iconoForma(forma.codigo)
          return (
            <li key={forma.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-white px-3 py-2.5">
              <span aria-hidden="true"
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${forma.activo ? 'bg-sky-soft text-[#085d8e]' : 'bg-mist text-slate'}`}>
                <Icono className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-medium leading-snug text-ink">{forma.codigo} · {forma.nombre}</p>
                <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${forma.activo ? 'bg-teal-soft text-[#0a7c6c]' : 'bg-mist text-slate'}`}>
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${forma.activo ? 'bg-teal' : 'bg-slate-soft'}`} />
                  {forma.activo ? 'Activa' : 'Inactiva'}
                </span>
              </div>
              {datos.admin ? (
                <Button size="sm" variant={forma.activo ? 'secondary' : 'info'} disabled={ocupado}
                  aria-label={`${forma.activo ? 'Desactivar' : 'Activar'} ${forma.nombre}`}
                  onClick={() => void cambiar(() => cambiarForma(forma.id, !forma.activo))}>
                  {forma.activo ? 'Desactivar' : 'Activar'}
                </Button>
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function BancosPanel({ datos, ocupado, editor, setEditor, guardado, borrar }: {
  datos: DatosCatalogos
  ocupado: boolean
  editor: EditorBanco | null
  setEditor: (editor: EditorBanco | null) => void
  guardado: () => void
  borrar: (banco: BancoCobro) => Promise<void>
}) {
  const bancos = datos.catalogos.bancos

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-slate">
          {bancos.length} {bancos.length === 1 ? 'institución' : 'instituciones'} en el catálogo
        </p>
        {datos.admin ? (
          <Button size="sm" onClick={() => setEditor({ tipo: 'nuevo' })} disabled={editor?.tipo === 'nuevo'}>
            Agregar institución
          </Button>
        ) : null}
      </div>

      {editor?.tipo === 'nuevo' ? (
        <FormBanco onGuardado={guardado} onCancelar={() => setEditor(null)} />
      ) : null}

      {bancos.length === 0 ? (
        <p className="text-sm text-slate">Todavía no hay instituciones disponibles.</p>
      ) : (
        <ul className="space-y-2">
          {bancos.map((banco) => (
            editor?.tipo === 'editar' && editor.banco.id === banco.id ? (
              <li key={banco.id}>
                <FormBanco banco={banco} onGuardado={guardado} onCancelar={() => setEditor(null)} />
              </li>
            ) : (
              <li key={banco.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-white px-3 py-2.5">
                <span aria-hidden="true"
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${banco.activo ? 'bg-sky-soft text-[#085d8e]' : 'bg-mist text-slate'}`}>
                  <BankIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-medium leading-snug text-ink">{banco.nombre}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${banco.activo ? 'bg-teal-soft text-[#0a7c6c]' : 'bg-mist text-slate'}`}>
                      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${banco.activo ? 'bg-teal' : 'bg-slate-soft'}`} />
                      {banco.activo ? 'Activa' : 'Inactiva'}
                    </span>
                    {banco.enUso ? (
                      <span className="inline-flex items-center rounded-full bg-sky-soft px-2 py-0.5 text-[10.5px] font-semibold text-[#085d8e]">
                        Vinculada a cobros
                      </span>
                    ) : null}
                  </div>
                </div>
                {datos.admin ? (
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => setEditor({ tipo: 'editar', banco })}>Editar</Button>
                    {!banco.enUso ? (
                      <Button size="sm" variant="danger" disabled={ocupado} onClick={() => void borrar(banco)}>Eliminar</Button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            )
          ))}
        </ul>
      )}
    </div>
  )
}

function FormBanco({ banco, onGuardado, onCancelar }: {
  banco?: BancoCobro
  onGuardado: () => void
  onCancelar: () => void
}) {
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
      onGuardado()
    } catch (causa) {
      setError(mensajeError(causa))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(e) => void guardar(e)}
      className="space-y-2.5 rounded-xl border border-navy/20 bg-[#f8fbff] p-3">
      <Field label={banco ? 'Editar institución' : 'Nueva institución'} htmlFor="banco-nombre" required>
        <input id="banco-nombre" className={controlFinanciero} required maxLength={150} value={nombre}
          autoFocus onChange={(e) => setNombre(e.target.value)} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
        Activa para nuevos cobros
      </label>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={saving}>Guardar</Button>
        <Button type="button" size="sm" variant="secondary" onClick={onCancelar} disabled={saving}>Cancelar</Button>
      </div>
    </form>
  )
}
