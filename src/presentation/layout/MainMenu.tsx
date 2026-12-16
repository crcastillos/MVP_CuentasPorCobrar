import { useEffect, useRef, type ComponentType, type ReactNode, type SVGProps } from 'react'
import type { AccesoCuenta } from '../../infrastructure/http/empresas'
import { CartIcon, CashIcon, FileIcon, FolderIcon, GearIcon, ReporteVentaIcon, ResumenGeneralIcon, ShieldIcon, UploadIcon } from '../ui/Icons'
import { ActionCard, type ActionCardTone } from '../ui/ActionCard'
import { PageHeader } from '../ui/Layout'
import { EmptyState } from '../ui/States'
import './MainMenu.css'

export type VistaModulo = 'ventas' | 'cobros' | 'configuraciones' | 'empresas' | 'compras' | 'bodega' | 'presupuestos'
type VistaCompras = 'proveedores' | 'registroCompras'
type VistaBodega = 'productos' | 'bodegas' | 'inventario' | 'ingresos' | 'kardex' | 'salidaInterna'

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
    Icono: ReporteVentaIcon,
    tone: 'teal',
  },
  {
    id: 'cobros',
    titulo: 'Cuentas por cobrar',
    descripcion: 'Consulta saldos y registra cobros.',
    Icono: CashIcon,
    tone: 'success',
  },
  {
    id: 'compras',
    titulo: 'Compras',
    descripcion: 'Registro de compras y proveedores.',
    Icono: CartIcon,
    tone: 'sky',
  },
  {
    id: 'bodega',
    titulo: 'Bodega',
    descripcion: 'Productos, ubicaciones e inventario.',
    Icono: FolderIcon,
    tone: 'warn',
  },
  {
    id: 'configuraciones',
    titulo: 'Configuraciones',
    descripcion: 'Formas de pago, bancos y catálogos maestros.',
    Icono: GearIcon,
    tone: 'neutral',
  },
]

const empresas: Modulo = {
  id: 'empresas',
  titulo: 'Administración INNOVASAL',
  descripcion: 'Registra empresas y asigna su primera cuenta administradora.',
  Icono: ShieldIcon,
  tone: 'navy',
}

const cuadricula = 'grid gap-3 sm:grid-cols-2 sm:auto-rows-fr sm:gap-4'
const cuadriculaTrabajo = 'grid gap-3 sm:grid-cols-2 sm:auto-rows-fr sm:gap-4 xl:grid-cols-4'

function useFocoMenu(enfocar?: string) {
  const navegacion = useRef<HTMLElement>(null)
  useEffect(() => {
    if (enfocar) {
      navegacion.current?.querySelector<HTMLButtonElement>(`[data-modulo-menu="${enfocar}"] button`)?.focus()
    }
  }, [enfocar])
  return navegacion
}

