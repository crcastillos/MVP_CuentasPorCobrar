import { ChevronRight, ChevronsLeft, ChevronsRight, Home } from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/presentation/shadcn/ui/dropdown-menu'
import type { AccesoCuenta } from '../../infrastructure/http/empresas'
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, useSidebar,
} from '@/presentation/shadcn/ui/sidebar'
import { ShieldIcon } from '../ui/Icons'
import { seccionesNavegacion, type Destino, type PestanaCobros, type Vista } from './navegacion'
import './chrome.css'

/** Barra lateral de navegación: colapsable a iconos en escritorio y panel (Sheet) en celular. */
export function AppSidebar({ acceso, vista, pestana, onNavigate }: {
  acceso: AccesoCuenta
  vista: Vista
  pestana: PestanaCobros
  onNavigate: (destino: Destino) => void
}) {
  const { isMobile, setOpenMobile, state, toggleSidebar } = useSidebar()
  const contraido = !isMobile && state === 'collapsed'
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
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center chrome-marca rounded-xl text-white">
            <ShieldIcon className="size-5" />
          </span>
          <div className={`min-w-0 leading-tight group-data-[collapsible=icon]:hidden ${isMobile ? 'pr-9' : ''}`}>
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
            <SidebarGroup key={seccion.id} aria-labelledby={`nav-${seccion.id}`}
              className="group-data-[collapsible=icon]:border-t group-data-[collapsible=icon]:border-sidebar-border">
              <SidebarGroupLabel id={`nav-${seccion.id}`}>{seccion.titulo}</SidebarGroupLabel>
              <SidebarMenu>
                {seccion.items.map(item => {
                  const activo = vista === 'cuentasPorPagar'
                    ? item.id === 'cuentasPorPagar'
                    : moduloActivo(item.modulo, item.hijos)
                  const enHijo = Boolean(item.hijos?.some(({ destino }) => esActual(destino)))
                  if (contraido && item.hijos) {
                    // Sin espacio para el submenú: las vistas del módulo se abren a la derecha.
                    const conPortada = !item.hijos.some(({ destino }) =>
                      destino.vista === item.destino.vista && destino.pestana === item.destino.pestana)
                    return (
                      <SidebarMenuItem key={item.id} data-nav-modulo={item.id}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <SidebarMenuButton tooltip={item.titulo} isActive={activo}
                              className={activo ? 'shadow-[inset_3px_0_0_var(--sidebar-ring)] [&>svg]:text-sidebar-ring' : undefined}>
                              <item.Icono aria-hidden="true" />
                              <span>{item.titulo}</span>
                            </SidebarMenuButton>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent side="right" align="start" sideOffset={10} className="w-60" data-nav-modulo={item.id}>
                            <DropdownMenuLabel>{item.titulo}</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {conPortada ? (
                              <DropdownMenuItem className="min-h-10" aria-current={vista === item.modulo ? 'page' : undefined}
                                onSelect={() => ir(item.destino)}>
                                Inicio de {item.titulo}
                              </DropdownMenuItem>
                            ) : null}
                            {item.hijos.map(hijo => (
                              <DropdownMenuItem key={hijo.id} aria-current={esActual(hijo.destino) ? 'page' : undefined}
                                className="min-h-10 aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-semibold aria-[current=page]:text-sidebar-accent-foreground"
                                onSelect={() => ir(hijo.destino)}>
                                {hijo.titulo}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </SidebarMenuItem>
                    )
                  }
                  return (
                    <SidebarMenuItem key={item.id} data-nav-modulo={item.id}>
                      {/* Con un hijo activo, el módulo solo se resalta en texto: el relleno marca la página actual. */}
                      <SidebarMenuButton tooltip={item.titulo} isActive={activo && !enHijo}
                        className={enHijo ? 'font-semibold text-foreground [&>svg]:text-sidebar-ring group-data-[collapsible=icon]:bg-sidebar-accent' : undefined}
                        aria-current={activo && !enHijo ? 'page' : undefined}
                        onClick={() => ir(item.destino)}>
                        <item.Icono aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">{item.titulo}</span>
                        {item.hijos ? <ChevronRight aria-hidden="true"
                          className={`size-4! text-muted-foreground transition-transform motion-reduce:transition-none group-data-[collapsible=icon]:hidden ${activo ? 'rotate-90' : ''}`} /> : null}
                      </SidebarMenuButton>
                      {activo && item.hijos ? (
                        <SidebarMenuSub>
                          {item.hijos.map(hijo => {
                            const actual = esActual(hijo.destino)
                            return (
                              <SidebarMenuSubItem key={hijo.id}>
                                <SidebarMenuSubButton isActive={actual} aria-current={actual ? 'page' : undefined}
                                  className="aria-[current=page]:bg-sidebar-accent aria-[current=page]:shadow-[inset_3px_0_0_var(--sidebar-ring)]"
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
      {isMobile ? null : (
        <SidebarFooter className="border-t border-sidebar-border p-2">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Expandir menú (Ctrl B)" onClick={toggleSidebar}
                aria-expanded={!contraido} aria-keyshortcuts="Control+B" title={contraido ? undefined : 'Ctrl B'}
                aria-label={contraido ? 'Expandir menú' : 'Contraer menú'} className="text-muted-foreground">
                {contraido ? <ChevronsRight aria-hidden="true" /> : <ChevronsLeft aria-hidden="true" />}
                <span>{contraido ? 'Expandir menú' : 'Contraer menú'}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      )}
    </Sidebar>
  )
}
