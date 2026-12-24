import { useCallback, useRef, useState } from 'react'
import { listarCompras, type FiltrosCompras } from '../../infrastructure/http/compras'
import { Pagination } from '../documents/components/Pagination'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { controlClassName } from '../ui/controls'
import { Field } from '../ui/Field'
import { EditIcon, FileIcon, UploadIcon } from '../ui/Icons'
import { PageHeader } from '../ui/Layout'
import { BarraListado, ListadoRegistros } from '../ui/ListadoRegistros'
import { Money } from '../ui/Money'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { CargaCompraJson } from './CargaCompraJson'
import { CompraManual } from './CompraManual'
import { DetalleCompra } from './DetalleCompra'
import { OrigenCompra, RecepcionCompra } from './compraUi'
import { fechaCompra } from './formatCompra'
import { SelectInput } from '../ui/SelectInput'
import { DateInput } from '../ui/DateInput'

const sinFiltros: FiltrosCompras = { buscar: '', desde: '', hasta: '', origen: '' }

export function ComprasPanel({ recibir, verCuenta, enRecepcion = false, detalleInicial }: {
  recibir?: (compraId: number) => void; verCuenta?: (compraId: number) => void; enRecepcion?: boolean; detalleInicial?: number
}) {
  const [captura, setCaptura] = useState<'json' | 'manual'>()
  const [detalle, setDetalle] = useState(detalleInicial)
  const [filtros, setFiltros] = useState(sinFiltros)
  const [pagina, setPagina] = useState(1)
  const [tamano, setTamano] = useState(20)
  const retorno = useRef<HTMLElement | null>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const leer = useCallback((signal: AbortSignal) => listarCompras(filtros, pagina, tamano, signal), [filtros, pagina, tamano])
  const lista = useLecturaFinanciera(leer)
  const datos = lista.data
  const filtrar = (campo: keyof FiltrosCompras, valor: string) => {
    setFiltros(actual => ({ ...actual, [campo]: valor })); setPagina(1)
  }

  function ver(id: number) {
    retorno.current = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null
    setDetalle(id)
  }

  function volver() {
    setDetalle(undefined)
    setCaptura(undefined)
    lista.recargar()
    requestAnimationFrame(() => {
      const accion = captura && document.getElementById('compras-abrir-' + captura)
      if (accion) accion.focus()
      else titulo.current?.focus()
    })
  }

  return <div className="min-w-0 space-y-4">
    <section hidden={Boolean(captura) || detalle !== undefined} className="space-y-4">
      <PageHeader title="Registro de compras" titleRef={titulo} description="Registra tus compras y revisa qué falta por recibir." actions={<>
        <Button id="compras-abrir-json" onClick={() => setCaptura('json')}><UploadIcon className="size-4" />Cargar JSON</Button>
        <Button id="compras-abrir-manual" variant="secondary" onClick={() => setCaptura('manual')}>
          <EditIcon className="size-4" />Registrar sin JSON
        </Button>
      </>} />
      <BarraListado buscar={filtros.buscar} alBuscar={valor => filtrar('buscar', valor)}
        etiqueta="Buscar compra" placeholder="Número de documento o proveedor" maxLength={250}
        limpiar={() => { setFiltros(sinFiltros); setPagina(1) }} activo={Boolean(filtros.desde || filtros.hasta || filtros.origen)}
        filtros={<div className="grid gap-3 sm:grid-cols-3">
          <Field label="Fecha de emisión desde" htmlFor="compras-desde">
            <DateInput id="compras-desde" className={controlClassName + ' w-full min-w-0'}
              max={filtros.hasta || undefined} value={filtros.desde} onChange={e => filtrar('desde', e.target.value)} />
          </Field>
          <Field label="Fecha de emisión hasta" htmlFor="compras-hasta">
            <DateInput id="compras-hasta" className={controlClassName + ' w-full min-w-0'}
              min={filtros.desde || undefined} value={filtros.hasta} onChange={e => filtrar('hasta', e.target.value)} />
          </Field>
          <Field label="Origen" htmlFor="compras-origen">
            <SelectInput id="compras-origen" className={controlClassName + ' w-full min-w-0'} value={filtros.origen}
              onChange={e => filtrar('origen', e.target.value)}>
              <option value="">Todos</option><option value="json">JSON</option><option value="manual">Captura manual</option>
            </SelectInput>
          </Field>
        </div>} />
      {!lista.consultando && lista.error ? <ErrorState message="No pudimos consultar el registro de compras." onRetry={lista.recargar} />
        : !datos ? <LoadingState label="Cargando compras…" /> : <>
          <ListadoRegistros etiqueta="Compras registradas" total={datos.total} actualizando={lista.consultando}
            encabezados={['Documento', 'Proveedor', 'Fecha, total y origen', 'Recepción']}
            vacio={<EmptyState title={Object.values(filtros).some(Boolean) ? 'No encontramos compras con esos filtros.' : 'Todavía no hay compras registradas.'}
              description={Object.values(filtros).some(Boolean) ? 'Ajusta la búsqueda o limpia los filtros.' : 'Carga un JSON o captura los datos de una factura.'}
              icon={<FileIcon className="size-6 text-slate" />} />}
            filas={datos.items.map(c => ({
              id: c.id, codigo: <><span className="block font-medium text-navy">{c.numeroDocumento}</span>
                <span>{c.origen === 'json' ? 'DTE-' + c.tipo : c.tipo}</span></>,
              titulo: c.proveedor,
              datos: <div className="space-y-1"><p>{fechaCompra(c.fechaEmision)}</p>
                <p className="font-semibold"><Money value={c.totalExacto ?? c.total} moneda={c.moneda} /></p>
                <OrigenCompra manual={c.origen === 'manual'} /></div>,
              estado: <RecepcionCompra estado={c.estadoRecepcion} />,
              abrir: () => ver(c.id),
              acciones: <Button size="sm" variant="secondary" aria-label={'Ver compra ' + c.numeroDocumento}
                onClick={() => ver(c.id)}>Ver compra</Button>,
            }))} />
          {datos.total > 0 && <nav aria-label="Páginas de compras">
            <Pagination page={datos.page} pageSize={datos.pageSize} total={datos.total} onPageChange={setPagina}
              onPageSizeChange={valor => { setTamano(valor); setPagina(1) }} />
          </nav>}
        </>}
    </section>
    {captura && <div hidden={detalle !== undefined}>
      {captura === 'json' ? <CargaCompraJson volver={volver} verCompra={ver} /> : <CompraManual volver={volver} verCompra={ver} />}
    </div>}
    {detalle !== undefined && !enRecepcion && <DetalleCompra key={detalle} id={detalle} recibir={recibir} verCuenta={verCuenta} alEditar={lista.recargar} volver={() => {
      setDetalle(undefined)
      requestAnimationFrame(() => (retorno.current ?? titulo.current)?.focus())
    }} />}
  </div>
}
