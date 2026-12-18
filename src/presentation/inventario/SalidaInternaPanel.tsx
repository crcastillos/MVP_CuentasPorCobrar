import { useCallback, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { consultarValeSalida, guardarSalidaInterna, origenesSalidaInterna } from '../../infrastructure/http/inventario'
import { formatMoney } from '../../shared/format'
import { controlFinanciero, useLecturaFinanciera } from '../receivables/finanzasUi'
import { BarraAcciones } from '../ui/BarraAcciones'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Field } from '../ui/Field'
import { InfoNote, PageHeader } from '../ui/Layout'
import { ListadoRegistros } from '../ui/ListadoRegistros'
import { Combobox, type OpcionCombobox } from '../ui/Combobox'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { Input } from '@/presentation/shadcn/ui/input'
import { CheckboxInput } from '../ui/CheckboxInput'

const datosIniciales = { equipo: '', ordenTrabajo: '', motivo: '', responsable: '' }
const campos = [
  ['equipo', 'Equipo', 120], ['ordenTrabajo', 'Orden de trabajo', 120],
  ['motivo', 'Motivo', 500], ['responsable', 'Responsable del uso', 120],
] as const
const campo = controlFinanciero + ' w-full min-w-0'
const decimal = /^\d{1,14}(?:[.,]\d{1,4})?$/
const puntos = (valor: string) => {
  const [entero, fraccion = ''] = valor.replace(',', '.').split('.')
  return BigInt(entero) * 10000n + BigInt(fraccion.padEnd(4, '0'))
}
const cantidad = (valor: bigint) => String(valor / 10000n) + '.' + String(valor % 10000n).padStart(4, '0')
const buscarOpciones = (opciones: OpcionCombobox[]) => async (texto: string, pagina: number) => {
  const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const filas = opciones.filter(o => normalizar(o.text).includes(normalizar(texto.trim())))
  return { results: filas.slice((pagina - 1) * 20, pagina * 20), pagination: { more: filas.length > pagina * 20 } }
}

