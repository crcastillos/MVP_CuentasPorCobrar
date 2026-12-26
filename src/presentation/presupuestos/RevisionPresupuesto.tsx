import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { actuarPresupuesto, type AccionPresupuesto, type DetallePresupuesto } from '../../infrastructure/http/presupuestos'
import { Button } from '../ui/Button'
import { Historial } from '../ui/Historial'
import { Card } from '../ui/Card'
import { DialogShell } from '../ui/DialogShell'
import { Field } from '../ui/Field'
import { PageHeader } from '../ui/Layout'
import { FacturacionPresupuesto } from './FacturacionPresupuesto'
import { controlAreaClassName } from '../ui/controls'
import {
  AlertIcon, CheckIcon, ChevronLeftIcon, CloseIcon, CopyIcon, EditIcon, EyeIcon, MessageIcon, SendIcon,
} from '../ui/Icons'
import { VistaPreviaPresupuesto } from './VistaPreviaPresupuesto'
import { estadosPresupuesto, tonoEstado } from './estadosPresupuesto'
import { fechaCorta, precio, vigencia } from '../ui/formatos'
import { FichaResumen } from '../ui/FichaResumen'
import { AnticipoPresupuestoPanel } from './AnticipoPresupuestoPanel'
import { AdquisicionPresupuesto } from './AdquisicionPresupuesto'
import { claseTono, type TonoEstado } from '../ui/estados'
import { formatMoney } from '../../shared/format'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/presentation/shadcn/ui/table'
import { ResumenPresupuesto } from './ResumenPresupuesto'
import { BadgeVencido, EstadoPresupuestoBadge } from './EstadoPresupuestoBadge'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { iconos } from '../layout/navegacion'

const acciones = {
  enviar: 'Enviar a revisión', aprobar: 'Aprobar', observar: 'Pedir cambios',
  rechazar: 'Rechazar', comentar: 'Agregar comentario', versionar: 'Crear nueva versión',
}
const eventos = {
  enviar: 'Envió a revisión', aprobar: 'Aprobó', observar: 'Pidió cambios', rechazar: 'Rechazó',
  comentar: 'Agregó un comentario', versionar: 'Creó una versión nueva', editar: 'Guardó cambios',
}
const confirmaciones = { ...acciones, aprobar: 'Aprobar versión', rechazar: 'Rechazar versión', comentar: 'Guardar comentario' }
const motivo = { observar: 'Qué debe cambiar', rechazar: 'Motivo del rechazo', comentar: 'Comentario' }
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

