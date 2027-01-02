import {
  Boxes, ClipboardCheck, ClipboardList, FileText, HandCoins, ListChecks, type LucideIcon, Package, PackageMinus, PackagePlus,
  Receipt, Rows3, Settings, ShieldCheck, ShoppingCart, Truck, Undo2, Users, Wallet, Warehouse, ArrowRightLeft,
} from 'lucide-react'
import type { AccesoCuenta } from '../../infrastructure/http/empresas'

export type Vista = 'inicio' | 'ventas' | 'facturacion' | 'cobros' | 'configuraciones' | 'clientes' | 'empresas' | 'presupuestos'
  | 'compras' | 'proveedores' | 'registroCompras' | 'cuentasPorPagar' | 'bodega' | 'productos' | 'bodegas' | 'inventario' | 'ingresos' | 'kardex' | 'salidaInterna' | 'despachos' | 'devoluciones' | 'conteosAjustes'
export type PestanaCobros = 'leer' | 'registrados' | 'reportes'
export type VistaModulo = 'ventas' | 'facturacion' | 'cobros' | 'configuraciones' | 'empresas' | 'compras' | 'bodega' | 'presupuestos' | 'cuentasPorPagar'

/** Un icono por significado en toda la aplicación (lucide, trazo de 2 px). */
export const iconos = {
  ventas: Receipt,
  facturacion: FileText,
  clientes: Users,
  presupuestos: FileText,
  cobros: HandCoins,
  compras: ShoppingCart,
  proveedores: Truck,
  registroCompras: FileText,
  cuentasPorPagar: Wallet,
  ordenesCompra: ClipboardCheck,
  bodega: Warehouse,
  productos: Package,
  bodegas: Rows3,
  ingresos: PackagePlus,
  despachos: Truck,
  inventario: Boxes,
  salidaInterna: PackageMinus,
  kardex: ClipboardList,
  traslados: ArrowRightLeft,
  devoluciones: Undo2,
  conteosAjustes: ListChecks,
  configuraciones: Settings,
  empresas: ShieldCheck,
} satisfies Record<string, LucideIcon>

export const titulosVista: Record<Exclude<Vista, 'inicio'>, string> = {
  ventas: 'Ventas',
  facturacion: 'Facturación',
  clientes: 'Clientes',
  presupuestos: 'Presupuestos',
  cobros: 'Cuentas por cobrar',
  compras: 'Compras',
  proveedores: 'Proveedores',
  registroCompras: 'Registro de compras',
  cuentasPorPagar: 'Cuentas por pagar',
  bodega: 'Inventario',
  productos: 'Productos',
  bodegas: 'Bodegas y estantes',
  ingresos: 'Ingresos',
  despachos: 'Despachos',
  devoluciones: 'Devoluciones',
  inventario: 'Existencias',
  salidaInterna: 'Salida por uso interno',
  kardex: 'Kardex',
  conteosAjustes: 'Conteos y ajustes',
  configuraciones: 'Configuraciones',
  empresas: 'Administración INNOVASAL',
}

export const titulosPestanaCobros: Record<PestanaCobros, string> = {
  registrados: 'DTE registrados',
  leer: 'Leer DTE',
  reportes: 'Reportes',
}

/** Vista de nivel superior (módulo) a la que pertenece cada vista secundaria. */
export const grupoPadre: Partial<Record<Vista, VistaModulo>> = {
  clientes: 'ventas',
  presupuestos: 'ventas',
  proveedores: 'compras',
  registroCompras: 'compras',
  cuentasPorPagar: 'compras',
  productos: 'bodega',
  bodegas: 'bodega',
  inventario: 'bodega',
  ingresos: 'bodega',
  despachos: 'bodega',
  devoluciones: 'bodega',
  kardex: 'bodega',
  salidaInterna: 'bodega',
  conteosAjustes: 'bodega',
}

export interface Destino {
  vista: Vista
  pestana?: PestanaCobros
}

export interface ItemNavegacion {
  id: string
  titulo: string
  Icono: LucideIcon
  destino: Destino
  /** Vista de módulo a la que pertenece (para marcar el módulo activo). */
  modulo: VistaModulo
  hijos?: { id: string; titulo: string; destino: Destino }[]
}

export type SeccionNavegacion = { id: 'operacion' | 'administracion'; titulo: string; items: ItemNavegacion[] }

/** Misma regla de visibilidad que usa el menú principal y la validación de `puedeAbrir` en App. */
export function puedeVerModulo(id: VistaModulo, acceso: AccesoCuenta): boolean {
  switch (id) {
    case 'empresas': return acceso.administracionInnovasal
    case 'configuraciones': return acceso.configuraciones
    case 'compras':
    case 'bodega': return Boolean(acceso.empresa)
    case 'presupuestos':
    case 'facturacion': return Boolean(acceso.empresa && acceso.carteraEmpresa)
    case 'cuentasPorPagar': return Boolean(acceso.empresa && acceso.carteraEmpresa)
    default: return acceso.legado || acceso.carteraEmpresa
  }
}

