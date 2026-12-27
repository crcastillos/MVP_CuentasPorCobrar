import { useState } from 'react'
import type { EstadoFacturacion, OrigenFacturacion } from '../../infrastructure/http/facturacion'
import { mostrarUnidadesDistribucion as mostrar, unidadesDistribucion as unidades } from '../compras/distribucion'
import { Pagination } from '../documents/components/Pagination'
import { Button } from '../ui/Button'
import { CheckboxInput } from '../ui/CheckboxInput'
import { DialogShell } from '../ui/DialogShell'
import { Field } from '../ui/Field'
import { BarraListado, ListadoRegistros } from '../ui/ListadoRegistros'
import { Input } from '@/presentation/shadcn/ui/input'

type Linea = EstadoFacturacion['lineas'][number]
type Valores = Record<string, string>
const llave = (linea: number, origen: number) => `${linea}:${origen}`
const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const hoy = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/El_Salvador' }).format(new Date())

export function tipoAsignacion(linea: Linea) {
  const serie = linea.origenes.some(o => o.serie)
  const lote = linea.origenes.some(o => o.lote)
  return serie && !lote ? 'series' : lote && !serie ? 'lotes' : 'existencias'
}

export function resumenAsignacion(linea: Linea, valores: Valores) {
  const requerido = unidades(linea.cantidad ?? '') ?? 0n
  const asignado = linea.origenes.reduce((s, o) => s + (unidades(valores[llave(linea.lineaId, o.ingresoLineaId)] ?? '') ?? 0n), 0n)
  return { requerido, asignado, faltante: requerido > asignado ? requerido - asignado : 0n }
}

