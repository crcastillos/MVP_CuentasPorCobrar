import type { ComponentType, ReactNode, SVGProps } from 'react'
import type { AccesoCuenta } from '../../infrastructure/http/empresas'
import { CartIcon, CashIcon, ChevronRightIcon, FileIcon, FolderIcon, GearIcon, ReporteVentaIcon, ResumenGeneralIcon, ShieldIcon, UploadIcon } from '../ui/Icons'
import { PageHeader } from '../ui/Layout'

type VistaModulo = 'ventas' | 'cobros' | 'configuraciones' | 'empresas' | 'compras' | 'bodega' | 'presupuestos'
type VistaCompras = 'proveedores' | 'registroCompras'
type VistaBodega = 'productos' | 'bodegas' | 'inventario' | 'ingresos' | 'kardex'

interface DatosTarjeta {
  id: string
  titulo: string
  descripcion?: string
  Icono: ComponentType<SVGProps<SVGSVGElement>>
  acento: 'navy' | 'sky' | 'neutral'
}

type Modulo = DatosTarjeta & { id: VistaModulo }

const modulos: Modulo[] = [
  {
    id: 'ventas',
    titulo: 'Ventas',
    descripcion: 'Clientes y presupuestos.',
    Icono: ReporteVentaIcon,
    acento: 'sky',
  },
  {
    id: 'cobros',
    titulo: 'Cuentas por cobrar',
    descripcion: 'Registra DTE, consulta saldos, cobros, retenciones, notas de crédito y genera reportes.',
    Icono: CashIcon,
    acento: 'navy',
  },
  {
    id: 'compras',
    titulo: 'Compras',
    descripcion: 'Proveedores, órdenes de compra y registro de compras.',
    Icono: CartIcon,
    acento: 'neutral',
  },
  {
    id: 'bodega',
    titulo: 'Bodega',
    descripcion: 'Productos, ubicaciones y control de inventario.',
    Icono: FolderIcon,
    acento: 'sky',
  },
  {
    id: 'configuraciones',
    titulo: 'Configuraciones',
    descripcion: 'Administra formas de pago, instituciones bancarias y catálogos maestros.',
    Icono: GearIcon,
    acento: 'sky',
  },
]

const empresas: Modulo = {
  id: 'empresas',
  titulo: 'Administración INNOVASAL',
  descripcion: 'Registra empresas y asigna su primera cuenta administradora.',
  Icono: ShieldIcon,
  acento: 'navy',
}

const acentosIcono: Record<DatosTarjeta['acento'], string> = {
  navy: 'bg-navy/8 text-navy',
  sky: 'bg-sky-soft text-sky-deep',
  neutral: 'bg-surface-muted text-slate',
}

const acentosEnlace: Record<DatosTarjeta['acento'], string> = {
  navy: 'text-navy',
  sky: 'text-link',
  neutral: 'text-slate',
}

const cuadricula = 'grid gap-3 sm:grid-cols-2 xl:grid-cols-4'

export function MainMenu({ acceso, onSelect }: { acceso: AccesoCuenta; onSelect: (vista: VistaModulo) => void }) {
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
  const descripcion = acceso.empresa
    ? acceso.empresa.nit ? `NIT ${acceso.empresa.nit}` : undefined
    : 'Selecciona un módulo para comenzar a trabajar.'
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Menú principal"
        title={acceso.empresa?.razonSocial ?? '¿Qué deseas gestionar hoy?'}
        description={visibles.length || acceso.empresa ? descripcion : 'Esta cuenta no tiene módulos disponibles.'}
      />
      <div className={cuadricula}>
        {visibles.map(modulo => <TarjetaModulo key={modulo.id} modulo={modulo} onSelect={() => onSelect(modulo.id)} />)}
      </div>
    </main>
  )
}

const clientes: DatosTarjeta = {
  id: 'clientes',
  titulo: 'Clientes',
  descripcion: 'Consulta y administra las fichas de clientes.',
  Icono: ResumenGeneralIcon,
  acento: 'sky',
}

const presupuestos: DatosTarjeta = {
  id: 'presupuestos',
  titulo: 'Presupuestos',
  Icono: FileIcon,
  acento: 'neutral',
}

export function MenuVentas({ abrirClientes, abrirPresupuestos }: { abrirClientes: () => void; abrirPresupuestos?: () => void }) {
  return (
    <MenuGrupo titulo="Ventas">
      <TarjetaModulo modulo={clientes} onSelect={abrirClientes} />
      <TarjetaModulo modulo={presupuestos} onSelect={abrirPresupuestos} />
    </MenuGrupo>
  )
}

