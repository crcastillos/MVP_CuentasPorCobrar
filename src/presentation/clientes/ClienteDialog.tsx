import { useCallback, useId, useState, type FormEvent } from 'react'
import { detalleCatalogoMaestro, type RegistroCatalogo } from '../../infrastructure/http/catalogosMaestros'
import { ApiError } from '../../infrastructure/http/client'
import {
  distritosDeMunicipio, carteraCliente, guardarCliente, revisarClienteVenta, type Cliente, type ClienteVenta, type DatosCliente,
} from '../../infrastructure/http/clientes'
import { Button } from '../ui/Button'
import { ErrorState, LoadingState } from '../ui/States'
import { Field } from '../ui/Field'
import { FormDialog } from '../ui/FormDialog'
import { ResumenSaldos } from '../ui/ResumenSaldos'
import { Combobox } from '../ui/Combobox'
import { controlFinanciero, mensajeError, useLecturaFinanciera } from '../receivables/finanzasUi'
import { Input } from '@/presentation/shadcn/ui/input'

const vacio: DatosCliente = {
  nombre: null, nombreComercial: null, tipoDocumento: null, numeroDocumento: null, nrc: null, actividad: null,
  pais: null, tipoPersona: null, domicilioFiscal: null, departamento: null, municipio: null, distrito: null,
  complemento: null, telefono: null, correo: null,
}
const codigos = ['CAT022', 'CAT019', 'CAT020', 'CAT029', 'CAT032', 'CAT012', 'CAT013', 'CAT008'] as const
const textoBusqueda = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')
async function leerCatalogos(signal: AbortSignal) {
  const datos = await Promise.all(codigos.map((codigo) => detalleCatalogoMaestro(codigo, signal)))
  return Object.fromEntries(codigos.map((codigo, indice) => [codigo, datos[indice].registros]))
}

function CarteraDeCliente({ id }: { id: number }) {
  const leer = useCallback((signal: AbortSignal) => carteraCliente(id, signal), [id])
  const consulta = useLecturaFinanciera(leer)
  return <section aria-labelledby="cartera-cliente" className="mb-4 space-y-2 rounded-lg border border-line bg-surface-soft p-3">
    <h3 id="cartera-cliente" className="font-semibold text-navy">Saldo del cliente</h3>
    {consulta.error
      ? <ErrorState message="No pudimos consultar el saldo de este cliente." onRetry={consulta.recargar} />
      : consulta.data
        ? <ResumenSaldos totales={consulta.data.totales} vacio="Este cliente no tiene documentos con saldo pendiente." />
        : <LoadingState label="Consultando saldo…" size="sm" />}
  </section>
}

