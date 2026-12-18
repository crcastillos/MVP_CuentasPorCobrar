import { useId, useState, type FormEvent } from 'react'
import { consultarCatalogosFiscales, crearEmpresa, listarEmpresas, previsualizarEmpresa, reenviarInvitacion,
  type AdministradorElegible, type EstadoInvitacion } from '../../infrastructure/http/empresas'
import { ApiError } from '../../infrastructure/http/client'
import { controlFinanciero, mensajeError, useLecturaFinanciera } from '../receivables/finanzasUi'
import { sinPuntoFinal } from '../ui/formatos'
import { Button } from '../ui/Button'
import { CircleAlert, CircleCheck, CircleX, Clock } from 'lucide-react'
import { InsigniaEstado } from '../ui/InsigniaEstado'
import { ListadoLocal } from '../ui/ListadoRegistros'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { PageHeader } from '../ui/Layout'
import { PlusIcon, SendIcon } from '../ui/Icons'
import { Combobox } from '../ui/Combobox'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { SelectInput } from '../ui/SelectInput'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { Input } from '@/presentation/shadcn/ui/input'
import { CheckboxInput } from '../ui/CheckboxInput'

const catalogosObligatorios = {
  tipoPersona: 'Tipo de persona',
  actividad: 'Actividad económica',
  departamento: 'Departamento',
  municipio: 'Municipio',
  distrito: 'Distrito',
}
type CampoCatalogo = keyof typeof catalogosObligatorios
const camposCatalogo = Object.keys(catalogosObligatorios) as CampoCatalogo[]

const normalizarBusqueda = (texto: string) =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es').trim()

const correoInvalido = 'Ingresa una sola dirección de correo válida, por ejemplo nombre@empresa.com.'
const administradorNoDisponible = 'Verifica que el correo corresponda a una cuenta confirmada, habilitada para empresas y sin empresa asignada.'
const estadosInvitacion: Record<EstadoInvitacion['estado'], string> = {
  aceptada: 'Invitación aceptada', vencida: 'Invitación vencida', falloEnvio: 'Falló el envío',
  pendiente: 'Invitación pendiente', envioSinConfirmar: 'Envío sin confirmar',
}
const insigniaInvitacion = {
  aceptada: { tono: 'correcto', icono: CircleCheck },
  vencida: { tono: 'atencion', icono: CircleAlert },
  falloEnvio: { tono: 'error', icono: CircleX },
  pendiente: { tono: 'proceso', icono: Clock },
  envioSinConfirmar: { tono: 'atencion', icono: CircleAlert },
} as const

