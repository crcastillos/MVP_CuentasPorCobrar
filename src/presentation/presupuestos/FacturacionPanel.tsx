import { useCallback, useRef, useState } from 'react'
import { consultarFacturacion, listarFacturables } from '../../infrastructure/http/facturacion'
import { Pagination } from '../documents/components/Pagination'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Badge } from '../ui/Card'
import { Combobox } from '../ui/Combobox'
import { Field } from '../ui/Field'
import { PageHeader } from '../ui/Layout'
import { BarraListado, ListadoRegistros } from '../ui/ListadoRegistros'
import { Money } from '../ui/Money'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { RegistrarDocumento } from './FacturacionPresupuesto'
import { FormDialog } from '../ui/FormDialog'
import { CuentasPorCobrarPanel } from '../receivables/CuentasPorCobrarPanel'

const tipos = [{ id: '01', text: '(01) Factura' }, { id: '03', text: '(03) Crédito fiscal' }]

export function FacturacionPanel({ carteraEmpresa = false }: { carteraEmpresa?: boolean }) {
  const [buscar, setBuscar] = useState('')
  const [tipo, setTipo] = useState('')
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(20)
  const [seleccion, setSeleccion] = useState<number>()
  const [mensaje, setMensaje] = useState('')
  const [venta, setVenta] = useState<{ id: number; cliente: string; tipo: string }>()
  const [cuentaAbierta, setCuentaAbierta] = useState(false)
  const retorno = useRef<HTMLElement | null>(null)
  const leer = useCallback((signal: AbortSignal) => listarFacturables(pagina, tamano, buscar, tipo, signal), [pagina, tamano, buscar, tipo])
  const lista = useLecturaFinanciera(leer)
  function cerrar(pendiente?: boolean) {
    setSeleccion(undefined)
    if (pendiente !== undefined) { setMensaje(pendiente ? 'Venta registrada. Los datos fiscales están pendientes.' : 'Venta registrada. Datos fiscales registrados.'); lista.recargar() }
    requestAnimationFrame(() => retorno.current?.focus())
  }
  return <section className="space-y-4">
    <PageHeader title="Facturación" description="Selecciona un presupuesto aprobado para registrar la venta." actions={<Button variant="secondary" onClick={lista.recargar}>Actualizar</Button>} />
    <BarraListado etiqueta="Buscar presupuesto" buscar={buscar} alBuscar={v => { setBuscar(v); setPagina(1) }} placeholder="Cliente o número de presupuesto"
      activo={Boolean(tipo)} limpiar={() => { setBuscar(''); setTipo(''); setPagina(1) }} filtros={<Field label="Tipo de documento" htmlFor="facturacion-tipo">
        <Combobox id="facturacion-tipo" etiqueta="Tipo de documento" placeholder="Todos" valor={tipos.find(t => t.id === tipo) ?? null}
          buscar={async texto => ({ results: tipos.filter(t => t.text.toLowerCase().includes(texto.toLowerCase())) })}
          alCambiar={v => { setTipo(v?.id ?? ''); setPagina(1) }} />
      </Field>} />
    {mensaje && <p role="status" className="text-sm text-success">{mensaje}</p>}
    {venta && carteraEmpresa && <Button variant="secondary" onClick={() => setCuentaAbierta(true)}>Ver cuenta por cobrar</Button>}
    {lista.error ? <ErrorState message="No pudimos consultar los presupuestos para facturar." onRetry={lista.recargar} /> : !lista.data ? <LoadingState label="Cargando presupuestos…" /> : <>
      <ListadoRegistros etiqueta="Presupuestos para facturar" total={lista.data.total} actualizando={lista.consultando} encabezados={['Presupuesto', 'Cliente', 'Documento y fecha', 'Total y estado']}
        vacio={<EmptyState title="No encontramos presupuestos para facturar." description={buscar || tipo ? 'Cambia la búsqueda o limpia los filtros.' : undefined} />}
        filas={lista.data.items.map(p => ({ id: p.id, codigo: `P-${p.referencia} · Versión ${p.numeroVersion}`, titulo: p.cliente,
          datos: <><p>DTE-{p.tipo}</p><p>Actualizado {p.actualizadoEn.slice(0, 10).split('-').reverse().join('/')}</p>{p.validoHasta && <p>Válido hasta {p.validoHasta.split('-').reverse().join('/')}</p>}
            {!p.puedeFacturar && <p className="mt-2 text-sm text-slate">{p.motivo || 'Este presupuesto aún no está disponible para facturar.'}</p>}</>,
          estado: <div className="space-y-2"><p><Money value={p.total} /></p><Badge tone={p.puedeFacturar ? 'success' : 'warn'}>{p.puedeFacturar ? 'Listo para facturar' : 'Pendiente'}</Badge></div>,
          acciones: <Button size="sm" disabled={!p.puedeFacturar} aria-label={!p.puedeFacturar ? `Facturar P-${p.referencia}. ${p.motivo || 'Este presupuesto aún no está disponible para facturar.'}` : `Facturar P-${p.referencia}`} onClick={e => { retorno.current = e.currentTarget; setMensaje(''); setSeleccion(p.id) }}>Facturar</Button> }))} />
      {lista.data.total > 0 && <Pagination page={lista.data.pagina} pageSize={lista.data.tamano} total={lista.data.total} onPageChange={setPagina} onPageSizeChange={n => { setTamano(n); setPagina(1) }} />}
    </>}
    {seleccion !== undefined && <AbrirFacturacion id={seleccion} cerrar={() => cerrar()} guardado={(pendiente, documentoId, cliente, tipo) => {
      setVenta({ id: documentoId, cliente, tipo }); cerrar(pendiente)
    }} />}
    {venta && carteraEmpresa && cuentaAbierta && <FormDialog open title="Cuenta por cobrar" subtitle={venta.cliente} size="xl" onClose={() => setCuentaAbierta(false)}
      footer={<Button variant="secondary" onClick={() => setCuentaAbierta(false)}>Volver a Facturación</Button>}>
      <CuentasPorCobrarPanel id={venta.id} cliente={venta.cliente} tipo={venta.tipo} puedeGestionarAnticipo onCambio={lista.recargar} />
    </FormDialog>}
  </section>
}

function AbrirFacturacion({ id, cerrar, guardado }: { id: number; cerrar: () => void; guardado: (pendiente: boolean, documentoId: number, cliente: string, tipo: string) => void }) {
  const leer = useCallback((signal: AbortSignal) => consultarFacturacion(id, signal), [id])
  const consulta = useLecturaFinanciera(leer)
  if (consulta.error) return <div role="alert" className="space-y-2"><ErrorState message="No pudimos consultar este presupuesto." onRetry={consulta.recargar} /><Button variant="secondary" onClick={cerrar}>Volver al listado</Button></div>
  if (!consulta.data) return <LoadingState label="Consultando presupuesto…" />
  if (!consulta.data.puedeFacturar) return <div role="alert" className="space-y-2"><p>{consulta.data.motivo ?? 'Este presupuesto ya no está disponible para facturar.'}</p><Button variant="secondary" onClick={cerrar}>Volver al listado</Button></div>
  return <RegistrarDocumento estado={consulta.data} cerrar={cerrar} guardado={(pendiente, documentoId) => guardado(pendiente, documentoId, consulta.data!.cliente, consulta.data!.tipoDte)} />
}
