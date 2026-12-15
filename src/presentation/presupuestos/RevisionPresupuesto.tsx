import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { actuarPresupuesto, type AccionPresupuesto, type DetallePresupuesto } from '../../infrastructure/http/presupuestos'
import { Button } from '../ui/Button'
import { Historial } from '../ui/Historial'
import {
  AlertIcon, CheckIcon, ChevronLeftIcon, CloseIcon, CopyIcon, EditIcon, EyeIcon, MessageIcon, SendIcon,
} from '../ui/Icons'
import { VistaPreviaPresupuesto } from './VistaPreviaPresupuesto'
import { estadosPresupuesto } from './estadosPresupuesto'
import { ResumenPresupuesto } from './ResumenPresupuesto'
import {
  BadgeVencido, CampoStitch, EncabezadoPresupuesto, EstadoPresupuestoBadge, PanelPresupuesto,
  campoStitchArea,
} from './presupuestosUi'

const fechaCorta = (valor: string) => valor.slice(0, 10).split('-').reverse().join('/')
const acciones = {
  enviar: 'Enviar a revisión', aprobar: 'Aprobar', observar: 'Solicitar cambios',
  rechazar: 'Rechazar', comentar: 'Agregar comentario', versionar: 'Crear nueva versión',
}
const eventos = {
  enviar: 'Envió a revisión', aprobar: 'Aprobó', observar: 'Solicitó cambios', rechazar: 'Rechazó',
  comentar: 'Agregó un comentario', versionar: 'Creó una versión nueva', editar: 'Guardó cambios',
}
const confirmaciones = { ...acciones, aprobar: 'Aprobar versión', rechazar: 'Rechazar versión', comentar: 'Guardar comentario' }
const motivo = { observar: 'Cambios solicitados', rechazar: 'Motivo del rechazo', comentar: 'Comentario' }
const textoRequerido = { observar: 'Describe los cambios necesarios.', rechazar: 'Indica el motivo del rechazo.', comentar: 'Escribe el comentario.' }

function resultadoAccion(accion: AccionPresupuesto, version: number) {
  switch (accion) {
    case 'aprobar': return `La versión ${version} quedó aprobada.`
    case 'observar': return `Se solicitaron cambios para la versión ${version}. El presupuesto quedó observado.`
    case 'rechazar': return `La versión ${version} fue rechazada y el motivo se guardó en el historial.`
    case 'comentar': return 'El comentario se agregó al historial.'
    case 'enviar': return `La versión ${version} se envió a revisión.`
    case 'versionar': return `La versión ${version + 1} se creó como borrador.`
  }
}

function iconoAccion(accion: AccionPresupuesto) {
  switch (accion) {
    case 'aprobar': return <CheckIcon className="h-4 w-4" />
    case 'enviar': return <SendIcon className="h-4 w-4" />
    case 'observar': return <AlertIcon className="h-4 w-4" />
    case 'rechazar': return <CloseIcon className="h-4 w-4" />
    case 'comentar': return <MessageIcon className="h-4 w-4" />
    case 'versionar': return <CopyIcon className="h-4 w-4" />
    default: return null
  }
}