export function EmpresasPanel() {
  const consulta = useLecturaFinanciera(listarEmpresas)
  const [alta, setAlta] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [reenviando, setReenviando] = useState<number>()

  async function reenviar(id: number) {
    setReenviando(id)
    setMensaje('')
    setError('')
    try {
      const resultado = await reenviarInvitacion(id)
      setMensaje(estadosInvitacion[resultado.estado])
    } catch (causa) {
      setError(mensajeError(causa))
    } finally {
      consulta.recargar()
      setReenviando(undefined)
    }
  }

  return (
    <>
      <PageHeader eyebrow="Administración INNOVASAL" title="Empresas" description="Empresas dadas de alta y sus administradores."
        actions={<Button icon={PlusIcon} onClick={() => setAlta(true)}>Registrar empresa</Button>} />
      {mensaje && <p className="mb-3 text-sm text-navy" role="status">{mensaje}</p>}
      {error && <ErrorState message={error} />}
      {consulta.error
        ? <ErrorState message={consulta.error} onRetry={consulta.recargar} />
        : consulta.data === undefined ? <LoadingState label="Cargando empresas…" />
        : <ListadoLocal etiqueta="Empresas registradas" placeholder="NIT, nombre o correo"
          encabezados={['NIT', 'Nombre legal', 'Alta y administración actual', 'Invitación']}
          filtro={{ etiqueta: 'Invitación', opciones: Object.entries(estadosInvitacion).map(([valor, texto]) => ({ valor, texto })) }}
          vacio={<EmptyState title="Aún no hay empresas registradas." />}
          filas={consulta.data.map(empresa => ({
            id: empresa.id, codigo: empresa.nit ?? '—', titulo: empresa.razonSocial,
            texto: [empresa.nit, empresa.razonSocial, ...(empresa.administradoresActuales ?? []), empresa.invitacion?.email].join(' '),
            filtro: empresa.invitacion?.estado,
            estado: empresa.invitacion && <InsigniaEstado {...insigniaInvitacion[empresa.invitacion.estado]}>
              {estadosInvitacion[empresa.invitacion.estado]}</InsigniaEstado>,
            datos: <>
              <time dateTime={empresa.creadaEnUtc}>{new Date(empresa.creadaEnUtc).toLocaleDateString('es-SV', {
                timeZone: 'America/El_Salvador',
              })}</time>
              {empresa.administradoresActuales?.length
                ? empresa.administradoresActuales.map(correo => <p key={correo}>{correo}</p>)
                : <p>Sin administrador asignado</p>}
              {empresa.invitacion && <p className="text-xs text-slate">Destinatario de la invitación: {empresa.invitacion.email}</p>}
            </>,
            acciones: empresa.invitacion && empresa.invitacion.estado !== 'aceptada' ? (
              <Button size="sm" variant="secondary" icon={SendIcon} disabled={reenviando !== undefined} onClick={() => void reenviar(empresa.id)}>
                {reenviando === empresa.id ? 'Reenviando…' : 'Reenviar invitación'}
              </Button>
            ) : undefined,
          }))} />}
      {alta && <AltaEmpresa cerrar={() => setAlta(false)} guardada={(razonSocial, invitacion) => {
        setAlta(false)
        setMensaje(invitacion ? `Se registró ${sinPuntoFinal(razonSocial)}. ${estadosInvitacion[invitacion.estado]}.`
          : `Se registró ${razonSocial} y se asignó su primera cuenta administradora.`)
        consulta.recargar()
      }} />}
    </>
  )
}