const hijo = (vista: Exclude<Vista, 'inicio'>) => ({ id: vista, titulo: titulosVista[vista], destino: { vista } })

export function seccionesNavegacion(acceso: AccesoCuenta): SeccionNavegacion[] {
  if (acceso.soloRevisionPresupuestos) {
    return acceso.presupuestos
      ? [{ id: 'operacion', titulo: 'Operación', items: [
        { id: 'presupuestos', titulo: titulosVista.presupuestos, Icono: iconos.presupuestos, modulo: 'presupuestos', destino: { vista: 'presupuestos' } },
      ] }]
      : []
  }
  const operacion: ItemNavegacion[] = []
  if (puedeVerModulo('ventas', acceso)) {
    operacion.push({
      id: 'ventas', titulo: titulosVista.ventas, Icono: iconos.ventas, modulo: 'ventas', destino: { vista: 'ventas' },
      hijos: [hijo('clientes'), ...(puedeVerModulo('presupuestos', acceso) ? [hijo('presupuestos')] : [])],
    })
  }
  if (puedeVerModulo('facturacion', acceso)) {
    operacion.push({ id: 'facturacion', titulo: titulosVista.facturacion, Icono: iconos.facturacion, modulo: 'facturacion', destino: { vista: 'facturacion' } })
  }
  if (puedeVerModulo('cobros', acceso)) {
    operacion.push({
      id: 'cobros', titulo: titulosVista.cobros, Icono: iconos.cobros, modulo: 'cobros', destino: { vista: 'cobros', pestana: 'registrados' },
      hijos: (['registrados', 'leer', 'reportes'] as const).map(pestana => ({
        id: pestana, titulo: titulosPestanaCobros[pestana], destino: { vista: 'cobros' as const, pestana },
      })),
    })
  }
  if (puedeVerModulo('compras', acceso)) {
    operacion.push({
      id: 'compras', titulo: titulosVista.compras, Icono: iconos.compras, modulo: 'compras', destino: { vista: 'compras' },
      hijos: [hijo('proveedores'), hijo('registroCompras'), ...(acceso.carteraEmpresa ? [hijo('cuentasPorPagar')] : [])],
    })
  }
  if (puedeVerModulo('cuentasPorPagar', acceso)) {
    operacion.push({ id: 'cuentasPorPagar', titulo: titulosVista.cuentasPorPagar, Icono: iconos.cuentasPorPagar,
      modulo: 'cuentasPorPagar', destino: { vista: 'cuentasPorPagar' } })
  }
  if (puedeVerModulo('bodega', acceso)) {
    operacion.push({
      id: 'bodega', titulo: titulosVista.bodega, Icono: iconos.bodega, modulo: 'bodega', destino: { vista: 'bodega' },
      hijos: [hijo('productos'), hijo('bodegas'), hijo('ingresos'), hijo('inventario'), hijo('despachos'), hijo('devoluciones'), hijo('salidaInterna'), hijo('conteosAjustes'), hijo('kardex')],
    })
  }
  const administracion: ItemNavegacion[] = []
  if (puedeVerModulo('empresas', acceso)) {
    administracion.push({ id: 'empresas', titulo: titulosVista.empresas, Icono: iconos.empresas, modulo: 'empresas', destino: { vista: 'empresas' } })
  }
  if (puedeVerModulo('configuraciones', acceso)) {
    administracion.push({ id: 'configuraciones', titulo: titulosVista.configuraciones, Icono: iconos.configuraciones, modulo: 'configuraciones', destino: { vista: 'configuraciones' } })
  }
  return [
    ...(operacion.length ? [{ id: 'operacion' as const, titulo: 'Operación', items: operacion }] : []),
    ...(administracion.length ? [{ id: 'administracion' as const, titulo: 'Administración', items: administracion }] : []),
  ]
}

export interface Miga { titulo: string; destino?: Destino }

/** Migas de pan «Inicio › Módulo › Vista». La última no lleva destino (es la página actual). */
export function migasDePan(vista: Vista, pestana: PestanaCobros, acceso?: AccesoCuenta): Miga[] {
  if (vista === 'inicio') return []
  const inicio: Miga = { titulo: 'Inicio', destino: { vista: 'inicio' } }
  if (acceso?.soloRevisionPresupuestos) return [inicio, { titulo: titulosVista.presupuestos }]
  const padre = grupoPadre[vista]
  if (padre) return [inicio, { titulo: titulosVista[padre], destino: { vista: padre } }, { titulo: titulosVista[vista] }]
  if (vista === 'cobros') {
    return [inicio, { titulo: titulosVista.cobros, destino: { vista: 'cobros', pestana: 'registrados' } }, { titulo: titulosPestanaCobros[pestana] }]
  }
  return [inicio, { titulo: titulosVista[vista] }]
}
