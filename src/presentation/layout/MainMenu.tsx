import type { ComponentType, SVGProps } from 'react'
import type { AccesoCuenta } from '../../infrastructure/http/empresas'
import { CartIcon, CashIcon, ChevronRightIcon, GearIcon, ResumenGeneralIcon, ShieldIcon } from '../ui/Icons'
import { PageHeader } from '../ui/Layout'

type VistaModulo = 'cobros' | 'configuraciones' | 'clientes' | 'empresas' | 'proveedores' | 'compras' | 'productos' | 'bodegas' | 'inventario'

interface Modulo {
  id: VistaModulo
  titulo: string
  descripcion: string
  Icono: ComponentType<SVGProps<SVGSVGElement>>
  acento: 'navy' | 'sky' | 'neutral'
}

const modulos: Modulo[] = [
  {
    id: 'clientes',
    titulo: 'Clientes',
    descripcion: 'Consulta y administra las fichas de clientes.',
    Icono: ResumenGeneralIcon,
    acento: 'sky',
  },
  {
    id: 'proveedores',
    titulo: 'Proveedores',
    descripcion: 'Consulta y registra proveedores de tu empresa.',
    Icono: ResumenGeneralIcon,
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
    descripcion: 'Registro de compras.',
    Icono: CartIcon,
    acento: 'neutral',
  },
  {
    id: 'productos',
    titulo: 'Productos',
    descripcion: 'Registra productos y su clasificación fiscal.',
    Icono: ResumenGeneralIcon,
    acento: 'sky',
  },
  {
    id: 'bodegas',
    titulo: 'Bodegas',
    descripcion: 'Administra bodegas y sus estantes.',
    Icono: ResumenGeneralIcon,
    acento: 'sky',
  },
  {
    id: 'inventario',
    titulo: 'Inventario',
    descripcion: 'Registra ingresos y consulta existencias.',
    Icono: ResumenGeneralIcon,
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

const acentosIcono: Record<Modulo['acento'], string> = {
  navy: 'bg-navy/8 text-navy',
  sky: 'bg-sky-soft text-sky-deep',
  neutral: 'bg-surface-muted text-slate',
}

const acentosEnlace: Record<Modulo['acento'], string> = {
  navy: 'text-navy',
  sky: 'text-link',
  neutral: 'text-slate',
}

export function MainMenu({ acceso, onSelect }: { acceso: AccesoCuenta; onSelect: (vista: VistaModulo) => void }) {
  const visibles = [empresas, ...modulos].filter(modulo => {
    switch (modulo.id) {
      case 'empresas': return acceso.administracionInnovasal
      case 'configuraciones': return acceso.configuraciones
      case 'compras':
      case 'productos':
      case 'bodegas':
      case 'inventario':
      case 'proveedores': return Boolean(acceso.empresa)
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
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {visibles.map((modulo) => {
          const Icono = modulo.Icono
          return (
            <button
              key={modulo.id}
              type="button"
              aria-label={modulo.titulo}
              aria-describedby={`menu-modulo-${modulo.id}-descripcion`}
              onClick={() => onSelect(modulo.id)}
              className="group flex h-full items-center justify-between gap-4 rounded-2xl border border-line bg-white p-5 text-left shadow-[0_18px_45px_-32px_rgba(15,47,99,0.45)] transition-colors hover:border-navy/40 hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-navy"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[16px] font-semibold leading-tight text-navy">
                  {modulo.titulo}
                </span>
                <span
                  id={`menu-modulo-${modulo.id}-descripcion`}
                  className="mt-1.5 block text-[12px] leading-relaxed text-slate"
                >
                  {modulo.descripcion}
                </span>
                  <span className={`mt-3 inline-flex items-center gap-1 text-[12px] font-medium ${acentosEnlace[modulo.acento]} group-hover:underline`}>
                    Entrar
                    <ChevronRightIcon className="h-3.5 w-3.5" />
                  </span>
              </span>
              <span
                aria-hidden="true"
                className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${acentosIcono[modulo.acento]}`}
              >
                <Icono className="h-6 w-6" />
              </span>
            </button>
          )
        })}
      </div>
    </main>
  )
}