function AltaEmpresa({ cerrar, guardada }: {
  cerrar: () => void; guardada: (razonSocial: string, invitacion: EstadoInvitacion | null) => void
}) {
  const id = useId()
  const [fiscal, setFiscal] = useState({
    tipoPersona: '', razonSocial: '', nit: '', dui: '', nrc: '', identificadorFiscal: '',
    actividad: '', departamento: '', municipio: '', distrito: '', complemento: '',
    telefono: '', correoFiscal: '', nombreComercial: '', codEstable: '', codPuntoVenta: '',
  })
  const catalogos = useLecturaFinanciera(consultarCatalogosFiscales)
  const datos = catalogos.data
  const tiposDisponibles = datos?.tipos.length === 2
  const natural = fiscal.tipoPersona === '1'
  const juridica = fiscal.tipoPersona === '2'
  const municipios = datos?.municipios.filter(x => x.departamento === fiscal.departamento) ?? []
  const municipio = municipios.find(x => x.codigo === fiscal.municipio)
  const distritos = datos?.distritos.filter(x => x.departamento === fiscal.departamento &&
    municipio?.distritos.includes(x.codigo)) ?? []
  const [correo, setCorreo] = useState('')
  const [administrador, setAdministrador] = useState<AdministradorElegible | null>(null)
  const [confirmado, setConfirmado] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [errorCorreo, setErrorCorreo] = useState('')
  const [errorAdministrador, setErrorAdministrador] = useState('')
  const ocupado = buscando || guardando

  function cambiar(campo: keyof typeof fiscal, valor: string) {
    setAdministrador(null)
    setConfirmado(false)
    setFiscal(anterior => {
      const siguiente = { ...anterior, [campo]: valor }
      if (campo === 'departamento') siguiente.municipio = ''
      if (campo === 'departamento' || campo === 'municipio') siguiente.distrito = ''
      if (campo === 'tipoPersona' && valor !== '1') siguiente.dui = ''
      if (campo === 'tipoPersona' || campo === 'nit' || campo === 'dui') siguiente.identificadorFiscal = ''
      return siguiente
    })
  }

  function texto(campo: keyof typeof fiscal, label: string, maxLength: number, required = false, type = 'text') {
    return <Field label={label} htmlFor={id + campo} required={required}>
      <Input id={id + campo} className={controlFinanciero} type={type} maxLength={maxLength}
        required={required} disabled={ocupado} value={fiscal[campo]} onChange={e => cambiar(campo, e.target.value)} />
    </Field>
  }

  function selector(campo: CampoCatalogo,
    opciones: { codigo: string; nombre: string }[], disabled = false) {
    const label = catalogosObligatorios[campo]
    const resultados = opciones.map(x => ({ id: x.codigo, text: `(${x.codigo}) ${x.nombre}` }))
    return <Field label={label} htmlFor={id + campo} required>
      <Combobox id={id + campo} etiqueta={label} placeholder="Selecciona una opción" requerido
        disabled={ocupado || disabled} valor={resultados.find(x => x.id === fiscal[campo]) ?? null}
        alCambiar={opcion => cambiar(campo, opcion?.id ?? '')}
        buscar={async texto => {
          const termino = normalizarBusqueda(texto)
          return { results: resultados.filter(x => normalizarBusqueda(x.text).includes(termino)) }
        }} />
    </Field>
  }

  async function buscar() {
    setBuscando(true)
    setErrorAdministrador('')
    try {
      setAdministrador(await previsualizarEmpresa({ ...fiscal, administradorEmail: correo }))
    } catch (causa) {
      if (causa instanceof ApiError && causa.campo === 'correoFiscal') setErrorCorreo(mensajeError(causa))
      else if (causa instanceof ApiError && causa.codigo === 'EMPRESA_CUENTA_NO_ELEGIBLE') setErrorAdministrador(administradorNoDisponible)
      else if (causa instanceof ApiError && (causa.campo === 'administradorEmail' ||
        causa.codigo === 'EMPRESA_INVITACION_EXISTENTE')) setErrorAdministrador(mensajeError(causa))
      else setError(mensajeError(causa))
    } finally {
      setBuscando(false)
    }
  }

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (ocupado || !tiposDisponibles || catalogos.error) return
    const campo = camposCatalogo.find(campo => !fiscal[campo])
    if (campo) {
      const label = catalogosObligatorios[campo]
      setError(`Selecciona una opción en ${label.toLocaleLowerCase('es')}.`)
      document.getElementById(id + campo)?.nextElementSibling?.querySelector<HTMLElement>('[role="combobox"]')?.focus()
      return
    }
    if (!administrador) {
      setError('')
      await buscar()
      return
    }
    if (!confirmado) return
    setGuardando(true)
    setError('')
    setErrorCorreo('')
    try {
      const empresa = await crearEmpresa({ ...fiscal, administradorEmail: administrador.email }, administrador.id)
      guardada(empresa.razonSocial, empresa.invitacion)
    } catch (causa) {
      if (causa instanceof ApiError && causa.campo === 'correoFiscal') {
        setErrorCorreo(mensajeError(causa))
        return
      }
      if (causa instanceof ApiError && causa.codigo === 'EMPRESA_CUENTA_NO_ELEGIBLE') {
        setAdministrador(null)
        setConfirmado(false)
        setErrorAdministrador(administradorNoDisponible)
        return
      }
      setError(mensajeError(causa))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <FormDialog open title="Nueva empresa" onClose={cerrar} saving={ocupado} size="lg" permitirDesplegables
      footer={<>
        <Button variant="secondary" onClick={cerrar} disabled={ocupado}>Cancelar</Button>
        <Button type="submit" form={id} disabled={!!administrador && !confirmado || ocupado || !tiposDisponibles || !!catalogos.error}>
          {buscando ? 'Verificando cuenta…' : guardando ? 'Registrando…' : 'Registrar empresa'}
        </Button>
      </>}>
      <form id={id} onSubmit={(evento) => void guardar(evento)} className="grid grid-cols-1 gap-4">
        {catalogos.error ? <ErrorState message={catalogos.error} onRetry={catalogos.recargar} />
          : !datos ? <LoadingState label="Cargando catálogos fiscales…" />
          : !tiposDisponibles ? <ErrorState message="El catálogo de tipos de persona está incompleto." onRetry={catalogos.recargar} />
          : <>
            <fieldset className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-semibold text-navy">Datos fiscales</legend>
              {selector('tipoPersona', datos.tipos)}
              {texto('razonSocial', natural ? 'Nombre completo' : 'Razón social', 250, true)}
              {texto('nit', 'NIT', 32, juridica || (natural && !fiscal.dui))}
              {natural && texto('dui', 'DUI', 32, !fiscal.nit)}
              {texto('nrc', 'NRC', 32, juridica)}
              <Field label="Identificador fiscal registrado" htmlFor={id + 'identificadorFiscal'}>
                <SelectInput id={id + 'identificadorFiscal'} className={controlFinanciero} disabled={ocupado}
                  value={fiscal.identificadorFiscal} onChange={e => cambiar('identificadorFiscal', e.target.value)}>
                  <option value="">Sin confirmar</option>
                  {fiscal.nit.trim() && <option value="NIT">NIT ingresado</option>}
                  {natural && fiscal.dui.trim() && <option value="DUI">DUI ingresado</option>}
                </SelectInput>
              </Field>
              {selector('actividad', datos.actividades)}
              {texto('nombreComercial', 'Nombre comercial', 500)}
            </fieldset>
            <fieldset className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-semibold text-navy">Dirección y contacto fiscal</legend>
              {selector('departamento', datos.departamentos)}
              {selector('municipio', municipios, !fiscal.departamento)}
              {selector('distrito', distritos, !fiscal.municipio)}
              <div className="sm:col-span-2">
                <Field label="Domicilio fiscal" htmlFor={id + 'complemento'} required>
                  <Textarea id={id + 'complemento'} className={controlFinanciero + ' w-full resize-y'} rows={3}
                    maxLength={500} required disabled={ocupado} value={fiscal.complemento}
                    onChange={e => cambiar('complemento', e.target.value)} />
                </Field>
              </div>
              {texto('telefono', 'Teléfono', 50, true, 'tel')}
              <Field label="Correo fiscal" htmlFor={id + 'correoFiscal'} required error={errorCorreo} errorId={id + '-errorCorreo'}>
                <Input id={id + 'correoFiscal'} className={controlFinanciero} type="email" maxLength={250} required
                  disabled={ocupado} value={fiscal.correoFiscal} aria-invalid={errorCorreo ? true : undefined}
                  aria-describedby={errorCorreo ? id + '-errorCorreo' : undefined}
                  onChange={e => {
                    cambiar('correoFiscal', e.target.value)
                    setErrorCorreo('')
                  }}
                  onInvalid={e => {
                    e.preventDefault()
                    setErrorCorreo(e.currentTarget.validity.valueMissing ? 'Ingresa el correo.' : correoInvalido)
                    e.currentTarget.focus()
                  }} />
              </Field>
              {texto('codEstable', 'Código de establecimiento', 50)}
              {texto('codPuntoVenta', 'Código de punto de venta', 50)}
            </fieldset>
          </>}
        <h3 className="border-t border-line pt-4 text-sm font-semibold text-navy">Administrador de la empresa</h3>
        <Field label="Correo del administrador" htmlFor={id + '-correo'} required
          error={errorAdministrador} errorId={id + '-errorAdministrador'}>
          <Input id={id + '-correo'} type="email" className={controlFinanciero}
            maxLength={256} required disabled={ocupado} value={correo}
            aria-invalid={errorAdministrador ? true : undefined}
            aria-describedby={errorAdministrador ? id + '-errorAdministrador' : undefined}
            onChange={evento => {
              setCorreo(evento.target.value)
              setAdministrador(null)
              setConfirmado(false)
              setErrorAdministrador('')
            }} />
        </Field>
        {administrador && <label className="flex items-start gap-2 rounded-lg border border-line bg-surface-alt p-3 text-sm text-ink">
          <CheckboxInput className="mt-1" autoFocus required checked={confirmado} disabled={ocupado}
            onChange={(evento) => setConfirmado(evento.target.checked)} />
          <span className="min-w-0 break-words">
            {administrador.id === null
              ? <>Se enviará una invitación a <strong>{administrador.email}</strong>.</>
              : <>Confirmo que <strong>{administrador.nombreCompleto
                ? `${administrador.nombreCompleto} (${administrador.email})` : administrador.email}</strong> administrará esta empresa.</>}
          </span>
        </label>}
        {error && <ErrorState message={error} />}
      </form>
    </FormDialog>
  )
}
