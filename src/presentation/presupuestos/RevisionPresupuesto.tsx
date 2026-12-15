import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { actuarPresupuesto, type AccionPresupuesto, type DetallePresupuesto } from '../../infrastructure/http/presupuestos'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Field } from '../ui/Field'
import { Historial } from '../ui/Historial'
import { PageHeader } from '../ui/Layout'
import { controlFinanciero } from '../receivables/finanzasUi'
import { VistaPreviaPresupuesto } from './VistaPreviaPresupuesto'
import { estadosPresupuesto } from './estadosPresupuesto'
import { ResumenPresupuesto } from './ResumenPresupuesto'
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
          ? 'No pudimos confirmar la acción. Tu texto sigue aquí. Reintenta con el mismo texto para comprobarlo.'
          : 'No pudimos confirmar la acción. Reintenta para comprobarlo.' })
      }
    } finally { setOcupado(false) }
  }

  return <section className="space-y-4" aria-busy={cargando}>
    <PageHeader title="Presupuesto" titleRef={encabezado} eyebrow={estadosPresupuesto[flujo.estado]} description={`P-${flujo.referencia} · Versión consultada ${flujo.numeroVersion}`}
      actions={<>
        {!flujo.soloRevision && <Button disabled={cargando || ocupado}
          onClick={event => setVistaPrevia({ id: datos.id, origen: event.currentTarget })}>Vista previa</Button>}
        <Button variant="secondary" onClick={volver}>Volver a Presupuestos</Button>
      </>} />
    {!cargando && !flujo.soloRevision && <VistaPreviaPresupuesto key={datos.id}
      id={datos.id} version={flujo.numeroVersion} origen={vistaPrevia?.id === datos.id ? vistaPrevia.origen : undefined}
      cerrar={() => setVistaPrevia(actual => actual === vistaPrevia ? undefined : actual)} />}
    <Card className="space-y-3 p-4 [overflow-wrap:anywhere]">
      <h2 className="font-semibold">Datos del presupuesto</h2>
      <div className="grid gap-2 text-sm sm:grid-cols-3">
        <p><strong>Cliente</strong> {datos.cliente.nombre}</p>
        <p>{datos.tipo === '01' ? 'Factura (DTE-01)' : 'Crédito fiscal (DTE-03)'}</p>
        {datos.validoHasta && <p><strong>Válido hasta</strong> {datos.validoHasta.split('-').reverse().join('/')}{flujo.vencido && ' · Vencido'}</p>}
      </div>
    </Card>
    <Card className="space-y-3 p-4 [overflow-wrap:anywhere]">
      <h2 className="font-semibold">Líneas del presupuesto</h2>
      <ul className="space-y-2 divide-y divide-line">
        {datos.lineas.map((linea, i) => <li key={i} className="pt-2 text-sm">
          <strong>{linea.productoId === null ? 'Línea de comentario · $0.00' : `${linea.codigo} · ${linea.nombre}`}</strong>
          {linea.productoId !== null && <p>Cantidad {linea.cantidad} · Precio unitario sin IVA USD {linea.precioUnitario}</p>}
          {linea.comentario && <p className="whitespace-pre-wrap">{linea.comentario}</p>}
        </li>)}
      </ul>
      {datos.comentarios.length > 0 && <div className="text-sm whitespace-pre-wrap">
        <h2 className="font-semibold">Comentarios generales</h2>
        {datos.comentarios.map((b, i) => <p key={i}>
          {b.formato === 'vineta' ? '• ' : b.formato === 'numero' ? `${i - (datos.comentarios.slice(0, i).findLastIndex(x => x.formato !== 'numero'))}. ` : ''}
          {b.segmentos.map((s, j) => s.negrita ? <strong key={j}>{s.texto}</strong> : <span key={j}>{s.texto}</span>)}
        </p>)}
      </div>}
    </Card>
    <ResumenPresupuesto conIva={datos.tipo === '01'} subtotal={`USD ${datos.tipo === '01' ? datos.total : datos.subtotal}`}
      iva={`USD ${datos.iva}`} total={`USD ${datos.total}`} />
    <div className="flex flex-wrap gap-2">
      {actual && flujo.estado === 'borrador' && <Button disabled={cargando} onClick={editar}>Editar borrador</Button>}
      {opciones.map(a => <Button key={a} variant="secondary" disabled={ocupado || cargando} onClick={e => {
        botonOrigen.current = e.currentTarget
        anunciar(''); setError(undefined)
        setSolicitud({ accion: a, revision: datos.revision, id: datos.id, version: flujo.numeroVersion, clave: crypto.randomUUID() })
      }}>{acciones[a]}</Button>)}
    </div>
    {solicitud && <Card className="space-y-3 p-4">
      <h2 ref={tituloFormulario} tabIndex={-1} className="font-semibold">{tituloAccion}</h2>
      {solicitud.accion === 'versionar' && <p className="text-sm">Se conservará esta versión. El nuevo borrador requerirá su propia revisión.</p>}
      {solicitud.accion === 'rechazar' && <p className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger">
        La versión quedará rechazada y el motivo se registrará en el historial.
      </p>}
      {campoMotivo && <Field label={campoMotivo} htmlFor="motivo-presupuesto" labelStyle="plain" required
        error={error?.campo ? error.texto : undefined} errorId="motivo-presupuesto-error">
        <textarea ref={campoFormulario} id="motivo-presupuesto" rows={3} maxLength={1000} className={controlFinanciero + ' w-full'} disabled={ocupado}
          required aria-invalid={error?.campo} aria-describedby={error?.campo ? 'motivo-presupuesto-error' : undefined}
          value={texto} onChange={e => {
            const valor = e.target.value
            setTextos(t => ({ ...t, [solicitud.accion]: valor }))
            if (valor.trim() && error?.campo) setError(undefined)
          }} />
      </Field>}
      {error && !error.campo && <p role="alert" className="text-sm text-danger">{error.texto}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant={solicitud.accion === 'rechazar' ? 'dangerSolid' : 'primary'}
          onClick={() => void confirmar()} disabled={ocupado || Boolean(error?.recargar)}>{ocupado ? 'Guardando…' : confirmaciones[solicitud.accion]}</Button>
        <Button variant="secondary" disabled={ocupado} onClick={() => {
          setSolicitud(undefined)
          setError(undefined)
          const origen = botonOrigen.current
          if (origen?.isConnected && !origen.disabled) origen.focus()
          else encabezado.current?.focus()
        }}>Cancelar</Button>
        {error?.recargar && <Button variant="secondary" onClick={() => {
          abrirVersion(flujo.actualId)
        }}>Revisar estado actual</Button>}
      </div>
    </Card>}
    <Card className="space-y-3 p-4">
      <h2 className="font-semibold">Versiones</h2>
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div><dt className="text-slate">Versión consultada</dt><dd className="font-semibold">{flujo.numeroVersion} · {estadosPresupuesto[flujo.estado]}</dd></div>
        <div><dt className="text-slate">Versión actual</dt><dd className="font-semibold">{versionActual?.numeroVersion ?? (actual ? flujo.numeroVersion : '—')}</dd></div>
        <div><dt className="text-slate">Versión comercial vigente</dt><dd className="font-semibold">{flujo.aprobadaVigente?.numeroVersion ?? 'Ninguna'}</dd></div>
      </dl>
      {!actual && <Button size="sm" variant="secondary" onClick={() => abrirVersion(flujo.actualId)}>
        Ver versión actual{versionActual && ` · ${versionActual.numeroVersion}`}
      </Button>}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Versiones del presupuesto">
        {flujo.versiones.map(v => <Button key={v.id} size="sm" variant="secondary" disabled={v.id === datos.id || ocupado || cargando}
          aria-current={v.id === datos.id ? 'true' : undefined}
          onClick={() => abrirVersion(v.id)}>Versión {v.numeroVersion} · {
            v.estado === 'aprobado' && v.id !== flujo.aprobadaVigente?.id ? 'Aprobada anteriormente' : estadosPresupuesto[v.estado]
          }</Button>)}
      </div>
    </Card>
    <Historial key={flujo.referencia} zonaHoraria="America/El_Salvador" actualizar={actualizarHistorial}
      actualizando={actualizandoHistorial} errorActualizacion={errorHistorial}
      entradas={flujo.historial.map(e => ({
        id: e.id, titulo: `Versión ${e.numeroVersion} · ${eventos[e.accion]}`, autor: e.actor ?? 'Usuario',
        fecha: e.fecha, detalle: e.texto,
      }))} />
  </section>
}