export function RevisionPresupuesto({ datos, volver, editar, abrir, cargando, anunciar,
  actualizarHistorial, actualizandoHistorial, errorHistorial }: {
  datos: DetallePresupuesto; volver: () => void; editar: () => void; abrir: (id: number, editar?: boolean) => void
  cargando: boolean; anunciar: (texto: string) => void
  actualizarHistorial: () => void; actualizandoHistorial: boolean; errorHistorial: boolean
}) {
  const { flujo } = datos
  const [solicitud, setSolicitud] = useState<{ accion: AccionPresupuesto; clave: string; version: number; id: number; revision?: string }>()
  const [textos, setTextos] = useState<Partial<Record<AccionPresupuesto, string>>>({})
  const [error, setError] = useState<{ texto: string; recargar?: boolean; campo?: boolean }>()
  const [ocupado, setOcupado] = useState(false)
  const [vistaPrevia, setVistaPrevia] = useState<{ id: number; origen: HTMLButtonElement }>()
  const encabezado = useRef<HTMLHeadingElement>(null)
  const tituloFormulario = useRef<HTMLHeadingElement>(null)
  const campoFormulario = useRef<HTMLTextAreaElement>(null)
  const botonOrigen = useRef<HTMLButtonElement>(null)

  useEffect(() => { encabezado.current?.focus() }, [datos.id])
  useEffect(() => {
    if (solicitud) (campoFormulario.current ?? tituloFormulario.current)?.focus()
  }, [solicitud])
  useEffect(() => {
    if (error?.campo) campoFormulario.current?.focus()
  }, [error?.campo])

  const actual = flujo.actualId === datos.id
  const versionActual = flujo.versiones.find(version => version.id === flujo.actualId)
  const opciones: AccionPresupuesto[] = ['comentar']
  if (actual && flujo.estado === 'borrador' && !flujo.vencido) opciones.unshift('enviar')
  if (flujo.puedeDecidir) opciones.unshift(...(flujo.vencido ? [] : ['aprobar'] as const), 'observar', 'rechazar')
  if (!flujo.soloRevision && actual && ['observado', 'aprobado', 'rechazado'].includes(flujo.estado)) opciones.unshift('versionar')
  const accion = solicitud?.accion
  const campoMotivo = accion === 'observar' || accion === 'rechazar' || accion === 'comentar' ? motivo[accion] : undefined
  const texto = accion ? textos[accion] ?? '' : ''
  const titulos = {
    aprobar: '¿Aprobar la versión', enviar: '¿Enviar a revisión la versión', observar: '¿Solicitar cambios en la versión',
    rechazar: '¿Rechazar la versión', versionar: '¿Crear una nueva versión a partir de la versión',
  }
  const tituloAccion = accion === 'comentar' ? `Comentario sobre la versión ${solicitud?.version}`
    : accion ? `${titulos[accion]} ${solicitud?.version}?` : ''

  function abrirVersion(id: number, editar?: boolean) {
    setVistaPrevia(undefined)
    abrir(id, editar)
  }

  async function confirmar() {
    if (!solicitud || ocupado || error?.recargar) return
    if ((solicitud.accion === 'observar' || solicitud.accion === 'rechazar' || solicitud.accion === 'comentar') && !texto.trim()) {
      setError({ texto: textoRequerido[solicitud.accion], campo: true })
      campoFormulario.current?.focus()
      return
    }
    setOcupado(true)
    setError(undefined)
    try {
      const resultado = await actuarPresupuesto(solicitud.id, { ...solicitud, texto: campoMotivo ? texto : undefined })
      anunciar(resultadoAccion(solicitud.accion, solicitud.version))
      setTextos(previos => ({ ...previos, [solicitud.accion]: '' }))
      setSolicitud(undefined)
      encabezado.current?.focus()
      abrirVersion(resultado.id, solicitud.accion === 'versionar')
    } catch (causa) {
      if (causa instanceof ApiError && causa.status === 409) {
        const retenido = campoMotivo ? ' Tu texto sigue aquí.' : ''
        setError({ texto: `La versión cambió.${retenido} Revisa la versión actual antes de continuar.`, recargar: true })
      } else if (causa instanceof ApiError && causa.status < 500) {
        setError({ texto: causa.message, campo: causa.campo === 'texto' })
      } else {
        setError({ texto: campoMotivo
          ? 'No pudimos confirmar la acción. Tu texto sigue aquí. Reintenta con este texto para comprobarlo.'
          : 'No pudimos confirmar la acción. Reintenta para comprobarlo.' })
      }
    } finally { setOcupado(false) }
  }

  return <section className="space-y-6" aria-busy={cargando}>
    <EncabezadoPresupuesto
      badge={<>
        <EstadoPresupuestoBadge estado={flujo.estado} />
        {flujo.vencido && <BadgeVencido />}
      </>}
      title={`Presupuesto P-${flujo.referencia}`}
      titleRef={encabezado}
      descripcion={`Versión ${flujo.numeroVersion} · ${estadosPresupuesto[flujo.estado]}`}
      acciones={<>
        {!flujo.soloRevision && <Button size="stitch" variant="stitchPrimary" disabled={cargando || ocupado}
          onClick={event => setVistaPrevia({ id: datos.id, origen: event.currentTarget })}>
          <EyeIcon className="h-[18px] w-[18px]" />
          Vista previa
        </Button>}
        <Button size="stitch" variant="stitchSecondary" onClick={volver}>
          <ChevronLeftIcon className="h-[18px] w-[18px]" />
          Volver a Presupuestos
        </Button>
      </>} />
    {!cargando && !flujo.soloRevision && <VistaPreviaPresupuesto key={datos.id}
      id={datos.id} version={flujo.numeroVersion} origen={vistaPrevia?.id === datos.id ? vistaPrevia.origen : undefined}
      cerrar={() => setVistaPrevia(actual => actual === vistaPrevia ? undefined : actual)} />}

    <PanelPresupuesto className="overflow-hidden">
      <div className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-stitch-navy">Datos del presupuesto</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs font-semibold text-stitch-muted">Cliente</p>
            <p className="mt-1 text-sm font-medium text-stitch-ink [overflow-wrap:anywhere]">{datos.cliente.nombre}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-stitch-muted">Tipo de documento</p>
            <p className="mt-1 text-sm font-medium text-stitch-ink">
              {datos.tipo === '01' ? 'Factura (DTE-01)' : 'Crédito fiscal (DTE-03)'}
            </p>
          </div>
          {datos.validoHasta && <div>
            <p className="text-xs font-semibold text-stitch-muted">Válido hasta</p>
            <p className="mt-1 text-sm font-medium tabular-nums text-stitch-ink">
              {fechaCorta(datos.validoHasta)}{flujo.vencido && ' · Vencido'}
            </p>
          </div>}
        </div>
      </div>
      <div className="border-t border-stitch-line">
        {datos.lineas.map((linea, i) => {
          const importe = datos.tipo === '01' ? linea.total : linea.subtotal
          return <div key={i}
            className="flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-stitch-surface-soft/40 sm:flex-row sm:items-start sm:justify-between sm:px-6">
            <div className="min-w-0 space-y-1">
              <h3 className="text-sm font-semibold text-stitch-navy [overflow-wrap:anywhere]">
                {linea.productoId === null ? 'Línea de comentario' : `${linea.codigo} · ${linea.nombre}`}
              </h3>
              {linea.productoId !== null && <p className="text-xs text-stitch-muted tabular-nums">
                Cantidad {linea.cantidad} · Precio unitario sin IVA ${linea.precioUnitario}
              </p>}
              {linea.comentario && <p className="whitespace-pre-wrap text-sm text-stitch-ink">{linea.comentario}</p>}
            </div>
            <div className="shrink-0 text-left sm:text-right">
              <p className="text-sm font-semibold tabular-nums text-stitch-ink">
                {linea.productoId === null ? '$0.00' : `$${importe}`}
              </p>
            </div>
          </div>
        })}
      </div>
      <div className="flex flex-col gap-5 border-t border-stitch-line bg-stitch-surface-soft/40 p-5 sm:p-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-xl space-y-2">
          <h2 className="text-sm font-semibold text-stitch-navy">Condiciones y comentarios</h2>
          {datos.comentarios.length > 0 ? <div className="space-y-1 text-sm text-stitch-ink">
            {datos.comentarios.map((b, i) => <p key={i} className="whitespace-pre-wrap">
              {b.formato === 'vineta' ? '• ' : b.formato === 'numero'
                ? `${i - (datos.comentarios.slice(0, i).findLastIndex(x => x.formato !== 'numero'))}. ` : ''}
              {b.segmentos.map((s, j) => s.negrita
                ? <strong key={j}>{s.texto}</strong> : <span key={j}>{s.texto}</span>)}
            </p>)}
          </div> : <p className="text-sm text-stitch-muted">Este presupuesto no tiene comentarios generales.</p>}
        </div>
        <ResumenPresupuesto variante="inline" className="w-full md:w-72"
          conIva={datos.tipo === '01'} subtotal={`$${datos.tipo === '01' ? datos.total : datos.subtotal}`}
          iva={`$${datos.iva}`} total={`$${datos.total}`} />
      </div>
    </PanelPresupuesto>

    <div className="flex flex-wrap items-center gap-3">
      {actual && flujo.estado === 'borrador' && <Button size="stitch" variant="stitchPrimary" disabled={cargando} onClick={editar}>
        <EditIcon className="h-[18px] w-[18px]" />
        Editar borrador
      </Button>}
      {opciones.map(a => <Button key={a}
        variant={a === 'versionar' ? 'stitchSoft' : a === 'aprobar' ? 'stitchPrimary' : 'stitchSecondary'}
        size="stitch" disabled={ocupado || cargando} onClick={e => {
          botonOrigen.current = e.currentTarget
          anunciar(''); setError(undefined)
          setSolicitud({ accion: a, revision: datos.revision, id: datos.id, version: flujo.numeroVersion, clave: crypto.randomUUID() })
        }}>{iconoAccion(a)}{acciones[a]}</Button>)}
    </div>

    {solicitud && <PanelPresupuesto className="space-y-4 p-5 sm:p-6">
      <h2 ref={tituloFormulario} tabIndex={-1} className="text-base font-semibold text-stitch-navy">{tituloAccion}</h2>
      {solicitud.accion === 'versionar' && <p className="text-sm text-stitch-muted">
        Se conservará esta versión. El nuevo borrador requerirá su propia revisión.
      </p>}
      {solicitud.accion === 'rechazar' && <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">
        La versión quedará rechazada y el motivo se registrará en el historial.
      </p>}
      {campoMotivo && <CampoStitch label={campoMotivo} htmlFor="motivo-presupuesto" required
        error={error?.campo ? error.texto : undefined} errorId="motivo-presupuesto-error">
        <textarea ref={campoFormulario} id="motivo-presupuesto" rows={3} maxLength={1000} className={campoStitchArea}
          disabled={ocupado} required aria-invalid={error?.campo}
          aria-describedby={error?.campo ? 'motivo-presupuesto-error' : undefined}
          value={texto} onChange={e => {
            const valor = e.target.value
            setTextos(t => ({ ...t, [solicitud.accion]: valor }))
            if (valor.trim() && error?.campo) setError(undefined)
          }} />
      </CampoStitch>}
      {error && !error.campo && <p role="alert"
        className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">{error.texto}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="stitch" variant={solicitud.accion === 'rechazar' ? 'dangerSolid' : 'stitchPrimary'}
          onClick={() => void confirmar()} disabled={ocupado || Boolean(error?.recargar)}>
          {ocupado ? 'Guardando…' : confirmaciones[solicitud.accion]}
        </Button>
        <Button size="stitch" variant="stitchSecondary" disabled={ocupado} onClick={() => {
          setSolicitud(undefined)
          setError(undefined)
          const origen = botonOrigen.current
          if (origen?.isConnected && !origen.disabled) origen.focus()
          else encabezado.current?.focus()
        }}>Cancelar</Button>
        {error?.recargar && <Button size="stitch" variant="stitchSecondary" onClick={() => {
          abrirVersion(flujo.actualId)
        }}>Revisar estado actual</Button>}
      </div>
    </PanelPresupuesto>}

    <Historial key={flujo.referencia} zonaHoraria="America/El_Salvador" titulo="Historial de actividad"
      contexto={<div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Versiones del presupuesto">
          {flujo.versiones.map(v => <Button key={v.id} size="stitchSm"
            variant={v.id === datos.id ? 'stitchSoft' : 'stitchSecondary'}
            disabled={v.id === datos.id || ocupado || cargando}
            aria-current={v.id === datos.id ? 'true' : undefined}
            onClick={() => abrirVersion(v.id)}>Versión {v.numeroVersion} · {
              v.estado === 'aprobado' && v.id !== flujo.aprobadaVigente?.id
                ? 'Aprobada anteriormente' : estadosPresupuesto[v.estado]
            }</Button>)}
        </div>
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold text-stitch-muted">Versión consultada</dt>
            <dd className="mt-0.5 font-semibold text-stitch-navy">{flujo.numeroVersion} · {estadosPresupuesto[flujo.estado]}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-stitch-muted">Versión actual</dt>
            <dd className="mt-0.5 font-semibold text-stitch-navy">{versionActual?.numeroVersion ?? (actual ? flujo.numeroVersion : '—')}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-stitch-muted">Versión comercial vigente</dt>
            <dd className="mt-0.5 font-semibold text-stitch-navy">{flujo.aprobadaVigente?.numeroVersion ?? 'Ninguna'}</dd>
          </div>
        </dl>
        {!actual && <Button size="stitchSm" variant="stitchSecondary" onClick={() => abrirVersion(flujo.actualId)}>
          Ver versión actual{versionActual && ` · ${versionActual.numeroVersion}`}
        </Button>}
      </div>}
      actualizar={actualizarHistorial} actualizando={actualizandoHistorial} errorActualizacion={errorHistorial}
      entradas={flujo.historial.map(e => ({
        id: e.id, titulo: `Versión ${e.numeroVersion} · ${eventos[e.accion]}`, autor: e.actor ?? 'Usuario',
        fecha: e.fecha, detalle: e.texto,
      }))} />
  </section>
}
