import { useEffect, useRef, type ComponentType, type ReactNode, type SVGProps } from 'react'
import type { AccesoCuenta } from '../../infrastructure/http/empresas'
import { Badge } from '@/presentation/shadcn/ui/badge'
import { ActionCard, type ActionCardTone } from '../ui/ActionCard'
import { iconos, puedeVerModulo, type Destino, type VistaModulo } from './navegacion'
import { PageHeader } from '../ui/Layout'
import { EmptyState } from '../ui/States'
import './MainMenu.css'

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
    Icono: iconos.ventas,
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

/** Estado de las operaciones que aún no existen: texto visible, no solo apariencia gris (WCAG 1.4.1). */
const etiquetaProximamente = 'Próximamente'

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
  acceso: AccesoCuenta; onSelect: (destino: Destino) => void; enfocarModulo?: VistaModulo
}) {
  const navegacion = useFocoMenu(enfocarModulo)

  const visibles: Modulo[] = acceso.soloRevisionPresupuestos
    ? (acceso.presupuestos ? [{ ...presupuestos, id: 'presupuestos', descripcion: 'Revisa las versiones enviadas.' }] : [])
    : [empresas, ...modulos].filter(modulo => puedeVerModulo(modulo.id, acceso))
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
    <div className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-10 pt-7 sm:px-6 sm:pb-14 sm:pt-10 lg:px-8">
      <div className="menu-masthead">
        <div className="menu-masthead-copy">
          <PageHeader eyebrow="Inicio" title="Menú principal" size="display" />
        </div>
        {acceso.empresa ? (
          <dl className="menu-masthead-meta" aria-label="Datos de la cuenta">
            <div className="menu-masthead-meta-row">
              <dt>Empresa</dt>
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
                  onSelect={() => onSelect({ vista: modulo.id })} />)}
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
                {administracion.map(modulo => <TarjetaModulo key={modulo.id} modulo={modulo} appearance="shadcn" onSelect={() => onSelect({ vista: modulo.id })} />)}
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
    <MenuGrupo titulo="Ventas" enfocar={enfocar}>
      <div className={cuadricula}>
        <TarjetaModulo modulo={clientes} onSelect={abrirClientes} />
        {abrirPresupuestos && <TarjetaModulo modulo={presupuestos} onSelect={abrirPresupuestos} />}
      </div>
    </MenuGrupo>
  )
}

const accesosCompras: (DatosTarjeta & { id: VistaCompras })[] = [
  { id: 'proveedores', titulo: 'Proveedores', descripcion: 'Consulta y registra proveedores de tu empresa.', Icono: iconos.proveedores, tone: 'sky' },
  { id: 'registroCompras', titulo: 'Registro de compras', descripcion: 'Registra compras con JSON o mediante captura manual.', Icono: iconos.registroCompras, tone: 'sky' },
]

const otrasOperacionesCompras: DatosTarjeta[] = [
  { id: 'ordenesCompra', titulo: 'Órdenes de compra', Icono: iconos.ordenesCompra },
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
  { id: 'productos', titulo: 'Productos', descripcion: 'Registra productos y su clasificación fiscal.', Icono: iconos.productos, tone: 'warn' },
  { id: 'bodegas', titulo: 'Bodegas y estantes', descripcion: 'Administra las ubicaciones de inventario.', Icono: iconos.bodegas, tone: 'warn' },
]

const operacionesBodega: (DatosTarjeta & { id: VistaBodega })[] = [
  { id: 'ingresos', titulo: 'Ingresos', descripcion: 'Registra la recepción física de productos.', Icono: iconos.ingresos, tone: 'warn' },
  { id: 'inventario', titulo: 'Existencias', descripcion: 'Consulta la cantidad disponible por producto y estante.', Icono: iconos.inventario, tone: 'warn' },
  { id: 'salidaInterna', titulo: 'Salida por uso interno', descripcion: 'Registra un vale para un equipo y una orden de trabajo.', Icono: iconos.salidaInterna, tone: 'warn' },
  { id: 'kardex', titulo: 'Kardex', descripcion: 'Consulta el historial de movimientos y saldos.', Icono: iconos.kardex, tone: 'warn' },
]

const otrasOperacionesBodega: DatosTarjeta[] = [
  { id: 'traslados', titulo: 'Traslados', Icono: iconos.traslados },
  { id: 'devoluciones', titulo: 'Devoluciones', Icono: iconos.devoluciones },
  { id: 'conteosAjustes', titulo: 'Conteos y ajustes', Icono: iconos.conteosAjustes },
]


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
              <ActionCard key={id} title={titulo} Icon={Icono} className="bg-surface-soft! shadow-none!"
                badge={<Badge variant="outline">{etiquetaProximamente}</Badge>} />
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
