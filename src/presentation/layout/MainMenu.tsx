import { useEffect, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from 'react'
import type { AccesoCuenta } from '../../infrastructure/http/empresas'
import { ActionCard, type ActionCardTone } from '../ui/ActionCard'
import { ChevronRight, ScanLine } from 'lucide-react'
import { Button } from '@/presentation/shadcn/ui/button'
import { Card } from '@/presentation/shadcn/ui/card'
import { iconos, puedeVerModulo, seccionesNavegacion, type Destino, type ItemNavegacion, type VistaModulo } from './navegacion'
import { listarPresupuestos } from '../../infrastructure/http/presupuestos'
import { listDocuments } from '../../infrastructure/http/dte'
import { formatMoney } from '../../shared/format'
import { PageHeader } from '../ui/Layout'
import { EmptyState } from '../ui/States'
import './MainMenu.css'

type VistaCompras = 'proveedores' | 'registroCompras' | 'cuentasPorPagar'
type VistaBodega = 'productos' | 'bodegas' | 'inventario' | 'ingresos' | 'kardex' | 'salidaInterna' | 'despachos' | 'devoluciones' | 'conteosAjustes'

interface DatosTarjeta {
  id: string
  titulo: string
  descripcion?: string
  Icono: ComponentType<SVGProps<SVGSVGElement>>
  tone?: ActionCardTone
}

type Modulo = DatosTarjeta & { id: VistaModulo }

const modulos: Modulo[] = [
  {
    id: 'ventas',
    titulo: 'Ventas',
    descripcion: 'Clientes y presupuestos.',
    Icono: iconos.ventas,
    tone: 'teal',
  },
  {
    id: 'facturacion',
    titulo: 'Facturación',
    descripcion: 'Factura presupuestos aprobados.',
    Icono: iconos.facturacion,
    tone: 'teal',
  },
  {
    id: 'cobros',
    titulo: 'Cuentas por cobrar',
    descripcion: 'Consulta saldos y registra cobros.',
    Icono: iconos.cobros,
    tone: 'success',
  },
  {
    id: 'compras',
    titulo: 'Compras',
    descripcion: 'Registro de compras y proveedores.',
    Icono: iconos.compras,
    tone: 'sky',
  },
  {
    id: 'cuentasPorPagar',
    titulo: 'Cuentas por pagar',
    descripcion: 'Consulta obligaciones y registra pagos a proveedores.',
    Icono: iconos.cuentasPorPagar,
    tone: 'teal',
  },
  {
    id: 'bodega',
    titulo: 'Bodega',
    descripcion: 'Productos, ubicaciones e inventario.',
    Icono: iconos.bodega,
    tone: 'warn',
  },
  {
    id: 'configuraciones',
    titulo: 'Configuraciones',
    descripcion: 'Formas de pago, bancos y catálogos maestros.',
    Icono: iconos.configuraciones,
    tone: 'neutral',
  },
]

const empresas: Modulo = {
  id: 'empresas',
  titulo: 'Administración INNOVASAL',
  descripcion: 'Registra empresas y asigna su primera cuenta administradora.',
  Icono: iconos.empresas,
  tone: 'navy',
}

const cuadricula = 'grid gap-3 sm:grid-cols-2 sm:auto-rows-fr sm:gap-4'

function useFocoMenu(enfocar?: string) {
  const navegacion = useRef<HTMLElement>(null)
  useEffect(() => {
    if (enfocar) {
      navegacion.current?.querySelector<HTMLButtonElement>(`[data-modulo-menu="${enfocar}"] button`)?.focus()
    }
  }, [enfocar])
  return navegacion
}

const iconoTono: Record<string, string> = {
  ventas: 'bg-(--acento) text-white',
  facturacion: 'bg-(--acento) text-white',
  cobros: 'bg-(--acento) text-white',
  compras: 'bg-(--acento) text-white',
  cuentasPorPagar: 'bg-(--acento) text-white',
  bodega: 'bg-(--acento) text-white',
  presupuestos: 'bg-menu-azul/10 text-menu-azul',
  empresas: 'bg-menu-azul text-white',
  configuraciones: 'bg-menu-niebla text-menu-tinta',
}

/** Color del acceso rápido principal: el del módulo al que pertenece. */
const colorRapido: Record<string, string> = { leer: '#047857', presupuestos: '#1d4ed8', registroCompras: '#a34a07' }

/** Accesos rápidos: solo destinos reales y solo los que el perfil puede abrir. */
function accesosRapidos(acceso: AccesoCuenta): { id: string; titulo: string; Icono: ComponentType<SVGProps<SVGSVGElement>>; destino: Destino }[] {
  const lista: { id: string; titulo: string; Icono: ComponentType<SVGProps<SVGSVGElement>>; destino: Destino; ok: boolean }[] = [
    { id: 'leer', titulo: 'Leer DTE', Icono: ScanLine, destino: { vista: 'cobros', pestana: 'leer' }, ok: puedeVerModulo('cobros', acceso) },
    { id: 'presupuestos', titulo: 'Presupuestos', Icono: iconos.presupuestos, destino: { vista: 'presupuestos' }, ok: puedeVerModulo('presupuestos', acceso) },
    { id: 'registroCompras', titulo: 'Registro de compras', Icono: iconos.registroCompras, destino: { vista: 'registroCompras' }, ok: puedeVerModulo('compras', acceso) },
  ]
  return lista.filter(item => item.ok)
}

function saludoDelDia(ahora: Date) {
  const hora = ahora.getHours()
  return hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches'
}

function fechaLarga(ahora: Date) {
  const texto = ahora.toLocaleDateString('es-SV', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

type Metrica = { etiqueta: string; valor: string; alerta?: boolean }

/** Presupuestos en revisión de la empresa. Usa el listado existente (conteos por estado); si falla, la tarjeta se muestra sin dato. */
function usePresupuestosEnRevision(habilitado: boolean): Metrica[] | undefined {
  const [cantidad, setCantidad] = useState<number>()
  useEffect(() => {
    if (!habilitado) return
    const control = new AbortController()
    listarPresupuestos(1, 1, '', '', control.signal)
      .then(r => setCantidad(r.conteos?.enRevision))
      .catch(() => setCantidad(undefined))
    return () => control.abort()
  }, [habilitado])
  return cantidad === undefined ? undefined : [{ etiqueta: 'Presupuestos en revisión', valor: String(cantidad) }]
}

/** Saldo vencido de cartera. Sale del resumen del listado de DTE: una fila por moneda y ambiente, sin mezclarlos. Si falla, la tarjeta se muestra sin dato. */
function useSaldoVencido(habilitado: boolean): Metrica[] | undefined {
  const [metricas, setMetricas] = useState<Metrica[]>()
  useEffect(() => {
    if (!habilitado) return
    const control = new AbortController()
    listDocuments({ page: 1, pageSize: 1, incluirResumen: true }, control.signal)
      .then(r => setMetricas(r.resumen?.totales.map(total => ({
        etiqueta: `Saldo vencido${total.ambiente === '00' ? ' (pruebas)' : ''}`,
        valor: formatMoney(total.saldoVencido, total.moneda),
        alerta: total.saldoVencido > 0,
      }))))
      .catch(() => setMetricas(undefined))
    return () => control.abort()
  }, [habilitado])
  return metricas?.length ? metricas : undefined
}

function TarjetaPanel({ item, onSelect, metrica, repetidos = [] }: {
  item: ItemNavegacion; onSelect: (destino: Destino) => void; metrica?: Metrica[]; repetidos?: Destino[]
}) {
  const modulo = [empresas, ...modulos, presupuestos].find(m => m.id === item.modulo)
  const titulo = item.id === 'bodega' ? 'Inventario' : item.titulo
  const todosLosHijos = item.id === 'facturacion'
    ? [
      { id: 'por-facturar', titulo: 'Presupuestos por facturar', destino: item.destino },
    ]
    : item.hijos ?? []
  // Un destino aparece una sola vez: no se repite el que ya está en Accesos rápidos ni la tarjeta de otro módulo.
  const hijos = todosLosHijos.filter(hijo => hijo.destino.vista !== 'cuentasPorPagar'
    && !repetidos.some(destino => JSON.stringify(destino) === JSON.stringify(hijo.destino)))
  const Icono = item.Icono
  return (
    <div data-modulo-menu={item.id} className="min-w-0">
      <Card className="menu-tarjeta group h-full gap-0 bg-white border-menu-filete py-0 shadow-xs">
        <h3 className="m-0 text-base font-normal">
        <Button unstyled type="button" onClick={() => onSelect(item.destino)}
          aria-label={`Abrir ${titulo}`} aria-describedby={modulo?.descripcion ? `menu-desc-${item.id}` : undefined}
          className="flex w-full items-start gap-3 rounded-t-[1.75rem] p-5 text-left focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-menu-azul">
          <span aria-hidden="true" className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${iconoTono[item.id] ?? iconoTono.configuraciones}`}>
            <Icono className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold leading-tight text-menu-tinta">{titulo}</span>
            {modulo?.descripcion ? <span id={`menu-desc-${item.id}`} className="mt-1 block text-sm leading-snug text-menu-gris">{modulo.descripcion}</span> : null}
          </span>
          <ChevronRight aria-hidden="true" className="menu-flecha mt-1 h-4 w-4 shrink-0 text-(--acento,var(--color-menu-azul))" />
        </Button>
        </h3>
        {metrica?.map(dato => (
          <p key={dato.etiqueta} className="menu-metrica mx-4 mb-3 flex items-baseline justify-between gap-2 rounded-xl px-3 py-2">
            <span className="text-xs text-menu-gris">{dato.etiqueta}</span>
            <strong className={`text-lg font-bold tabular-nums ${dato.alerta ? 'text-[#9a3412]' : 'text-(--acento)'}`}>{dato.valor}</strong>
          </p>
        ))}
        {hijos.length > 0 ? (
          <ul aria-label={`Accesos de ${titulo}`} className="flex flex-wrap gap-2 border-t border-menu-filete px-4 py-3">
            {hijos.map(hijo => (
              <li key={hijo.id}>
                <Button type="button" variant="outline" size="sm" onClick={() => onSelect(hijo.destino)}
                  className="menu-enlace h-8 rounded-full border-menu-filete px-3 text-[13px] font-medium text-menu-tinta">
                  {hijo.titulo}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>
    </div>
  )
}

export function MainMenu({ acceso, onSelect, enfocarModulo }: {
  acceso: AccesoCuenta; onSelect: (destino: Destino) => void; enfocarModulo?: VistaModulo
}) {
  const navegacion = useFocoMenu(enfocarModulo)
  const secciones = seccionesNavegacion(acceso)
  const operacion = secciones.find(seccion => seccion.id === 'operacion')?.items ?? []
  const administracion = secciones.find(seccion => seccion.id === 'administracion')?.items ?? []
  const rapidos = acceso.soloRevisionPresupuestos ? [] : accesosRapidos(acceso)
  const ahora = new Date()
  const saldoVencido = useSaldoVencido(!acceso.soloRevisionPresupuestos && puedeVerModulo('cobros', acceso))
  const presupuestosEnRevision = usePresupuestosEnRevision(!acceso.soloRevisionPresupuestos && puedeVerModulo('presupuestos', acceso))

  return (
    <div className="menu-a mx-auto w-full max-w-[1200px] flex-1 px-4 pb-10 pt-6 sm:px-6 sm:pt-8 lg:px-8">
      <div className="menu-saludo mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 rounded-2xl border border-menu-filete px-5 pt-5 pb-1 sm:px-6">
        <PageHeader eyebrow={`Inicio · ${fechaLarga(ahora)}`} title={saludoDelDia(ahora)} description="¿Qué vas a registrar hoy?" />
        {acceso.empresa ? (
          <dl className="menu-meta mb-5 flex flex-wrap gap-x-5 gap-y-1 text-[13px]" aria-label="Datos de la cuenta">
            <div className="flex gap-1.5"><dt className="text-menu-gris">Empresa</dt><dd className="font-semibold text-menu-tinta">{acceso.empresa.razonSocial}</dd></div>
            {acceso.empresa.nit ? <div className="flex gap-1.5"><dt className="text-menu-gris">NIT</dt><dd className="font-semibold tabular-nums text-menu-tinta">{acceso.empresa.nit}</dd></div> : null}
          </dl>
        ) : null}
      </div>
      {operacion.length + administracion.length > 0 ? (
        <nav ref={navegacion} aria-label="Módulos del menú principal" className="space-y-7">
          {rapidos.length > 0 && (
            <section aria-labelledby="menu-rapidos" className="space-y-3">
              <h2 id="menu-rapidos" className="menu-seccion">Accesos rápidos</h2>
              <ul className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
                {rapidos.map((item, indice) => (
                  <li key={item.id} className={indice === 0 ? 'col-span-3 sm:col-auto' : undefined}
                    style={indice === 0 ? { '--acento-rapido': colorRapido[item.id] } as React.CSSProperties : undefined}>
                    <Button type="button" variant={indice === 0 ? 'default' : 'outline'} onClick={() => onSelect(item.destino)}
                      className={indice === 0 ? 'menu-rapido-principal h-12 w-full gap-2 rounded-full px-5 font-semibold sm:h-10 sm:w-auto' : 'menu-rapido h-auto min-h-14 w-full flex-col gap-1 whitespace-normal rounded-2xl border-menu-filete px-2 py-2 text-center text-xs leading-tight text-menu-tinta sm:h-10 sm:min-h-0 sm:w-auto sm:flex-row sm:gap-2 sm:rounded-full sm:px-4 sm:text-sm'}>
                      <item.Icono aria-hidden="true" className="h-4 w-4" />{item.titulo}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {operacion.length > 0 && (
            <section aria-labelledby="menu-trabajo" className="space-y-3">
              <h2 id="menu-trabajo" className="menu-seccion">Operación</h2>
              <div className="grid items-start gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
                {operacion.map(item => (
                  <TarjetaPanel key={item.id} item={item} onSelect={onSelect} repetidos={rapidos.map(rapido => rapido.destino)}
                    metrica={item.id === 'ventas' ? presupuestosEnRevision : item.id === 'cobros' ? saldoVencido : undefined} />
                ))}
              </div>
            </section>
          )}
          {administracion.length > 0 && (
            <section aria-labelledby="menu-administracion" className="space-y-3">
              <h2 id="menu-administracion" className="menu-seccion">Administración</h2>
              <div className="grid gap-3 md:grid-cols-2 md:gap-4">
                {administracion.map(item => <TarjetaPanel key={item.id} item={item} onSelect={onSelect} />)}
              </div>
            </section>
          )}
        </nav>
      ) : <EmptyState title="Tu cuenta aún no tiene módulos asignados." description="Pide acceso al administrador de tu empresa." />}
    </div>
  )
}

const clientes: DatosTarjeta = {
  id: 'clientes',
  titulo: 'Clientes',
  descripcion: 'Consulta y administra las fichas de clientes.',
  Icono: iconos.clientes,
  tone: 'teal',
}

const presupuestos: DatosTarjeta = {
  id: 'presupuestos',
  titulo: 'Presupuestos',
  descripcion: 'Prepara cotizaciones y da seguimiento a sus versiones.',
  Icono: iconos.presupuestos,
  tone: 'teal',
}

export function MenuVentas({ abrirClientes, abrirPresupuestos, enfocar }: {
  abrirClientes: () => void; abrirPresupuestos?: () => void; enfocar?: string
}) {
  return (
    <MenuGrupo titulo="Ventas" icono={iconos.ventas} enfocar={enfocar}>
      <div className={cuadricula}>
        <TarjetaModulo modulo={clientes} appearance="shadcn" onSelect={abrirClientes} />
        {abrirPresupuestos && <TarjetaModulo modulo={presupuestos} appearance="shadcn" onSelect={abrirPresupuestos} />}
      </div>
    </MenuGrupo>
  )
}

const accesosCompras: (DatosTarjeta & { id: VistaCompras })[] = [
  { id: 'proveedores', titulo: 'Proveedores', descripcion: 'Consulta y registra proveedores de tu empresa.', Icono: iconos.proveedores, tone: 'sky' },
  { id: 'registroCompras', titulo: 'Registro de compras', descripcion: 'Registra compras con JSON o mediante captura manual.', Icono: iconos.registroCompras, tone: 'sky' },
]

export function MenuCompras({ onSelect, enfocar, carteraEmpresa }: { onSelect: (vista: VistaCompras) => void; enfocar?: string; carteraEmpresa: boolean }) {
  return (
    <MenuGrupo titulo="Compras" enfocar={enfocar}>
      <div className={cuadricula}>
        {accesosCompras.map(modulo => <TarjetaModulo key={modulo.id} modulo={modulo} onSelect={() => onSelect(modulo.id)} />)}
        {carteraEmpresa && <TarjetaModulo modulo={{ id: 'cuentasPorPagar', titulo: 'Cuentas por pagar', descripcion: 'Consulta y revisa las obligaciones con proveedores.', Icono: iconos.cuentasPorPagar, tone: 'sky' }} onSelect={() => onSelect('cuentasPorPagar')} />}
      </div>
    </MenuGrupo>
  )
}

const catalogosBodega: (DatosTarjeta & { id: VistaBodega })[] = [
  { id: 'productos', titulo: 'Productos', descripcion: 'Registra productos y su clasificación fiscal.', Icono: iconos.productos, tone: 'sky' },
  { id: 'bodegas', titulo: 'Bodegas y estantes', descripcion: 'Administra las ubicaciones de inventario.', Icono: iconos.bodegas, tone: 'sky' },
]

const operacionesBodega: (DatosTarjeta & { id: VistaBodega })[] = [
  { id: 'conteosAjustes', titulo: 'Conteos y ajustes', descripcion: 'Consulta conteos y gestiona productos pendientes de baja o recuperación.', Icono: iconos.conteosAjustes, tone: 'sky' },
  { id: 'devoluciones', titulo: 'Devoluciones', descripcion: 'Registra y consulta devoluciones de clientes.', Icono: iconos.devoluciones, tone: 'sky' },
  { id: 'despachos', titulo: 'Despachos', descripcion: 'Registra y consulta las entregas de ventas.', Icono: iconos.despachos, tone: 'sky' },
  { id: 'ingresos', titulo: 'Ingresos', descripcion: 'Registra la recepción física de productos.', Icono: iconos.ingresos, tone: 'sky' },
  { id: 'inventario', titulo: 'Existencias', descripcion: 'Consulta la cantidad disponible por producto y estante.', Icono: iconos.inventario, tone: 'sky' },
  { id: 'salidaInterna', titulo: 'Salida por uso interno', descripcion: 'Registra un vale para un equipo y una orden de trabajo.', Icono: iconos.salidaInterna, tone: 'sky' },
  { id: 'kardex', titulo: 'Kardex', descripcion: 'Consulta el historial de movimientos y saldos.', Icono: iconos.kardex, tone: 'sky' },
]

export function MenuBodega({ onSelect, enfocar }: { onSelect: (vista: VistaBodega) => void; enfocar?: string }) {
  return (
    <MenuGrupo titulo="Inventario" enfocar={enfocar}>
      <section aria-labelledby="catalogos-bodega" className="space-y-3">
        <h2 id="catalogos-bodega" className="text-base font-semibold text-navy">Productos y ubicaciones</h2>
        <div className={cuadricula}>
          {catalogosBodega.map(modulo => <TarjetaModulo key={modulo.id} modulo={modulo} onSelect={() => onSelect(modulo.id)} />)}
        </div>
      </section>
      <section aria-labelledby="operaciones-bodega" className="space-y-3 border-t border-line pt-5">
        <h2 id="operaciones-bodega" className="text-base font-semibold text-navy">Inventario</h2>
        <div className={cuadricula + ' lg:grid-cols-3'}>
          {operacionesBodega.map(modulo => <TarjetaModulo key={modulo.id} modulo={modulo} onSelect={() => onSelect(modulo.id)} />)}
        </div>
      </section>
    </MenuGrupo>
  )
}

function MenuGrupo({ titulo, icono, enfocar, children }: {
  titulo: string; icono?: ComponentType<SVGProps<SVGSVGElement>>; enfocar?: string; children: ReactNode
}) {
  const navegacion = useFocoMenu(enfocar)
  return (
    <section className="mx-auto max-w-[1136px]">
      <PageHeader title={titulo} icon={icono} />
      <nav ref={navegacion} aria-label={'Accesos de ' + titulo} className="space-y-5">
        {children}
      </nav>
    </section>
  )
}

function TarjetaModulo({ modulo, onSelect, variant = 'horizontal', appearance }: {
  modulo: DatosTarjeta
  onSelect: () => void
  variant?: 'horizontal' | 'vertical'
  appearance?: 'shadcn'
}) {
  return (
    <div data-modulo-menu={modulo.id} className="min-w-0">
      <ActionCard title={modulo.titulo} description={modulo.descripcion} Icon={modulo.Icono}
        onClick={onSelect} tone={modulo.tone} variant={variant} appearance={appearance} className="w-full wrap-anywhere" />
    </div>
  )
}
