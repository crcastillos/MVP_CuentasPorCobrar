import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { ApiError } from '../../infrastructure/http/client'
import {
  confirmarCompraManual, previsualizarCompraManual, proveedoresCompra,
  type CapturaCompraManual, type DestinoCompra, type RevisionCompraManual,
} from '../../infrastructure/http/compras'
import type { Proveedor } from '../../infrastructure/http/proveedores'
import { FlujoProveedor } from '../proveedores/ProveedoresPanel'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { BarraAcciones } from '../ui/BarraAcciones'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { controlClassName } from '../ui/controls'
import { Field } from '../ui/Field'
import { PlusIcon } from '../ui/Icons'
import { InfoNote, PageHeader } from '../ui/Layout'
import { Money } from '../ui/Money'
import { ErrorState } from '../ui/States'
import { CoincidenciaCompra, DatosCompra, DestinoLinea, OrigenCompra, SelectorDestino } from './compraUi'
import { fechaCompra } from './formatCompra'
import { SelectInput } from '../ui/SelectInput'
import { Input } from '@/presentation/shadcn/ui/input'
import { Plegable } from '../ui/Plegable'
import { Combobox, type OpcionCombobox } from '../ui/Combobox'
import { condicionesOperacion } from '../../infrastructure/catalogs'

const campos = {
  tipo: '', numeroDocumento: '', fechaEmision: '', moneda: 'USD', total: '', impuestos: '', descuentos: '', cargos: '',
  codigoGeneracion: '', seriePeriodo: '', evidenciaDistincion: '',
}
type Campo = keyof typeof campos
const nuevaLinea = () => ({ id: crypto.randomUUID(), descripcion: '', cantidad: '', unidad: '', importe: '', destino: '' as DestinoCompra | '' })
const control = controlClassName + ' w-full min-w-0'
const normalizarDecimal = (valor: string) => valor.trim().replace(',', '.')
const importeValido = (valor: string) => /^\d+(?:[.,]\d{1,2})?$/.test(valor)
const cantidadValida = (valor: string) => /^\d+(?:[.,]\d{1,4})?$/.test(valor) && /[1-9]/.test(valor)
const rutaCampo = (campo: string) => campo.replace(/^\$\.?|^captura\./gi, '').replace(/\[(\d+)\]/g, '-$1').replace(/\./g, '-').toLowerCase()
const centavos = (valor: string) => {
  const [entero, decimales = ''] = normalizarDecimal(valor || '0').split('.')
  return BigInt(entero) * 100n + BigInt(decimales.padEnd(2, '0'))
}