export function AsignarOrigenesFacturacion({ linea, valores, cancelar, aplicar }: {
  linea: Linea; valores: Valores; cancelar: () => void; aplicar: (valores: Valores) => void
}) {
  const [borrador, setBorrador] = useState<Valores>(() => ({ ...valores }))
  const [buscar, setBuscar] = useState('')
  const [soloSeleccionadas, setSoloSeleccionadas] = useState(false)
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(20)
  const tipo = tipoAsignacion(linea)
  const unidad = linea.unidadNombre ?? linea.unidadCodigo ?? 'Unidad sin verificar'
  const resumen = resumenAsignacion(linea, borrador)
  const usadosOtros = new Map<number, bigint>()
  for (const [k, valor] of Object.entries(borrador)) {
    const [lineaId, origenId] = k.split(':').map(Number)
    if (lineaId !== linea.lineaId) usadosOtros.set(origenId, (usadosOtros.get(origenId) ?? 0n) + (unidades(valor) ?? 0n))
  }
  function disponible(o: OrigenFacturacion) {
    return (unidades(o.disponible) ?? 0n) - (usadosOtros.get(o.ingresoLineaId) ?? 0n)
  }
  function bloqueado(o: OrigenFacturacion) {
    return Boolean(o.caducidad && o.caducidad < hoy() || o.unidad !== linea.unidadCodigo || disponible(o) <= 0n)
  }
  const valor = (o: OrigenFacturacion) => borrador[llave(linea.lineaId, o.ingresoLineaId)] ?? ''
  function cambiar(o: OrigenFacturacion, cantidad: string) {
    setBorrador(previo => ({ ...previo, [llave(linea.lineaId, o.ingresoLineaId)]: cantidad }))
  }
  let vinculada = 0n
  let error = ''
  for (const o of linea.origenes) {
    if (!valor(o)) continue
    const n = unidades(valor(o))
    if (n === null || n <= 0n || bloqueado(o) || n > disponible(o) || o.serie && n !== 10000n) {
      error = 'Revisa las cantidades y la disponibilidad de los orígenes seleccionados.'
      break
    }
    const atribuida = unidades(o.disponibleBajoPedido)
    if (atribuida === null) { error = 'No pudimos comprobar las existencias bajo pedido.'; break }
    vinculada += n < atribuida ? n : atribuida
  }
  const bajoPedido = unidades(linea.cantidadBajoPedido)
  if (!error && resumen.asignado > resumen.requerido) error = 'La selección supera la cantidad a facturar.'
  if (!error && resumen.asignado === resumen.requerido && (bajoPedido === null || vinculada < bajoPedido))
    error = 'Incluye las existencias recibidas bajo pedido para este presupuesto.'
  const valido = !error && resumen.asignado === resumen.requerido
  const palabras = normalizar(buscar).trim().split(/\s+/).filter(Boolean)
  const filtrados = linea.origenes.filter(o => (!soloSeleccionadas || Boolean(valor(o))) &&
    palabras.every(p => normalizar([o.serie, o.lote, o.bodega, o.estante].filter(Boolean).join(' ')).includes(p)))
  const actual = Math.min(pagina, Math.max(1, Math.ceil(filtrados.length / tamano)))
  const filas = filtrados.slice((actual - 1) * tamano, actual * tamano).map(o => {
    const id = `asignar-${linea.lineaId}-${o.ingresoLineaId}`
    return {
      id: o.ingresoLineaId, codigo: o.serie ? 'Serie' : o.lote ? 'Lote' : 'Existencias',
      titulo: o.serie ?? o.lote ?? o.bodega,
      datos: <><p>{o.bodega} · Estante {o.estante}</p>
        <p>Disponible: {mostrar(disponible(o) > 0n ? disponible(o) : 0n)} · {unidad}</p>
        {o.caducidad && <p>Caducidad: {o.caducidad.split('-').reverse().join('/')}</p>}
        {(unidades(o.disponibleBajoPedido) ?? 0n) > 0n && <p>Bajo pedido: {o.disponibleBajoPedido}</p>}
        {bloqueado(o) && <p className="text-warn-deep">{o.caducidad && o.caducidad < hoy() ? 'Lote vencido' : 'No disponible'}</p>}</>,
      estado: valor(o) ? <span className="text-sm font-medium text-success">Seleccionado</span> : undefined,
      acciones: o.serie ? <label className="flex items-center gap-2 text-sm" htmlFor={id}>
        <CheckboxInput id={id} aria-label={`Seleccionar serie ${o.serie}`} checked={Boolean(valor(o))} disabled={bloqueado(o)}
          onChange={e => cambiar(o, e.target.checked ? '1' : '')} />Seleccionar serie
      </label> : <Field label="Cantidad a facturar" htmlFor={id}>
        <Input id={id} aria-label={`Cantidad a facturar del lote ${o.lote ?? o.bodega}`} inputMode="decimal"
          className="w-28" value={valor(o)} disabled={bloqueado(o)} onChange={e => cambiar(o, e.target.value)} />
      </Field>,
    }
  })

  function sugerir() {
    const siguiente = { ...borrador }
    for (const o of linea.origenes) delete siguiente[llave(linea.lineaId, o.ingresoLineaId)]
    let falta = resumen.requerido
    let pendientePedido = bajoPedido ?? 0n
    for (const fase of ['pedido', 'general'] as const) for (const o of linea.origenes) {
      if (bloqueado(o) || falta <= 0n || fase === 'pedido' && pendientePedido <= 0n) continue
      const k = llave(linea.lineaId, o.ingresoLineaId)
      const previo = unidades(siguiente[k] ?? '') ?? 0n
      const capacidad = disponible(o) - previo
      const atribucion = (unidades(o.disponibleBajoPedido) ?? 0n) - previo
      let cantidad = capacidad < falta ? capacidad : falta
      if (fase === 'pedido' && cantidad > pendientePedido) cantidad = pendientePedido
      if (fase === 'pedido' && cantidad > atribucion) cantidad = atribucion
      if (cantidad <= 0n || o.serie && cantidad !== 10000n) continue
      siguiente[k] = mostrar(previo + cantidad)
      falta -= cantidad
      if (fase === 'pedido') pendientePedido -= cantidad
    }
    setBorrador(siguiente)
  }

  return <DialogShell open title={`Asignar ${tipo}`} subtitle={linea.nombre} onClose={cancelar} size="xl" zIndex={70}
    footer={<><Button variant="secondary" onClick={cancelar}>Cancelar</Button>
      <Button disabled={!valido} onClick={() => aplicar(borrador)}>Aplicar selección</Button></>}>
    <div className="space-y-4">
      <div role="status" className="sticky top-0 z-10 rounded-lg bg-sky-soft p-3 text-sm text-sky-deep">
        <strong>Asignadas {mostrar(resumen.asignado)} de {mostrar(resumen.requerido)}</strong> · Faltan {mostrar(resumen.faltante)} · {unidad}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant={soloSeleccionadas ? 'secondary' : 'ghost'} aria-pressed={soloSeleccionadas}
          onClick={() => { setSoloSeleccionadas(!soloSeleccionadas); setPagina(1) }}>Seleccionadas</Button>
        <Button variant="secondary" onClick={sugerir}>Sugerir PEPS</Button>
      </div>
      <BarraListado etiqueta="Buscar serie o lote" buscar={buscar} alBuscar={v => { setBuscar(v); setPagina(1) }} activo={soloSeleccionadas}
        limpiar={() => { setBuscar(''); setSoloSeleccionadas(false); setPagina(1) }} placeholder="Serie, lote o ubicación" />
      <ListadoRegistros etiqueta="Existencias disponibles" total={filtrados.length}
        encabezados={['Tipo', 'Serie o lote', 'Ubicación y disponibilidad', 'Selección']} filas={filas} />
      {filtrados.length > 0 && <Pagination page={actual} pageSize={tamano} total={filtrados.length}
        onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {!error && !valido && <p className="text-sm text-slate">Completa la cantidad requerida para aplicar la selección.</p>}
    </div>
  </DialogShell>
}