export function SalidaInternaPanel() {
  const consulta = useLecturaFinanciera(origenesSalidaInterna)
  const [datos, setDatos] = useState(datosIniciales)
  const [producto, setProducto] = useState<OpcionCombobox | null>(null)
  const [ubicacion, setUbicacion] = useState<OpcionCombobox | null>(null)
  const [cantidades, setCantidades] = useState<Record<number, string>>({})
  const [deseada, setDeseada] = useState('')
  const [revision, setRevision] = useState(false)
  const [clave, setClave] = useState(() => crypto.randomUUID())
  const [ocupado, setOcupado] = useState(false)
  const enCurso = useRef(false)
  const [incierto, setIncierto] = useState(false)
  const [error, setError] = useState<{ texto: string; campo?: string }>()
  const [vale, setVale] = useState<number>()
  const origenes = consulta.data ?? []
  const delProducto = origenes.filter(x => String(x.productoId) === producto?.id)
  const visibles = delProducto.filter(x => !ubicacion || String(x.estanteId) === ubicacion.id)
  const seleccionadas = origenes.filter(x => cantidades[x.id]?.trim())
  const productos = [...new Map(origenes.map(x => [x.productoId, { id: String(x.productoId), text: '(' + x.codigo + ') ' + x.producto }])).values()]
  const ubicaciones = [...new Map(delProducto.map(x => [x.estanteId, { id: String(x.estanteId), text: '(' + x.estante + ') ' + x.bodega }])).values()]

  function avisar(texto: string, campoId?: string) {
    setError({ texto, campo: campoId })
    window.requestAnimationFrame(() => {
      const fila = campoId && [...document.querySelectorAll<HTMLElement>('[data-origen-salida]')]
        .find(control => control.dataset.origenSalida === campoId && control.getClientRects().length > 0)
      const destino = fila || (campoId && document.getElementById('salida-' + campoId))
      const aviso = document.getElementById('salida-error')
      if (destino) destino.focus()
      else aviso?.focus()
    })
  }

  function sugerir() {
    if (!decimal.test(deseada) || puntos(deseada) === 0n) return avisar('Ingresa una cantidad mayor que cero, con hasta cuatro decimales.', 'deseada')
    if (visibles[0]?.control === 'SERIE' && puntos(deseada) % 10000n !== 0n)
      return avisar('Para series, ingresa un número entero de unidades.', 'deseada')
    let pendiente = puntos(deseada)
    const propuesta = { ...cantidades }
    for (const origen of visibles) {
      const disponible = puntos(origen.disponible)
      const tomar = pendiente < disponible ? pendiente : disponible
      propuesta[origen.id] = tomar > 0n ? cantidad(tomar) : ''
      pendiente -= tomar
    }
    if (pendiente > 0n) return avisar('La cantidad supera lo disponible. Ajusta la cantidad o elige otra ubicación.', 'deseada')
    setError(undefined)
    setCantidades(propuesta)
  }

  function revisar(e: FormEvent) {
    e.preventDefault()
    for (const [id, etiqueta] of campos)
      if (!datos[id].trim()) return avisar('Completa el campo ' + etiqueta.toLowerCase() + '.', id)
    if (!seleccionadas.length || Object.entries(cantidades).some(([id, valor]) =>
      valor.trim() && !origenes.some(x => String(x.id) === id)))
      return avisar('Revisa las existencias seleccionadas. Retira las que ya no están disponibles.')
    for (const x of seleccionadas) {
      const valor = cantidades[x.id]
      if (!decimal.test(valor) || puntos(valor) <= 0n || puntos(valor) > puntos(x.disponible)
        || (x.serie && puntos(valor) !== 10000n))
        return avisar('Revisa la cantidad de la recepción ' + x.ingresoId + ' para ' + x.producto + '.', String(x.id))
    }
    setError(undefined)
    setRevision(true)
    window.requestAnimationFrame(() => document.getElementById('salida-revision')?.focus())
  }

  async function confirmar() {
    if (enCurso.current) return
    enCurso.current = true
    setOcupado(true)
    setError(undefined)
    try {
      const r = await guardarSalidaInterna({ ...datos, clave, lineas: seleccionadas.map(x => ({
        ingresoLineaId: x.id, cantidad: cantidades[x.id].replace(',', '.'),
      })) })
      setVale(r.id)
    } catch (e) {
      const conocido = e instanceof ApiError && [400, 403, 409].includes(e.status)
      setIncierto(!conocido)
      avisar(conocido ? e.message : 'No pudimos confirmar si se registró la salida. Vuelve a intentarlo.')
    } finally {
      enCurso.current = false
      setOcupado(false)
    }
  }

  const avisoError = error && (!error.campo || !campos.some(([id]) => id === error.campo)) &&
    <p role="alert" tabIndex={-1} id="salida-error" className="text-sm text-danger">{error.texto}</p>

  if (vale !== undefined) return <section className="space-y-4">
    <PageHeader title="Salida por uso interno" />
    <InfoNote tone="success" role="status">Salida registrada.</InfoNote>
    <ValeSalidaGuardado id={vale} />
    <Button variant="secondary" onClick={() => {
      setVale(undefined); setRevision(false); setIncierto(false); setDatos(datosIniciales)
      setCantidades({}); setProducto(null); setUbicacion(null); setDeseada(''); setClave(crypto.randomUUID()); consulta.recargar()
    }}>Registrar otra salida</Button>
  </section>

  return <section className="space-y-4">
    <PageHeader title="Salida por uso interno" description="Descuenta de bodega lo que consume tu equipo y genera el vale." />
    {revision ? <>
      <h2 id="salida-revision" tabIndex={-1} className="font-semibold">Revisar salida</h2>
      <Card className="grid gap-3 p-4 sm:grid-cols-2">
        {campos.map(([id, etiqueta]) => <div key={id} className="break-words"><strong>{etiqueta}</strong><p>{datos[id]}</p></div>)}
      </Card>
      <ListadoRegistros etiqueta="Existencias seleccionadas" filas={seleccionadas.map(x => ({
        id: x.id, codigo: x.codigo, titulo: x.producto, datos: <>
          <p>{x.bodega} · {x.estante} · Ingreso {x.ingresoId}</p>
          <p>Cantidad {cantidades[x.id]} {x.unidad}</p>
          {x.serie && <p>Serie {x.serie}</p>}{x.lote && <p>Lote {x.lote}</p>}
          <p>Costo unitario exacto ${x.costoUnitario}</p>
        </>,
      }))} />
      {incierto && <p className="text-sm">Confirma el resultado antes de cambiar la selección.</p>}
      {avisoError}
      <BarraAcciones fija className="justify-end">
        <Button variant="secondary" disabled={ocupado || incierto} onClick={() => {
          setRevision(false); setError(undefined); consulta.recargar()
          window.requestAnimationFrame(() => document.getElementById('salida-revisar')?.focus())
        }}>Volver a editar</Button>
        <Button disabled={ocupado} onClick={() => void confirmar()}>
          {ocupado ? 'Registrando salida…' : incierto ? 'Volver a intentar' : 'Confirmar salida'}
        </Button>
      </BarraAcciones>
    </> : <form className="space-y-4" onSubmit={revisar} noValidate>
      <Card className="grid gap-3 p-4 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Datos del vale</h2>
        {campos.map(([id, etiqueta, max]) => <Field key={id} label={etiqueta} htmlFor={'salida-' + id} required
          error={error?.campo === id ? error.texto : undefined} errorId={'salida-error-' + id}>
          <Input id={'salida-' + id} className={campo} required maxLength={max} value={datos[id]}
            aria-invalid={error?.campo === id} aria-describedby={error?.campo === id ? 'salida-error-' + id : undefined}
            onChange={e => { setError(undefined); setDatos(d => ({ ...d, [id]: e.target.value })) }} />
        </Field>)}
      </Card>
      {consulta.error ? <ErrorState message="No pudimos consultar las existencias." onRetry={consulta.recargar} />
        : !consulta.data ? <LoadingState label="Cargando existencias…" />
        : origenes.length === 0 ? <EmptyState title="No hay existencias disponibles para uso interno." />
        : <>
          <Card className="grid gap-3 p-4 sm:grid-cols-2">
            <h2 className="font-semibold sm:col-span-2">Existencias a retirar</h2>
            <Field label="Producto" htmlFor="salida-producto"><Combobox id="salida-producto" etiqueta="Producto"
              placeholder="Busca por código o nombre" valor={producto} buscar={buscarOpciones(productos)}
              alCambiar={v => { setProducto(v); setUbicacion(null) }} /></Field>
            <Field label="Ubicación" htmlFor="salida-ubicacion"><Combobox id="salida-ubicacion" etiqueta="Ubicación"
              placeholder="Todas las ubicaciones" valor={ubicacion} buscar={buscarOpciones(ubicaciones)}
              disabled={!producto} alCambiar={setUbicacion} /></Field>
            {producto && <>
              <Field label="Cantidad para sugerir" htmlFor="salida-deseada">
                <Input id="salida-deseada" className={campo} inputMode="decimal" value={deseada} onChange={e => setDeseada(e.target.value)} />
              </Field>
              <div className="self-end"><Button variant="secondary" onClick={sugerir}>Sugerir por PEPS</Button></div>
            </>}
          </Card>
          {producto && <ListadoRegistros etiqueta="Existencias disponibles" filas={visibles.map(x => ({
            id: x.id, codigo: x.codigo, titulo: x.producto,
            datos: <><p>{x.bodega} · {x.estante} · Ingreso {x.ingresoId}</p>
              <p>Disponible {x.disponible} {x.unidad} · Costo {formatMoney(x.costoUnitario)}</p>
              {x.serie && <p>Serie {x.serie}</p>}{x.lote && <p>Lote {x.lote} · Vence {x.caducidad}</p>}
            </>,
            acciones: x.serie ? <label className="flex gap-2">
              <CheckboxInput data-origen-salida={x.id} aria-describedby={error?.campo === String(x.id) ? 'salida-error' : undefined}
                checked={Boolean(cantidades[x.id])} onChange={e =>
                setCantidades(v => ({ ...v, [x.id]: e.target.checked ? '1' : '' }))} /> Seleccionar serie
            </label> : <label className="block min-w-0">Cantidad a retirar
              <Input className={campo} inputMode="decimal" data-origen-salida={x.id}
                aria-describedby={error?.campo === String(x.id) ? 'salida-error' : undefined} value={cantidades[x.id] ?? ''}
                aria-invalid={error?.campo === String(x.id)}
                onChange={e => setCantidades(v => ({ ...v, [x.id]: e.target.value }))} /></label>,
          }))} />}
          {Object.entries(cantidades).filter(([id, valor]) => valor.trim() && !origenes.some(x => String(x.id) === id))
            .map(([id]) => <Button key={id} variant="secondary" onClick={() => setCantidades(v => ({ ...v, [id]: '' }))}>
              Quitar existencia que dejó de estar disponible ({id})
            </Button>)}
          {avisoError}
          <BarraAcciones fija className="justify-end">
            <p className="mr-auto text-sm" role="status">{seleccionadas.length} orígenes seleccionados</p>
            <Button id="salida-revisar" type="submit">Revisar salida</Button>
          </BarraAcciones>
        </>}
      {(consulta.error || !consulta.data || origenes.length === 0) && avisoError}
    </form>}
  </section>
}