const tonoAccion: Record<AccionPresupuesto, TonoEstado> = {
  enviar: 'proceso', aprobar: 'correcto', observar: 'atencion',
  rechazar: 'error', comentar: 'neutro', versionar: 'neutro',
}
const claseEvento = {
  ...Object.fromEntries(Object.entries(tonoAccion).map(([accion, tono]) => [accion, claseTono[tono]])) as Record<AccionPresupuesto, string>,
  editar: claseTono.neutro,
}
const tipos = { '01': 'Factura (DTE-01)', '03': 'Crédito fiscal (DTE-03)' }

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
  const campoFormulario = useRef<HTMLTextAreaElement>(null)
  const botonOrigen = useRef<HTMLButtonElement>(null)
  const destinoFoco = useRef<HTMLElement>(null)

  useEffect(() => { encabezado.current?.focus() }, [datos.id])
  useEffect(() => {
    if (solicitud) campoFormulario.current?.focus()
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
    aprobar: '¿Aprobar la versión', enviar: '¿Enviar a revisión la versión', observar: '¿Pedir cambios en la versión',
    rechazar: '¿Rechazar la versión', versionar: '¿Crear una nueva versión a partir de la versión',
  }
  const tituloAccion = accion === 'comentar' ? `Comentario sobre la versión ${solicitud?.version}`
    : accion ? `${titulos[accion]} ${solicitud?.version}?` : ''
  const consecuencias: Partial<Record<AccionPresupuesto, string>> = {
    enviar: 'El revisor podrá aprobarla, pedir cambios o rechazarla.',
    aprobar: 'Será la versión comercial: podrá descargarse e imprimirse mientras esté vigente.',
    observar: 'Quedará observada. Para corregirla habrá que crear una versión nueva.',
    rechazar: 'La versión quedará rechazada y el motivo se registrará en el historial.',
    versionar: 'Se conservará esta versión. El nuevo borrador requerirá su propia revisión.',
  }

  // Siguiente paso: qué espera esta versión, según el estado y los permisos que ya envía el servidor.
  const ultimoMotivo = (accionHistorial: AccionPresupuesto, version?: number) => flujo.historial
    .filter(e => e.accion === accionHistorial && e.texto && (version === undefined || e.numeroVersion === version))
    .sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
  function siguientePaso(): [string, string?] {
    if (!actual) return ['Estás viendo una versión anterior', `La versión actual es la ${versionActual?.numeroVersion ?? '—'}.`]
    if (flujo.puedeDecidir) {
      if (flujo.vencido) return ['La vigencia venció', 'Ya no se puede aprobar. Puedes pedir cambios o rechazar.']
      const previo = ultimoMotivo('observar')
      return [`Te toca decidir sobre la versión ${flujo.numeroVersion}`,
        previo && `En la versión ${previo.numeroVersion} se pidió: “${previo.texto}”`]
    }
    switch (flujo.estado) {
      case 'borrador': return flujo.vencido
        ? ['La vigencia venció', 'Actualiza la fecha del borrador antes de enviarlo.']
        : ['Falta enviarlo a revisión', 'Revisa los datos y envíalo cuando esté listo.']
      case 'enRevision': return ['Esperando la decisión del revisor']
      case 'observado': return ['Se pidieron cambios', ultimoMotivo('observar', flujo.numeroVersion)?.texto ?? undefined]
      case 'rechazado': return ['Versión rechazada', ultimoMotivo('rechazar', flujo.numeroVersion)?.texto ?? undefined]
      case 'aprobado': return flujo.vencido
        ? ['Aprobada, pero vencida', 'Esta copia solo se puede consultar.']
        : flujo.aprobadaVigente?.id === datos.id
          ? ['Versión comercial vigente', 'Ya puedes descargarla desde la vista previa y enviarla.']
          : ['Aprobada anteriormente', 'Esta copia solo se puede consultar.']
    }
  }
  const [paso, detallePaso] = siguientePaso()
  const vigente = !flujo.soloRevision && !flujo.vencido && flujo.estado === 'aprobado' && flujo.aprobadaVigente?.id === datos.id
  const editable = actual && flujo.estado === 'borrador'
  const principal: AccionPresupuesto | 'editar' | 'previa' | undefined = opciones.includes('aprobar') ? 'aprobar'
    : opciones.includes('enviar') ? 'enviar'
      : editable ? 'editar' : vigente ? 'previa' : opciones.includes('versionar') ? 'versionar' : undefined
  const orden: AccionPresupuesto[] = ['aprobar', 'enviar', 'versionar', 'observar', 'comentar', 'rechazar']
  const plazo = vigencia(datos.validoHasta, flujo.vencido)
  const conIva = datos.tipo === '01'
  const importe = (linea: DetallePresupuesto['lineas'][number]) =>
    linea.productoId === null ? '$0.00' : formatMoney(conIva ? linea.total : linea.subtotal)
  const productos = datos.lineas.filter(l => l.productoId !== null).length

  function verVistaPrevia(origen: HTMLButtonElement) {
    setVistaPrevia({ id: datos.id, origen })
  }

  function pedir(a: AccionPresupuesto, origen: HTMLButtonElement) {
    botonOrigen.current = origen
    destinoFoco.current = origen
    anunciar(''); setError(undefined)
    setSolicitud({ accion: a, revision: datos.revision, id: datos.id, version: flujo.numeroVersion, clave: crypto.randomUUID() })
  }

  function cancelar() {
    const origen = botonOrigen.current
    destinoFoco.current = origen?.isConnected && !origen.disabled ? origen : encabezado.current
    setSolicitud(undefined)
    setError(undefined)
  }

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
      destinoFoco.current = encabezado.current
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

  return <section className="space-y-4" aria-busy={cargando}>
    <PageHeader
      eyebrow="Ventas · Presupuestos"
      icon={iconos.presupuestos}
      title={`Presupuesto P-${flujo.referencia}`}
      titleRef={encabezado}
      description={`Versión ${flujo.numeroVersion} · ${datos.tipo ? tipos[datos.tipo] : 'Sin tipo de documento'}`}
      actions={<>
        {!flujo.soloRevision && !vigente && <Button size="md" variant="secondary" disabled={cargando || ocupado}
          onClick={event => verVistaPrevia(event.currentTarget)}>
          <EyeIcon className="h-[18px] w-[18px]" />
          Vista previa
        </Button>}
        <Button size="md" variant="secondary" onClick={volver}>
          <ChevronLeftIcon className="h-[18px] w-[18px]" />
          Volver a Presupuestos
        </Button>
      </>} />
    {!cargando && !flujo.soloRevision && <VistaPreviaPresupuesto key={datos.id}
      id={datos.id} version={flujo.numeroVersion} origen={vistaPrevia?.id === datos.id ? vistaPrevia.origen : undefined}
      cerrar={() => setVistaPrevia(actual => actual === vistaPrevia ? undefined : actual)} />}

    <FichaResumen tono={tonoEstado[flujo.estado]} titulo={datos.cliente.nombre}
      etiquetaCifra={conIva ? 'Total con IVA' : 'Total'} cifra={formatMoney(datos.total)}
      insignias={<>
        <EstadoPresupuestoBadge estado={flujo.estado} />
        {plazo.urgente ? <BadgeVencido texto={datos.validoHasta ? `${plazo.texto} · ${fechaCorta(datos.validoHasta)}` : plazo.texto} />
          : <span className="text-xs tabular-nums text-slate">{plazo.texto}</span>}
      </>}
      etiquetaAcciones="Acciones del presupuesto"
      acciones={<>
        {principal === 'previa' && <Button size="md" variant="primary" className="col-span-2" disabled={cargando || ocupado}
          onClick={event => verVistaPrevia(event.currentTarget)}>
          <EyeIcon className="h-[18px] w-[18px]" />
          Vista previa y descarga
        </Button>}
        {editable && <Button size="md" variant={principal === 'editar' ? 'primary' : 'secondary'}
          className={principal === 'editar' ? 'col-span-2' : ''} disabled={cargando} onClick={editar}>
          <EditIcon className="h-[18px] w-[18px]" />
          Editar borrador
        </Button>}
        {orden.filter(a => opciones.includes(a)).map(a => <Button key={a}
          variant={a === principal ? 'primary' : a === 'rechazar' ? 'danger' : a === 'comentar' ? 'ghost' : 'secondary'}
          size="md" disabled={ocupado || cargando}
          className={a === principal ? 'order-first col-span-2' : a === 'rechazar' ? 'sm:ml-auto' : a === 'comentar' ? 'col-span-2 sm:col-span-1' : ''}
          onClick={e => pedir(a, e.currentTarget)}>{iconoAccion(a)}{acciones[a]}</Button>)}
      </>}>
      <p className="font-semibold">{paso}</p>
      {detallePaso && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{detallePaso}</p>}
      {!actual && <Button size="sm" variant="secondary" className="mt-2" onClick={() => abrirVersion(flujo.actualId)}>
        Ver versión actual{versionActual && ` · ${versionActual.numeroVersion}`}
      </Button>}
    </FichaResumen>
    {!flujo.soloRevision && <AnticipoPresupuestoPanel key={datos.id} id={datos.id} version={flujo.numeroVersion}
      cliente={datos.cliente.nombre} referencia={`P-${flujo.referencia}`} total={datos.total} abrir={abrir}
      revision={`${datos.revision ?? ''}:${flujo.aprobadaVigente?.id ?? ''}`} />}
    {!flujo.soloRevision && <AdquisicionPresupuesto key={datos.id} id={datos.id} />}
    {vigente && <FacturacionPresupuesto key={datos.id} id={datos.id} />}

    <Card className="p-5 sm:p-6">
      <h2 className="text-base font-semibold text-navy">{productos} {productos === 1 ? 'producto o servicio' : 'productos y servicios'}</h2>
      <div className="mt-3 hidden md:block">
        <Table aria-label="Líneas del presupuesto">
          <TableHeader className="text-xs uppercase tracking-wide text-muted-foreground">
            <TableRow>
              <TableHead scope="col" className="px-0">Descripción</TableHead>
              <TableHead scope="col" className="text-right">Cantidad</TableHead>
              <TableHead scope="col" className="text-right">Unitario sin IVA</TableHead>
              <TableHead scope="col" className="pr-0 text-right">Importe {conIva ? 'con' : 'sin'} IVA</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos.lineas.map((linea, i) => <TableRow key={i}>
              <TableCell className="px-0 py-3 align-top whitespace-normal [overflow-wrap:anywhere]">
                <p className="font-semibold text-navy">{linea.productoId === null ? 'Nota sin precio' : linea.nombre}</p>
                {linea.productoId !== null && <p className="text-xs text-slate">{linea.codigo}</p>}
                {linea.productoId !== null && <p className="text-xs text-slate">Unidad: {linea.unidadCodigo ? `(${linea.unidadCodigo}) ${linea.unidadNombre ?? ''}` : 'Sin verificar'}</p>}
                {linea.comentario && <p className="whitespace-pre-wrap text-ink">{linea.comentario}</p>}
              </TableCell>
              <TableCell className="py-3 text-right align-top tabular-nums">{linea.cantidad ?? '—'}</TableCell>
              <TableCell className="py-3 text-right align-top tabular-nums">{linea.productoId === null ? '—' : precio(linea.precioUnitario)}</TableCell>
              <TableCell className="py-3 pr-0 text-right align-top font-semibold tabular-nums">{importe(linea)}</TableCell>
            </TableRow>)}
          </TableBody>
        </Table>
      </div>
      <ul aria-label="Líneas del presupuesto" className="mt-3 divide-y divide-line border-t border-line md:hidden">
        {datos.lineas.map((linea, i) => <li key={i} className="space-y-1 py-3 text-sm [overflow-wrap:anywhere]">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 font-semibold text-navy">{linea.productoId === null ? 'Nota sin precio' : linea.nombre}</p>
            <p className="shrink-0 font-semibold tabular-nums">{importe(linea)}</p>
          </div>
          {linea.productoId !== null && <p className="text-xs tabular-nums text-slate">
            {linea.codigo} · {linea.cantidad} · {linea.unidadCodigo ? `(${linea.unidadCodigo}) ${linea.unidadNombre ?? ''}` : 'Unidad sin verificar'} × {precio(linea.precioUnitario)} sin IVA · importe {conIva ? 'con' : 'sin'} IVA
          </p>}
          {linea.comentario && <p className="whitespace-pre-wrap">{linea.comentario}</p>}
        </li>)}
      </ul>
      <div className="flex flex-col gap-5 border-t border-line pt-4 md:flex-row md:items-start md:justify-between">
        <div className="max-w-xl space-y-2">
          <h2 className="text-sm font-semibold text-navy">Condiciones y comentarios</h2>
          {datos.comentarios.length > 0 ? <div className="space-y-1 text-sm text-ink">
            {datos.comentarios.map((b, i) => <p key={i} className="whitespace-pre-wrap">
              {b.formato === 'vineta' ? '• ' : b.formato === 'numero'
                ? `${i - (datos.comentarios.slice(0, i).findLastIndex(x => x.formato !== 'numero'))}. ` : ''}
              {b.segmentos.map((s, j) => s.negrita
                ? <strong key={j}>{s.texto}</strong> : <span key={j}>{s.texto}</span>)}
            </p>)}
          </div> : <p className="text-sm text-slate">Este presupuesto no tiene comentarios generales.</p>}
        </div>
        {!conIva && <ResumenPresupuesto variante="inline" className="w-full md:w-72" conIva={false}
          subtotal={formatMoney(datos.subtotal)} iva={formatMoney(datos.iva)} total={formatMoney(datos.total)} />}
      </div>
    </Card>

    <DialogShell open={Boolean(solicitud)} title={tituloAccion} size="sm"
      subtitle={`${datos.cliente.nombre} · ${formatMoney(datos.total)}`}
      tono={solicitud && tonoAccion[solicitud.accion]}
      saving={ocupado} closeOnBackdrop={false} returnFocusTo={destinoFoco} onClose={cancelar}
      footer={solicitud && <>
        <Button size="md" variant="secondary" disabled={ocupado} onClick={cancelar}>Cancelar</Button>
        {error?.recargar && <Button size="md" variant="secondary" onClick={() => {
          destinoFoco.current = encabezado.current
          setSolicitud(undefined)
          abrirVersion(flujo.actualId)
        }}>Revisar estado actual</Button>}
        <Button size="md" variant={solicitud.accion === 'rechazar' ? 'dangerSolid' : 'primary'}
          onClick={() => void confirmar()} disabled={ocupado || Boolean(error?.recargar)}>
          {ocupado ? 'Guardando…' : confirmaciones[solicitud.accion]}
        </Button>
      </>}>
      {solicitud && <div className="space-y-4">
        {consecuencias[solicitud.accion] && <p className="rounded-lg bg-(--estado-suave) px-3 py-2 text-sm text-(--estado)">
          {consecuencias[solicitud.accion]}
        </p>}
        {campoMotivo && <Field label={campoMotivo} htmlFor="motivo-presupuesto" required
          error={error?.campo ? error.texto : undefined} errorId="motivo-presupuesto-error">
          <Textarea ref={campoFormulario} id="motivo-presupuesto" autoFocus rows={4} maxLength={1000} className={controlAreaClassName}
            disabled={ocupado} required aria-invalid={error?.campo}
            aria-describedby={error?.campo ? 'motivo-presupuesto-error' : undefined}
            value={texto} onChange={e => {
              const valor = e.target.value
              setTextos(t => ({ ...t, [solicitud.accion]: valor }))
              if (valor.trim() && error?.campo) setError(undefined)
            }} />
        </Field>}
        {error && !error.campo && <p role="alert"
          className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">{error.texto}</p>}
      </div>}
    </DialogShell>

    <Historial key={flujo.referencia} zonaHoraria="America/El_Salvador" titulo="Historial de actividad"
      contexto={<div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Versiones del presupuesto">
          {flujo.versiones.map(v => <Button key={v.id} size="sm"
            variant={v.id === datos.id ? 'primary' : 'secondary'}
            disabled={ocupado || cargando}
            aria-current={v.id === datos.id ? 'true' : undefined}
            onClick={() => { if (v.id !== datos.id) abrirVersion(v.id) }}>Versión {v.numeroVersion} · {
              v.estado === 'aprobado' && v.id !== flujo.aprobadaVigente?.id
                ? 'Aprobada anteriormente' : estadosPresupuesto[v.estado]
            }{v.id === datos.id ? ' (viendo)' : ''}</Button>)}
        </div>
        {flujo.aprobadaVigente && flujo.aprobadaVigente.id !== datos.id && <p className="text-sm text-slate">
          La versión vigente para el cliente es la {flujo.aprobadaVigente.numeroVersion}.
        </p>}
      </div>}
      actualizar={actualizarHistorial} actualizando={actualizandoHistorial} errorActualizacion={errorHistorial}
      entradas={flujo.historial.map(e => ({
        id: e.id, titulo: `Versión ${e.numeroVersion} · ${eventos[e.accion]}`, autor: e.actor ?? 'Usuario',
        fecha: e.fecha, detalle: e.texto, clase: claseEvento[e.accion],
      }))} />
  </section>
}