export function ClienteDialog({ cliente, venta, documentoId, cerrar, guardado }: {
  cliente?: Cliente
  venta?: ClienteVenta
  documentoId?: number
  cerrar: () => void
  guardado: (cliente: Cliente) => void
}) {
  const [datos, setDatos] = useState(venta?.datos ?? cliente?.datos ?? vacio)
  const [coincidencias, setCoincidencias] = useState(venta?.coincidencias ?? [])
  const [error, setError] = useState('')
  const [campoError, setCampoError] = useState<string>()
  const [ocupado, setOcupado] = useState(false)
  const prefijo = useId()
  const consulta = useLecturaFinanciera(leerCatalogos)
  const { departamento, municipio } = datos
  const leerDistritos = useCallback(async (signal: AbortSignal) => ({
    departamento, municipio, codigos: departamento && municipio ? await distritosDeMunicipio(departamento, municipio, signal) : [],
  }), [departamento, municipio])
  const consultaDistritos = useLecturaFinanciera(leerDistritos)
  const mapa = consultaDistritos.data?.departamento === departamento && consultaDistritos.data?.municipio === municipio
    ? consultaDistritos.data?.codigos : undefined
  const extranjero = datos.pais !== null && datos.pais !== 'SV'

  function cambiar(campo: keyof DatosCliente, valor: string) {
    if (campoError === campo) {
      setCampoError(undefined)
      setError('')
    }
    setDatos((actual) => {
      const siguiente = { ...actual, [campo]: valor || null }
      if (campo === 'pais' || campo === 'departamento' || campo === 'municipio') {
        siguiente.distrito = null
        if (campo !== 'municipio') siguiente.municipio = null
        if (campo === 'pais') siguiente.departamento = null
      }
      return siguiente
    })
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (ocupado) return
    if (!datos.tipoDocumento) {
      setError('Selecciona el tipo de documento.')
      setCampoError('tipoDocumento')
      return
    }
    setOcupado(true)
    setError('')
    setCampoError(undefined)
    try {
      if (documentoId) {
        const revision = await revisarClienteVenta(documentoId, datos)
        setCoincidencias(revision.coincidencias)
        if (revision.coincidencias.length) {
          setError('Revisa las coincidencias o corrige los identificadores antes de crear otra ficha.')
          return
        }
      }
      guardado(await guardarCliente(cliente?.id, datos, documentoId))
    } catch (causa) {
      setError(mensajeError(causa))
      if (causa instanceof ApiError && causa.campo && Object.hasOwn(vacio, causa.campo)) setCampoError(causa.campo)
    } finally {
      setOcupado(false)
    }
  }

  function texto(campo: keyof DatosCliente, label: string, maxLength: number, required = false, type = 'text') {
    const id = prefijo + campo
    const invalido = campoError === campo
    return <Field label={label} htmlFor={id} required={required} error={invalido ? error : null} errorId={id + '-error'}>
      <Input id={id} type={type} value={datos[campo] ?? ''} className={controlFinanciero}
        aria-invalid={invalido || undefined} aria-describedby={invalido ? id + '-error' : undefined}
        required={required} maxLength={maxLength} onChange={(e) => cambiar(campo, e.target.value)} />
    </Field>
  }

  function selector(campo: keyof DatosCliente, label: string, catalogo: typeof codigos[number], opciones?: {
    admitir?: (r: RegistroCatalogo) => boolean
    required?: boolean
    disabled?: boolean
  }) {
    const codigo = datos[campo]
    const filas = (consulta.data?.[catalogo] ?? []).filter((r) => !opciones?.admitir || opciones.admitir(r))
    const actual = filas.find((r) => r.codigo === codigo)
    const opcion = (r: RegistroCatalogo) => ({ id: r.codigo, text: `${r.codigo} · ${r.nombre}${r.activo ? '' : ' (inactivo)'}` })
    const id = prefijo + campo
    const invalido = campoError === campo
    return <Field label={label} htmlFor={id} required={opciones?.required} error={invalido ? error : null} errorId={id + '-error'}>
      <Combobox id={id} etiqueta={label} placeholder="Selecciona una opción" disabled={opciones?.disabled || ocupado}
        requerido={opciones?.required} errorId={invalido ? id + '-error' : undefined}
        valor={actual ? opcion(actual) : codigo ? { id: codigo, text: `${codigo} · Revisar valor` } : null}
        alCambiar={(seleccion) => cambiar(campo, seleccion?.id ?? '')}
        buscar={async (texto, pagina) => {
          const term = textoBusqueda(texto.trim())
          const coincidencias = filas.filter((r) => r.activo && textoBusqueda(`${r.codigo} ${r.nombre}`).includes(term))
          const inicio = (pagina - 1) * 30
          return { results: coincidencias.slice(inicio, inicio + 30).map(opcion), pagination: { more: inicio + 30 < coincidencias.length } }
        }} />
    </Field>
  }

  return <FormDialog open title={cliente ? 'Editar cliente' : venta ? 'Guardar como cliente' : 'Crear cliente'} size="lg"
    onClose={cerrar} saving={ocupado}>
    {cliente ? <CarteraDeCliente id={cliente.id} /> : null}
    {!consulta.data ? (consulta.error
      ? <ErrorState message={consulta.error} />
      : <LoadingState label="Cargando catálogos…" />) : (
      <form onSubmit={(e) => void guardar(e)} className="space-y-4">
        {coincidencias.length ? <div className="rounded-lg bg-warn-soft p-3 text-sm" role="status">
          <p className="font-semibold">Revisa las fichas que coinciden antes de guardar</p>
          <ul className="mt-1 list-inside list-disc">
            {coincidencias.map((c) => <li key={c.id}>{c.nombre} · {[c.identificacion && 'Identificación', c.nrc && 'NRC'].filter(Boolean).join(' y ')}{c.activo ? '' : ' · Inactivo'}</li>)}
          </ul>
        </div> : null}
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 font-semibold text-navy">Identificación</legend>
          {texto('nombre', 'Nombre o razón social', 250, true)}
          {texto('nombreComercial', 'Nombre comercial', 150)}
          {selector('tipoDocumento', 'Tipo de documento', 'CAT022', { required: true,
            admitir: (r) => venta?.tipoDte === '03' ? r.codigo === '36' : venta?.tipoDte === '01' ? ['13', '36'].includes(r.codigo) : true })}
          {texto('numeroDocumento', datos.tipoDocumento === '36' ? 'NIT' : 'Número de documento', 20, true)}
          {texto('nrc', 'NRC', 8, venta?.tipoDte === '03')}
        </fieldset>
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 font-semibold text-navy">Información fiscal</legend>
          {selector('actividad', 'Actividad económica', 'CAT019')}
          {selector('tipoPersona', 'Tipo de persona', 'CAT029')}
          {selector('domicilioFiscal', 'Domicilio fiscal', 'CAT032')}
        </fieldset>
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 font-semibold text-navy">Dirección</legend>
          {selector('pais', 'País', 'CAT020')}
          {!extranjero ? <>
            {selector('departamento', 'Departamento', 'CAT012')}
            {selector('municipio', 'Municipio', 'CAT013', { disabled: !departamento, admitir: (r) => r.departamento === departamento })}
            {selector('distrito', 'Distrito', 'CAT008', { disabled: !municipio || !mapa,
              admitir: (r) => r.departamento === departamento && Boolean(mapa?.includes(r.codigo)) })}
          </> : null}
          {consultaDistritos.error && !mapa ? <p role="alert" className="text-sm text-danger">{consultaDistritos.error}</p> : null}
          {texto('complemento', 'Complemento', 200)}
        </fieldset>
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 font-semibold text-navy">Contacto</legend>
          {texto('telefono', 'Teléfono', 30, false, 'tel')}
          {texto('correo', 'Correo electrónico', 100, false, 'email')}
        </fieldset>
        {error && !campoError ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={cerrar} disabled={ocupado}>Cancelar</Button>
          <Button type="submit" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar cliente'}</Button>
        </div>
      </form>
    )}
    {consulta.error && !consulta.data ? <Button size="sm" onClick={consulta.recargar}>Reintentar</Button> : null}
  </FormDialog>
}
