import { useCallback, useState, type FormEvent } from 'react'
import {
  cambiarForma, catalogosCobros, eliminarBanco, guardarBanco,
  type BancoCobro, type CatalogosCobros,
} from '../../infrastructure/http/cobros'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Card'
import { ListadoLocal } from '../ui/ListadoRegistros'
import { filtroActivos } from '../ui/listadoOpciones'
import { ErrorState, LoadingState } from '../ui/States'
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
    acento: 'bg-sky-soft text-sky-deep',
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {secciones.map(({ id, titulo, descripcion, Icono, acento }) => (
          <button
            key={id}
            type="button"
            aria-label={titulo}
            aria-describedby={`config-${id}-descripcion`}
            onClick={() => setSeccion(id)}
            className="group flex h-full items-center justify-between gap-4 rounded-2xl border border-line bg-white p-5 text-left shadow-[0_18px_45px_-32px_rgba(15,47,99,0.45)] transition-colors hover:border-navy/40 hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-navy"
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
  const leer = useCallback((signal: AbortSignal) => catalogosCobros(true, signal), [])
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
      : <LoadingState label="Cargando catálogos…" />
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
  return <ErrorState message={mensaje} onRetry={reintentar} variant="boxed" />
}

function FormasPanel({ datos, ocupado, cambiar }: {
  datos: CatalogosCobros
  ocupado: boolean
  cambiar: (operacion: () => Promise<void>) => Promise<void>
}) {
  const formas = datos.formas
  const activas = formas.filter((forma) => forma.activo).length

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-soft px-3 py-2">
        <p className="text-[12px] text-slate">Formas de pago configuradas</p>
        <p className="text-[12px] font-semibold text-navy">{activas} de {formas.length} activas</p>
      </div>

      <ListadoLocal etiqueta="Formas de pago" placeholder="Código o nombre" filtro={filtroActivos}
        filas={formas.map(forma => {
          const Icono = iconoForma(forma.codigo)
          return {
            id: forma.id, codigo: forma.codigo, titulo: <span className="inline-flex items-center gap-2"><Icono className="size-4 shrink-0" />{forma.nombre}</span>,
            texto: forma.codigo + ' ' + forma.nombre, filtro: String(forma.activo),
            estado: <Badge tone={forma.activo ? 'teal' : 'neutral'}>{forma.activo ? 'Activa' : 'Inactiva'}</Badge>,
            acciones: <Button size="sm" variant={forma.activo ? 'secondary' : 'info'} disabled={ocupado}
              aria-label={(forma.activo ? 'Desactivar ' : 'Activar ') + forma.nombre}
              onClick={() => void cambiar(() => cambiarForma(forma.id, !forma.activo))}>{forma.activo ? 'Desactivar' : 'Activar'}</Button>,
          }
        })} />
    </div>
  )
}

function BancosPanel({ datos, ocupado, editor, setEditor, guardado, borrar }: {
  datos: CatalogosCobros
  ocupado: boolean
  editor: EditorBanco | null
  setEditor: (editor: EditorBanco | null) => void
  guardado: () => void
  borrar: (banco: BancoCobro) => Promise<void>
}) {
  const editado = editor?.tipo === 'editar' ? editor.banco : undefined
  return <div className="space-y-3">
    <Button size="sm" onClick={() => setEditor({ tipo: 'nuevo' })} disabled={editor?.tipo === 'nuevo'}>Agregar institución</Button>
    {editor && <FormBanco key={editado?.id ?? 'nuevo'} banco={editado} onGuardado={guardado} onCancelar={() => setEditor(null)} />}
    <ListadoLocal etiqueta="Instituciones bancarias" placeholder="Nombre de la institución" filtro={filtroActivos}
      filas={datos.bancos.map(banco => ({
        id: banco.id, codigo: banco.id, titulo: <span className="inline-flex items-center gap-2"><BankIcon className="size-4 shrink-0" />{banco.nombre}</span>,
        texto: banco.nombre, filtro: String(banco.activo),
        datos: banco.enUso ? 'En uso: no se puede eliminar' : undefined,
        estado: <Badge tone={banco.activo ? 'teal' : 'neutral'}>{banco.activo ? 'Activa' : 'Inactiva'}</Badge>,
        acciones: <>
          <Button size="sm" variant="secondary" onClick={() => setEditor({ tipo: 'editar', banco })}>Editar</Button>
          {!banco.enUso && <Button size="sm" variant="danger" disabled={ocupado} onClick={() => void borrar(banco)}>Eliminar</Button>}
        </>,
      }))} />
  </div>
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
      className="space-y-2.5 rounded-xl border border-navy/20 bg-surface-soft p-3">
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