const accesosCompras: (DatosTarjeta & { id: VistaCompras })[] = [
  { id: 'proveedores', titulo: 'Proveedores', descripcion: 'Consulta y registra proveedores de tu empresa.', Icono: ResumenGeneralIcon, acento: 'sky' },
  { id: 'registroCompras', titulo: 'Registro de compras', descripcion: 'Registra DTE de compra y consulta el detalle del registro.', Icono: FileIcon, acento: 'navy' },
]

const ordenesCompra: DatosTarjeta = { id: 'ordenesCompra', titulo: 'Órdenes de compra', Icono: CartIcon, acento: 'neutral' }

export function MenuCompras({ onSelect }: { onSelect: (vista: VistaCompras) => void }) {
  return (
    <MenuGrupo titulo="Compras">
      {accesosCompras.map(modulo => <TarjetaModulo key={modulo.id} modulo={modulo} onSelect={() => onSelect(modulo.id)} />)}
      <TarjetaModulo modulo={ordenesCompra} />
    </MenuGrupo>
  )
}

const accesosBodega: (DatosTarjeta & { id: VistaBodega })[] = [
  { id: 'productos', titulo: 'Productos', descripcion: 'Registra productos y su clasificación fiscal.', Icono: ResumenGeneralIcon, acento: 'sky' },
  { id: 'bodegas', titulo: 'Bodegas y estantes', descripcion: 'Administra bodegas y sus estantes.', Icono: FolderIcon, acento: 'sky' },
  { id: 'inventario', titulo: 'Existencias', descripcion: 'Consulta saldos por producto y estante.', Icono: ResumenGeneralIcon, acento: 'navy' },
  { id: 'ingresos', titulo: 'Ingresos', descripcion: 'Registra recepciones de productos.', Icono: UploadIcon, acento: 'navy' },
  { id: 'kardex', titulo: 'Kardex', descripcion: 'Consulta entradas y saldos por producto y ubicación.', Icono: FileIcon, acento: 'navy' },
]

const operacionesBodega: DatosTarjeta[] = [
  { id: 'traslados', titulo: 'Traslados', Icono: FolderIcon, acento: 'neutral' },
  { id: 'devoluciones', titulo: 'Devoluciones', Icono: CartIcon, acento: 'neutral' },
  { id: 'conteosAjustes', titulo: 'Conteos y ajustes', Icono: ResumenGeneralIcon, acento: 'neutral' },
]

export function MenuBodega({ onSelect }: { onSelect: (vista: VistaBodega) => void }) {
  return (
    <MenuGrupo titulo="Bodega">
      {accesosBodega.map(modulo => <TarjetaModulo key={modulo.id} modulo={modulo} onSelect={() => onSelect(modulo.id)} />)}
      {operacionesBodega.map(modulo => <TarjetaModulo key={modulo.id} modulo={modulo} />)}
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

function MenuGrupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <PageHeader title={titulo} />
      <div className={cuadricula}>{children}</div>
    </section>
  )
}

function TarjetaModulo({ modulo, onSelect }: { modulo: DatosTarjeta; onSelect?: () => void }) {
  const { Icono } = modulo
  const tituloId = `menu-modulo-${modulo.id}-titulo`
  const descripcionId = `menu-modulo-${modulo.id}-descripcion`
  const base = 'flex h-full items-center justify-between gap-4 rounded-2xl border border-line bg-white p-5 text-left shadow-[0_18px_45px_-32px_rgba(15,47,99,0.45)]'
  const contenido = <>
    <span className="min-w-0 flex-1">
      <span id={tituloId} className="block font-display text-[16px] font-semibold leading-tight text-navy">
        {modulo.titulo}
      </span>
      {modulo.descripcion && <span id={descripcionId} className="mt-1.5 block text-[12px] leading-relaxed text-slate">
        {modulo.descripcion}
      </span>}
      {onSelect && <span className={`mt-3 inline-flex items-center gap-1 text-[12px] font-medium ${acentosEnlace[modulo.acento]} group-hover:underline`}>
        Entrar <ChevronRightIcon className="h-3.5 w-3.5" />
      </span>}
    </span>
    <span aria-hidden="true" className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${acentosIcono[modulo.acento]}`}>
      <Icono className="h-6 w-6" />
    </span>
  </>

  return onSelect ? (
    <button type="button" aria-labelledby={tituloId} aria-describedby={modulo.descripcion ? descripcionId : undefined} onClick={onSelect}
      className={`group ${base} transition-colors hover:border-navy/40 hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-navy`}>
      {contenido}
    </button>
  ) : (
    <article aria-labelledby={tituloId} className={base}>{contenido}</article>
  )
}
