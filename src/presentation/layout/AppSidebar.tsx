import { Home } from 'lucide-react'
import type { AccesoCuenta } from '../../infrastructure/http/empresas'
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, useSidebar,
} from '@/presentation/shadcn/ui/sidebar'
import { ShieldIcon } from '../ui/Icons'
import { seccionesNavegacion, type Destino, type PestanaCobros, type Vista } from './navegacion'

/** Barra lateral de navegación: colapsable a iconos en escritorio y panel (Sheet) en celular. */
export function AppSidebar({ acceso, vista, pestana, onNavigate }: {
  acceso: AccesoCuenta
  vista: Vista
  pestana: PestanaCobros
  onNavigate: (destino: Destino) => void
}) {
  const { isMobile, setOpenMobile } = useSidebar()
  const secciones = seccionesNavegacion(acceso)
  const ir = (destino: Destino) => {
    onNavigate(destino)
    if (isMobile) setOpenMobile(false)
  }
  const moduloActivo = (modulo: string, hijos?: { destino: Destino }[]) =>
    Boolean(hijos?.some(({ destino }) => esActual(destino))) || modulo === vista
  const esActual = (destino: Destino) =>
    destino.vista === vista && (destino.vista !== 'cobros' || destino.pestana === pestana)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div className="flex min-h-11 items-center gap-3 overflow-hidden px-1">
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-ink text-white">
            <ShieldIcon className="size-5" />
          </span>
          <div className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
            <p className="font-display text-[15px] font-semibold tracking-[-0.015em] text-brand-ink">
              INNOVASAL <span className="text-accent-foreground">Finanzas</span>
            </p>
            {acceso.empresa ? (
              <p className="truncate text-xs text-muted-foreground" title={acceso.empresa.razonSocial}>
                {acceso.empresa.razonSocial}
                {acceso.empresa.nit ? <span className="block tabular-nums">NIT {acceso.empresa.nit}</span> : null}
              </p>
            ) : null}
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Navegación principal" className="flex flex-col gap-2">
          <SidebarGroup>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Inicio" isActive={vista === 'inicio'} aria-current={vista === 'inicio' ? 'page' : undefined}
                  onClick={() => ir({ vista: 'inicio' })}>
                  <Home aria-hidden="true" />
                  <span>Inicio</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
          {secciones.map(seccion => (
            <SidebarGroup key={seccion.id} aria-labelledby={`nav-${seccion.id}`}>
              <SidebarGroupLabel id={`nav-${seccion.id}`}>{seccion.titulo}</SidebarGroupLabel>
              <SidebarMenu>
                {seccion.items.map(item => {
                  const activo = moduloActivo(item.modulo, item.hijos)
                  const enHijo = Boolean(item.hijos?.some(({ destino }) => esActual(destino)))
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton tooltip={item.titulo} isActive={activo}
                        aria-current={activo && !enHijo ? 'page' : undefined}
                        onClick={() => ir(item.destino)}>
                        <item.Icono aria-hidden="true" />
                        <span>{item.titulo}</span>
                      </SidebarMenuButton>
                      {activo && item.hijos ? (
                        <SidebarMenuSub>
                          {item.hijos.map(hijo => {
                            const actual = esActual(hijo.destino)
                            return (
                              <SidebarMenuSubItem key={hijo.id}>
                                <SidebarMenuSubButton isActive={actual} aria-current={actual ? 'page' : undefined}
                                  onClick={() => ir(hijo.destino)}>
                                  <span>{hijo.titulo}</span>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            )
                          })}
                        </SidebarMenuSub>
                      ) : null}
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
    </Sidebar>
  )
}