export function MainMenu({ acceso, onSelect, enfocarModulo }: {
  acceso: AccesoCuenta; onSelect: (vista: VistaModulo) => void; enfocarModulo?: VistaModulo
}) {
  const navegacion = useFocoMenu(enfocarModulo)

  const visibles: Modulo[] = acceso.soloRevisionPresupuestos
    ? (acceso.presupuestos ? [{ ...presupuestos, id: 'presupuestos', descripcion: 'Revisa las versiones enviadas.' }] : [])
    : [empresas, ...modulos].filter(modulo => {
    switch (modulo.id) {
      case 'empresas': return acceso.administracionInnovasal
      case 'configuraciones': return acceso.configuraciones
      case 'compras':
      case 'bodega': return Boolean(acceso.empresa)
      default: return acceso.legado || acceso.carteraEmpresa
    }
  })
  const trabajo = visibles.filter(modulo => modulo.id !== 'empresas' && modulo.id !== 'configuraciones')
  const administracion = visibles.filter(modulo => modulo.id === 'empresas' || modulo.id === 'configuraciones')
  const claseTrabajo = trabajo.length <= 1
    ? 'grid gap-3 sm:max-w-sm'
    : trabajo.length === 2
      ? 'grid gap-3 sm:grid-cols-2 sm:auto-rows-fr sm:gap-4 lg:max-w-3xl'
      : trabajo.length === 3
        ? 'grid gap-3 sm:grid-cols-2 sm:auto-rows-fr sm:gap-4 xl:grid-cols-3'
        : cuadriculaTrabajo

  return (
    <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-10 pt-7 sm:px-6 sm:pb-14 sm:pt-10 lg:px-8">
      <div className="menu-masthead">
        <div className="menu-masthead-copy">
          <PageHeader eyebrow="Inicio" title="Menú principal" size="display" />
        </div>
        {acceso.empresa ? (
          <dl className="menu-masthead-meta" aria-label="Datos de la cuenta">
            <div className="menu-masthead-meta-row">
              <dt>Titular</dt>
              <dd>{acceso.empresa.razonSocial}</dd>
            </div>
            {acceso.empresa.nit ? (
              <div className="menu-masthead-meta-row">
                <dt>NIT</dt>
                <dd className="tabular-nums">{acceso.empresa.nit}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
      </div>
      {visibles.length > 0 ? (
        <nav ref={navegacion} aria-label="Módulos del menú principal" className="space-y-8">
          {trabajo.length > 0 && (
            <section aria-labelledby="menu-trabajo" className="space-y-3">
              <div className="flex items-center gap-3">
                <h2 id="menu-trabajo" className="text-[11px] font-semibold uppercase tracking-[0.08em] text-navy-soft">Operación</h2>
                <span aria-hidden="true" className="h-px flex-1 bg-line" />
              </div>
              <div className={claseTrabajo}>
                {trabajo.map(modulo => <TarjetaModulo key={modulo.id} modulo={modulo} variant="vertical" appearance="shadcn"
                  onSelect={() => onSelect(modulo.id)} />)}
              </div>
            </section>
          )}
          {administracion.length > 0 && (
            <section aria-labelledby="menu-administracion" className="space-y-3">
              <div className="flex items-center gap-3">
                <h2 id="menu-administracion" className="text-[11px] font-semibold uppercase tracking-[0.08em] text-navy-soft">Administración</h2>
                <span aria-hidden="true" className="h-px flex-1 bg-line" />
              </div>
              <div className={cuadricula}>
                {administracion.map(modulo => <TarjetaModulo key={modulo.id} modulo={modulo} appearance="shadcn" onSelect={() => onSelect(modulo.id)} />)}
              </div>
            </section>
          )}
        </nav>
      ) : <EmptyState title="Esta cuenta no tiene módulos disponibles." />}
    </main>
  )
}

const clientes: DatosTarjeta = {
  id: 'clientes',
  titulo: 'Clientes',
  descripcion: 'Consulta y administra las fichas de clientes.',
  Icono: ResumenGeneralIcon,
  tone: 'teal',
}

const presupuestos: DatosTarjeta = {
  id: 'presupuestos',
  titulo: 'Presupuestos',
  descripcion: 'Prepara cotizaciones y da seguimiento a sus versiones.',
  Icono: FileIcon,
  tone: 'teal',
}

export function MenuVentas({ abrirClientes, abrirPresupuestos, enfocar }: {
  abrirClientes: () => void; abrirPresupuestos?: () => void; enfocar?: string
}) {
  return (
    <MenuGrupo titulo="Ventas" enfocar={enfocar}>
      <div className={cuadricula}>
        <TarjetaModulo modulo={clientes} onSelect={abrirClientes} />
        {abrirPresupuestos && <TarjetaModulo modulo={presupuestos} onSelect={abrirPresupuestos} />}
      </div>
    </MenuGrupo>
  )
}

const accesosCompras: (DatosTarjeta & { id: VistaCompras })[] = [
  { id: 'proveedores', titulo: 'Proveedores', descripcion: 'Consulta y registra proveedores de tu empresa.', Icono: ResumenGeneralIcon, tone: 'sky' },
  { id: 'registroCompras', titulo: 'Registro de compras', descripcion: 'Registra compras con JSON o mediante captura manual.', Icono: FileIcon, tone: 'sky' },
]

const otrasOperacionesCompras: DatosTarjeta[] = [
  { id: 'ordenesCompra', titulo: 'Órdenes de compra', Icono: CartIcon },
]

export function MenuCompras({ onSelect, enfocar }: { onSelect: (vista: VistaCompras) => void; enfocar?: string }) {
  return (
    <MenuGrupo titulo="Compras" enfocar={enfocar} otrasOperaciones={otrasOperacionesCompras}>
      <div className={cuadricula}>
        {accesosCompras.map(modulo => <TarjetaModulo key={modulo.id} modulo={modulo} onSelect={() => onSelect(modulo.id)} />)}
      </div>
    </MenuGrupo>
  )
}

const catalogosBodega: (DatosTarjeta & { id: VistaBodega })[] = [
  { id: 'productos', titulo: 'Productos', descripcion: 'Registra productos y su clasificación fiscal.', Icono: ResumenGeneralIcon, tone: 'warn' },
  { id: 'bodegas', titulo: 'Bodegas y estantes', descripcion: 'Administra las ubicaciones de inventario.', Icono: FolderIcon, tone: 'warn' },
]

const operacionesBodega: (DatosTarjeta & { id: VistaBodega })[] = [
  { id: 'ingresos', titulo: 'Ingresos', descripcion: 'Registra la recepción física de productos.', Icono: UploadIcon, tone: 'warn' },
  { id: 'inventario', titulo: 'Existencias', descripcion: 'Consulta la cantidad disponible por producto y estante.', Icono: ResumenGeneralIcon, tone: 'warn' },
  { id: 'salidaInterna', titulo: 'Salida por uso interno', descripcion: 'Registra un vale para un equipo y una orden de trabajo.', Icono: FileIcon, tone: 'warn' },
  { id: 'kardex', titulo: 'Kardex', descripcion: 'Consulta el historial de movimientos y saldos.', Icono: FileIcon, tone: 'warn' },
]

const otrasOperacionesBodega: DatosTarjeta[] = [
  { id: 'traslados', titulo: 'Traslados', Icono: FolderIcon },
  { id: 'devoluciones', titulo: 'Devoluciones', Icono: CartIcon },
  { id: 'conteosAjustes', titulo: 'Conteos y ajustes', Icono: ResumenGeneralIcon },
]

const accesosBodega = [...catalogosBodega, ...operacionesBodega]

export function MenuBodega({ onSelect, enfocar }: { onSelect: (vista: VistaBodega) => void; enfocar?: string }) {
  return (
    <MenuGrupo titulo="Bodega" enfocar={enfocar} otrasOperaciones={otrasOperacionesBodega}>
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

type VistaAtajo = 'clientes' | 'presupuestos' | VistaCompras | VistaBodega

export function AtajosModulo({ grupo, actual, acceso, onSelect }: {
  grupo: string; actual: string; acceso: AccesoCuenta; onSelect: (vista: VistaAtajo) => void
}) {
  if (acceso.soloRevisionPresupuestos) return null
  const opciones = grupo === 'ventas' && (acceso.legado || acceso.carteraEmpresa)
    ? [{ ...clientes, id: 'clientes' as const }, ...(acceso.empresa && acceso.carteraEmpresa
      ? [{ ...presupuestos, id: 'presupuestos' as const }] : [])]
    : grupo === 'compras' && acceso.empresa ? accesosCompras
    : grupo === 'bodega' && acceso.empresa ? accesosBodega.filter(item => item.id !== 'bodegas') : []
  if (opciones.length < 2) return null
  return <nav aria-label="Atajos del módulo" className="mb-4 flex flex-wrap gap-2 md:hidden">
    {opciones.map(({ id, titulo, Icono }) => (
      <button key={id} type="button" aria-current={id === actual ? 'page' : undefined} onClick={() => onSelect(id)}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-navy hover:bg-sky-soft focus-visible:outline-2 focus-visible:outline-navy aria-[current=page]:bg-sky-soft">
        <Icono className="size-4" aria-hidden="true" />{titulo}
      </button>
    ))}
  </nav>
}

function MenuGrupo({ titulo, enfocar, otrasOperaciones, children }: {
  titulo: string; enfocar?: string; otrasOperaciones?: DatosTarjeta[]; children: ReactNode
}) {
  const navegacion = useFocoMenu(enfocar)
  return (
    <section className="mx-auto max-w-[1136px]">
      <PageHeader title={titulo} />
      <nav ref={navegacion} aria-label={'Accesos de ' + titulo} className="space-y-5">
        {children}
      </nav>
      {otrasOperaciones && (
        <section className="mt-5 space-y-3 border-t border-line pt-5">
          <h2 className="text-base font-semibold text-navy">Otras operaciones</h2>
          <div className={cuadricula + ' lg:grid-cols-3'}>
            {otrasOperaciones.map(({ id, titulo, Icono }) => (
              <ActionCard key={id} title={titulo} Icon={Icono} className="bg-surface-soft! shadow-none!" />
            ))}
          </div>
        </section>
      )}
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