export function ValeSalidaGuardado({ id }: { id: number }) {
  const leer = useCallback((signal: AbortSignal) => consultarValeSalida(id, signal), [id])
  const consulta = useLecturaFinanciera(leer)
  if (consulta.error) return <ErrorState message="No pudimos abrir el vale." onRetry={consulta.recargar} />
  if (!consulta.data) return <LoadingState label="Cargando vale…" />
  const vale = consulta.data
  return <Card className="space-y-4 p-4 sm:p-5">
    <div>
      <h2 className="text-xl font-semibold text-navy">Vale de salida {vale.id}</h2>
      <p className="text-sm text-slate">{vale.fecha} · Confirmado por {vale.confirmadoPor}</p>
    </div>
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {campos.map(([key, etiqueta]) => <div className="min-w-0 break-words" key={key}>
        <dt className="text-xs font-semibold text-slate">{etiqueta}</dt><dd>{vale[key]}</dd>
      </div>)}
    </dl>
    <ListadoRegistros etiqueta="Líneas del vale" filas={vale.lineas.map(x => ({
      id: x.id, codigo: x.codigo, titulo: x.producto, datos: <>
        <p>{x.cantidad} {x.unidad} · {x.bodega} · {x.estante} · Ingreso {x.ingresoId}</p>
        {x.serie && <p>Serie {x.serie}</p>}{x.lote && <p>Lote {x.lote} · Vence {x.caducidad}</p>}
        <p>Costo unitario exacto ${x.costoUnitario}</p>
      </>,
    }))} />
  </Card>
}