export function CompraManual({ volver, verCompra }: { volver: () => void; verCompra: (id: number) => void }) {
  const [proveedor, setProveedor] = useState<Proveedor>()
  const [condicion, setCondicion] = useState<OpcionCombobox | null>(null)
  const [altaProveedor, setAltaProveedor] = useState(false)
  const [datos, setDatos] = useState(campos)
  const [lineas, setLineas] = useState(() => [nuevaLinea()])
  const [revision, setRevision] = useState<RevisionCompraManual>()
  const [ocupado, setOcupado] = useState(false)
  const [incierto, setIncierto] = useState(false)
  const [error, setError] = useState('')
  const [erroresCampo, setErroresCampo] = useState<Record<string, string>>({})
  const [coincidencia, setCoincidencia] = useState<ApiError>()
  const [bloqueado, setBloqueado] = useState(false)
  const [resultado, setResultado] = useState<{ id: number; repetida: boolean }>()
  const titulo = useRef<HTMLHeadingElement>(null)
  const editar = useRef(false)

  useEffect(() => {
    if (editar.current && !revision) {
      editar.current = false
      document.getElementById('manual-revisar')?.focus()
    } else titulo.current?.focus()
  }, [revision, resultado])

  function enfocar(campo: string) {
    requestAnimationFrame(() => document.getElementById('manual-' + campo)?.focus())
  }
  function limpiar(campo: string) {
    setErroresCampo(actual => ({ ...actual, [campo]: '' }))
  }
  function propsCampo(campo: string) {
    return {
      id: 'manual-' + campo,
      'aria-invalid': Boolean(erroresCampo[campo]),
      'aria-describedby': erroresCampo[campo] ? 'manual-' + campo + '-error' : undefined,
    }
  }
  function campo(campo: string, label: string, children: ReactNode) {
    return <Field label={label} htmlFor={'manual-' + campo} error={erroresCampo[campo]} errorId={'manual-' + campo + '-error'}>
      {children}
    </Field>
  }
  function dato(k: Campo, label: string, opciones: { type?: string; maxLength?: number; inputMode?: 'decimal'; required?: boolean } = {}) {
    const name = k.toLowerCase()
    return campo(name, label, <Input {...propsCampo(name)} {...opciones} className={control} value={datos[k]}
      onChange={e => {
        const valor = e.target.value
        if (opciones.inputMode === 'decimal' && !/^\d*(?:[.,]\d{0,2})?$/.test(valor)) {
          setErroresCampo(actual => ({ ...actual, [name]: 'Usa solo números y hasta dos decimales.' })); return
        }
        setDatos(actual => ({ ...actual, [k]: valor })); limpiar(name)
      }} />)
  }

  function mostrarError(causa: unknown, confirmando: boolean) {
    if (causa instanceof ApiError && causa.codigo === 'COMPRA_REGISTRADA' && causa.recursoId) {
      setResultado({ id: causa.recursoId, repetida: true })
      return
    }
    if (causa instanceof ApiError && causa.status < 500) {
      if (causa.codigo === 'COMPRA_REVISION_VENCIDA' || causa.codigo === 'COMPRA_REVISION_AJENA') {
        setRevision(undefined)
        setError('La revisión ya no está disponible. Revisa la compra de nuevo. Tu captura sigue aquí.')
        return
      }
      const camposApi = Object.fromEntries(Object.entries(causa.errors ?? {}).map(([k, mensajes]) => [rutaCampo(k), mensajes[0]]))
      if (causa.campo) camposApi[rutaCampo(causa.campo)] = causa.message
      const primerCampo = Object.keys(camposApi).find(k => Boolean(document.getElementById('manual-' + k)))
      if (primerCampo) {
        setErroresCampo(camposApi)
        enfocar(primerCampo)
      }
      if (causa.recursoId) setCoincidencia(causa)
      setBloqueado(confirmando)
      setError(causa.status === 403 ? 'Tu cuenta no puede registrar compras en esta empresa.'
        : primerCampo ? 'Revisa los campos indicados. Tu captura sigue aquí.' : causa.message)
      return
    }
    setIncierto(confirmando)
    setError(confirmando ? 'No pudimos confirmar si se guardó la compra. Vuelve a intentarlo con esta revisión.'
      : 'No pudimos preparar la revisión. Tu captura sigue aquí. Vuelve a intentarlo.')
  }

  async function revisar(e: FormEvent) {
    e.preventDefault()
    if (ocupado) return
    setError('')
    setCoincidencia(undefined)
    const errores: Record<string, string> = {}
    for (const [campo, texto] of Object.entries(erroresCampo)) {
      if (texto && (['total', 'impuestos', 'descuentos', 'cargos'].includes(campo) || /^lineas-\d+-(importe|cantidad)$/.test(campo))) errores[campo] = texto
    }
    if (!proveedor) errores.proveedorid = 'Selecciona el proveedor que aparece en la factura.'
    if (!datos.tipo.trim()) errores.tipo = 'Ingresa el tipo de documento.'
    if (!datos.numeroDocumento.trim()) errores.numerodocumento = 'Ingresa el número completo.'
    if (!datos.fechaEmision) errores.fechaemision = 'Ingresa la fecha de emisión.'
    if (!/^[a-z]{3}$/i.test(datos.moneda.trim())) errores.moneda = 'Ingresa el código de tres letras de la moneda.'
    for (const k of ['total', 'impuestos', 'descuentos', 'cargos'] as const) {
      if ((k === 'total' || datos[k]) && !importeValido(datos[k])) errores[k] = 'Ingresa un importe con hasta dos decimales.'
    }
    lineas.forEach((linea, i) => {
      if (!linea.descripcion.trim()) errores['lineas-' + i + '-descripcion'] = 'Ingresa la descripción de la línea.'
      if (!cantidadValida(linea.cantidad)) errores['lineas-' + i + '-cantidad'] = 'Ingresa una cantidad mayor que cero, con hasta cuatro decimales.'
      if (!linea.unidad.trim()) errores['lineas-' + i + '-unidad'] = 'Ingresa la unidad que figura en la factura.'
      if (!importeValido(linea.importe)) errores['lineas-' + i + '-importe'] = 'Ingresa un importe con hasta dos decimales.'
      if (!linea.destino) errores['lineas-' + i + '-destino'] = 'Elige el destino de esta línea.'
    })
    if (!Object.keys(errores).length) {
      const suma = lineas.reduce((total, l) => total + centavos(l.importe), 0n)
      if (suma + centavos(datos.impuestos) + centavos(datos.cargos) - centavos(datos.descuentos) !== centavos(datos.total))
        errores.total = 'Los importes no coinciden con el total de la factura. Revisa la captura.'
    }
    setErroresCampo(errores)
    const primero = Object.keys(errores)[0]
    if (primero) { enfocar(primero); return }
    const captura: CapturaCompraManual = {
      proveedorId: proveedor!.id, tipo: datos.tipo.trim(), numeroDocumento: datos.numeroDocumento.trim(),
      fechaEmision: datos.fechaEmision, moneda: datos.moneda.trim().toUpperCase(), total: normalizarDecimal(datos.total),
      condicionDocumentada: condicion?.id ?? null,
      impuestos: normalizarDecimal(datos.impuestos) || undefined, descuentos: normalizarDecimal(datos.descuentos) || undefined,
      cargos: normalizarDecimal(datos.cargos) || undefined, codigoGeneracion: datos.codigoGeneracion.trim() || undefined,
      seriePeriodo: datos.seriePeriodo.trim() || undefined, evidenciaDistincion: datos.evidenciaDistincion.trim() || undefined,
      lineas: lineas.map(l => ({ descripcion: l.descripcion.trim(), cantidad: normalizarDecimal(l.cantidad), unidad: l.unidad.trim(),
        importe: normalizarDecimal(l.importe), destino: l.destino as DestinoCompra })),
    }
    setOcupado(true)
    try {
      const revisada = await previsualizarCompraManual(captura)
      const vista = revisada.captura
      setRevision({
        ...revisada,
        captura: {
          ...vista,
          total: vista.totalExacto ?? captura.total,
          impuestos: vista.impuestosExactos ?? captura.impuestos,
          descuentos: vista.descuentosExactos ?? captura.descuentos,
          cargos: vista.cargosExactos ?? captura.cargos,
          lineas: vista.lineas.map((linea, i) => ({
            ...linea, cantidad: captura.lineas[i].cantidad, importe: linea.importeExacto ?? captura.lineas[i].importe,
          })),
        },
      })
    }
    catch (causa) { mostrarError(causa, false) }
    finally { setOcupado(false) }
  }

  async function confirmar() {
    if (!revision || ocupado || bloqueado) return
    setOcupado(true)
    setIncierto(false)
    setError('')
    try {
      const { compraId } = await confirmarCompraManual(revision.comprobante)
      setResultado({ id: compraId, repetida: false })
    } catch (causa) { mostrarError(causa, true) }
    finally { setOcupado(false) }
  }

  function cambiarLinea(i: number, k: 'descripcion' | 'cantidad' | 'unidad' | 'importe' | 'destino', valor: string) {
    if ((k === 'importe' && !/^\d*(?:[.,]\d{0,2})?$/.test(valor)) ||
        (k === 'cantidad' && !/^\d*(?:[.,]\d{0,4})?$/.test(valor))) {
      setErroresCampo(actual => ({ ...actual, ['lineas-' + i + '-' + k]: k === 'importe' ? 'Usa solo números y hasta dos decimales.' : 'Usa solo números y hasta cuatro decimales.' }))
      return
    }
    setLineas(actual => actual.map((l, pos) => pos === i ? { ...l, [k]: valor } : l))
    limpiar('lineas-' + i + '-' + k)
  }

  const porCorregir = Object.keys(erroresCampo).filter(k => erroresCampo[k])
  const botonVolver = <Button variant="secondary" onClick={volver} disabled={ocupado}>Volver al listado</Button>

  function editarCaptura() {
    editar.current = true
    setRevision(undefined)
    setBloqueado(false)
    setError('')
    setCoincidencia(undefined)
  }

  return <section className="space-y-4">
    <PageHeader title={resultado ? 'Resultado de la compra' : revision ? 'Revisar compra' : 'Registrar sin JSON'}
      badge={<OrigenCompra manual />} titleRef={titulo} />
    {resultado ? <Card className="space-y-4 p-4">
      <InfoNote tone={resultado.repetida ? 'info' : 'success'} role="status">
        {resultado.repetida ? 'Esta compra ya está registrada.' : 'Compra registrada.'}
      </InfoNote>
      <div className="flex flex-wrap justify-end gap-2">
        {botonVolver}
        <Button onClick={() => verCompra(resultado.id)}>Ver compra</Button>
      </div>
    </Card> : revision ? <>
      <ResumenManual revision={revision} />
      <InfoNote>La confirmación registra la compra. La situación financiera se revisa en Cuentas por pagar cuando corresponda. Las existencias se actualizan al confirmar la recepción física en Bodega.</InfoNote>
      {error && <ErrorState message={error} />}
      {coincidencia?.compra && <CoincidenciaCompra compra={coincidencia.compra} />}
      {coincidencia?.recursoId && <Button variant="secondary" onClick={() => verCompra(coincidencia.recursoId!)}>Ver compra existente</Button>}
      <BarraAcciones fija className="justify-end">
        {botonVolver}
        <Button variant="secondary" onClick={editarCaptura} disabled={ocupado || incierto}>Volver a editar</Button>
        {!bloqueado && <Button onClick={() => void confirmar()} disabled={ocupado}>
          {ocupado ? 'Confirmando…' : incierto ? 'Volver a intentar' : 'Confirmar compra'}
        </Button>}
      </BarraAcciones>
    </> : <form className="space-y-4" noValidate onSubmit={e => void revisar(e)}>
      <fieldset disabled={ocupado} className="space-y-4">
        <Card className="space-y-4 p-4">
          <h2 className="font-semibold">Datos de la factura</h2>
          <SelectorProveedor seleccionado={proveedor} seleccionar={p => { setProveedor(p); limpiar('proveedorid') }}
            error={erroresCampo.proveedorid} alta={() => setAltaProveedor(true)} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {dato('tipo', 'Tipo de documento', { maxLength: 60, required: true })}
            {dato('numeroDocumento', 'Número completo', { maxLength: 100, required: true })}
            {dato('fechaEmision', 'Fecha de emisión', { type: 'date', required: true })}
            {dato('moneda', 'Moneda (código)', { maxLength: 3, required: true })}
            {dato('total', 'Total documentado', { inputMode: 'decimal', maxLength: 21, required: true })}
            {dato('codigoGeneracion', 'Código de generación (si consta)', { maxLength: 36 })}
            <Field label="Condición documentada" htmlFor="manual-condicion">
              <Combobox id="manual-condicion" etiqueta="Condición documentada" placeholder="Selecciona si consta en la factura" valor={condicion}
                buscar={async texto => ({ results: condicionesOperacion.filter(c => `${c.codigo} ${c.nombre}`.toLowerCase().includes(texto.toLowerCase())).map(c => ({ id: c.codigo, text: `(${c.codigo}) ${c.nombre}` })) })}
                alCambiar={setCondicion} />
            </Field>
          </div>
          <Plegable titulo="Ajustes y referencias adicionales" abrir={Object.keys(erroresCampo).some(k => ['impuestos', 'descuentos', 'cargos', 'serieperiodo', 'evidenciadistincion'].includes(k) && erroresCampo[k]) || undefined} tituloClassName="text-sm font-semibold">
            <p className="mt-2 text-sm text-slate">Agrega solo los ajustes documentados que no estén incluidos en los importes de las líneas.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {dato('impuestos', 'Impuestos (opcional)', { inputMode: 'decimal', maxLength: 21 })}
              {dato('descuentos', 'Descuentos (opcional)', { inputMode: 'decimal', maxLength: 21 })}
              {dato('cargos', 'Cargos (opcional)', { inputMode: 'decimal', maxLength: 21 })}
              {dato('seriePeriodo', 'Serie o período documentado (opcional)', { maxLength: 60 })}
              {dato('evidenciaDistincion', 'Respaldo que distingue la factura (opcional)', { maxLength: 500 })}
            </div>
          </Plegable>
        </Card>
        <section className="space-y-3" aria-labelledby="manual-lineas">
          <h2 id="manual-lineas" className="font-semibold">Líneas de la factura</h2>
          {lineas.map((l, i) => <Card key={l.id} className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Línea {i + 1}</h3>
              {lineas.length > 1 && <Button variant="ghost" size="sm" aria-label={'Quitar línea ' + (i + 1)}
                onClick={() => { setLineas(actual => actual.filter(x => x.id !== l.id)); setErroresCampo({}); enfocar('agregar') }}>Quitar línea</Button>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {([
                ['descripcion', 'Descripción', 500], ['cantidad', 'Cantidad', 19], ['unidad', 'Unidad documentada', 60], ['importe', 'Importe documentado', 19],
              ] as const).map(([k, label, maxLength]) => <div key={k}>
                {campo('lineas-' + i + '-' + k, label, <Input {...propsCampo('lineas-' + i + '-' + k)} className={control}
                  inputMode={k === 'importe' || k === 'cantidad' ? 'decimal' : undefined}
                  aria-required="true" maxLength={maxLength} value={l[k]} onChange={e => cambiarLinea(i, k, e.target.value)} />)}
              </div>)}
              {campo('lineas-' + i + '-destino', 'Destino', <SelectorDestino id={'manual-lineas-' + i + '-destino'} valor={l.destino}
                error={erroresCampo['lineas-' + i + '-destino']} cambiar={valor => cambiarLinea(i, 'destino', valor)} />)}
            </div>
          </Card>)}
          <Button id="manual-agregar" variant="secondary" disabled={lineas.length >= 500} onClick={() => {
            setLineas(actual => [...actual, nuevaLinea()]); enfocar('lineas-' + lineas.length + '-descripcion')
          }}><PlusIcon className="size-4" />Agregar línea</Button>
        </section>
      </fieldset>
      {error && <ErrorState message={error} />}
      {coincidencia?.compra && <CoincidenciaCompra compra={coincidencia.compra} />}
      {coincidencia?.recursoId && <Button variant="secondary" onClick={() => verCompra(coincidencia.recursoId!)}>Ver compra existente</Button>}
      <BarraAcciones fija className="justify-end">
        {porCorregir.length > 0 && <div className="mr-auto flex flex-wrap items-center gap-2 text-sm text-danger">
          <CircleAlert aria-hidden="true" className="size-4" />
          <p role="status">{porCorregir.length === 1 ? 'Hay 1 dato por corregir.' : `Hay ${porCorregir.length} datos por corregir.`}</p>
          <Button variant="ghost" size="sm" onClick={() => enfocar(porCorregir[0])}>Ir al primero</Button>
        </div>}
        {botonVolver}
        <Button type="submit" id="manual-revisar" disabled={ocupado}>{ocupado ? 'Revisando…' : 'Revisar compra'}</Button>
      </BarraAcciones>
    </form>}
    {altaProveedor && <FlujoProveedor modo="manual" cerrar={() => setAltaProveedor(false)} guardado={(_, __, p) => {
      setProveedor(p); limpiar('proveedorid'); setAltaProveedor(false)
    }} />}
  </section>
}

function SelectorProveedor({ seleccionado, seleccionar, error, alta }: {
  seleccionado?: Proveedor; seleccionar: (p: Proveedor | undefined) => void; error?: string; alta: () => void
}) {
  const [buscar, setBuscar] = useState('')
  const [pagina, setPagina] = useState(1)
  const leer = useCallback((signal: AbortSignal) => proveedoresCompra(buscar.trim(), pagina, signal), [buscar, pagina])
  const lista = useLecturaFinanciera(leer)
  const opciones = lista.data?.items ?? []
  const visibles = seleccionado && !opciones.some(p => p.id === seleccionado.id) ? [seleccionado, ...opciones] : opciones
  return <div className="grid gap-3 sm:grid-cols-2">
    <Field label="Buscar proveedor" htmlFor="manual-buscar-proveedor">
      <Input id="manual-buscar-proveedor" className={control} type="search" placeholder="Nombre o identificación" value={buscar}
        onChange={e => { setBuscar(e.target.value); setPagina(1) }} />
    </Field>
    <Field label="Proveedor" htmlFor="manual-proveedorid" error={error} errorId="manual-proveedorid-error">
      <SelectInput id="manual-proveedorid" className={control} aria-required="true" aria-invalid={Boolean(error)}
        aria-describedby={error ? 'manual-proveedorid-error' : undefined} value={seleccionado?.id ?? ''}
        onChange={e => seleccionar(visibles.find(p => p.id === Number(e.target.value)))}>
        <option value="">Selecciona un proveedor</option>
        {visibles.map(p => <option key={p.id} value={p.id}>
          {[p.nombre, p.paisCodigo || 'El Salvador', p.identificacionExtranjera || p.nit || p.dui].filter(Boolean).join(' · ')}
        </option>)}
      </SelectInput>
    </Field>
    <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
      <Button variant="secondary" size="sm" onClick={alta}>Registrar proveedor</Button>
      {lista.data && lista.data.total > lista.data.pageSize && <>
        <Button variant="ghost" size="sm" disabled={pagina === 1 || lista.consultando} onClick={() => setPagina(pagina - 1)}>Proveedores anteriores</Button>
        <Button variant="ghost" size="sm" disabled={pagina * lista.data.pageSize >= lista.data.total || lista.consultando}
          onClick={() => setPagina(pagina + 1)}>Más proveedores</Button>
      </>}
      {lista.consultando ? <span role="status" className="text-sm text-slate">Buscando proveedores…</span> : lista.error
        ? <ErrorState message="No pudimos buscar proveedores." onRetry={lista.recargar} />
        : opciones.length === 0 && <span role="status" className="text-sm text-slate">No encontramos proveedores activos. Busca por otro dato o registra una ficha.</span>}
    </div>
  </div>
}

function ResumenManual({ revision: { captura, empresa, proveedor } }: { revision: RevisionCompraManual }) {
  const adicionales = [
    ['Impuestos', captura.impuestos], ['Descuentos', captura.descuentos], ['Cargos', captura.cargos],
  ] as const
  return <>
    <Card className="p-4">
      <DatosCompra total={captura.total} moneda={captura.moneda} campos={[
        ['Empresa receptora', empresa], ['Proveedor', proveedor], ['Tipo de documento', captura.tipo],
        ['Número completo', captura.numeroDocumento], ['Fecha de emisión', fechaCompra(captura.fechaEmision)],
        ['Condición documentada', condicionesOperacion.find(c => c.codigo === captura.condicionDocumentada)?.nombre ?? 'No indicada'],
        ...adicionales.flatMap(([nombre, valor]): [string, ReactNode][] =>
          valor != null ? [[nombre, <Money key={nombre} value={valor} moneda={captura.moneda} />]] : []),
        ...([['Código de generación', captura.codigoGeneracion], ['Serie o período', captura.seriePeriodo],
          ['Respaldo de distinción', captura.evidenciaDistincion]] as const)
          .flatMap(([nombre, valor]): [string, ReactNode][] => valor ? [[nombre, valor]] : []),
      ]} />
    </Card>
    <Card className="space-y-3 p-4">
      <h2 className="font-semibold">Líneas de la factura</h2>
      <ul className="divide-y divide-line">
        {captura.lineas.map((l, i) => <li key={i} className="grid gap-2 py-3 text-sm sm:grid-cols-[2fr_1fr_1fr_auto]">
          <p className="min-w-0 wrap-anywhere">{l.descripcion}</p>
          <p className="min-w-0 wrap-anywhere">{l.cantidad} · {l.unidad}</p>
          <Money value={l.importe} moneda={captura.moneda} />
          <div><DestinoLinea destino={l.destino} /></div>
        </li>)}
      </ul>
    </Card>
  </>
}
