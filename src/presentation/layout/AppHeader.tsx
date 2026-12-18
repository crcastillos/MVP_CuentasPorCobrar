import { ChevronDown, LogOut, UserRound } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/presentation/shadcn/ui/avatar'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/presentation/shadcn/ui/dropdown-menu'
import { SidebarTrigger } from '@/presentation/shadcn/ui/sidebar'
import { ShieldIcon } from '../ui/Icons'
import './chrome.css'

/** Iniciales para el avatar a partir del correo (parte local, hasta dos letras). */
function iniciales(email: string) {
  const partes = email.split('@')[0].split(/[._-]+/).filter(Boolean)
  const letras = partes.length > 1 ? partes[0][0] + partes[1][0] : (partes[0] ?? email).slice(0, 2)
  return letras.toUpperCase()
}

export function AppHeader({
  email,
  conMenu = false,
  onLogout,
  onProfile,
}: {
  email?: string
  /** Muestra el botón que abre o colapsa la barra lateral (solo si ya cargó el acceso). */
  conMenu?: boolean
  onLogout?: () => void
  onProfile?: () => void
}) {
  return (
    <header className="chrome-cabecera sticky top-0 z-30 border-b border-border bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1760px] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          {conMenu ? <SidebarTrigger className="lg:hidden" /> : null}
          <div className={'flex min-w-0 items-center gap-3' + (conMenu ? ' lg:hidden' : '')}>
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center chrome-marca rounded-xl text-white shadow-[0_1px_2px_0_rgba(15,23,42,0.08)]">
              <ShieldIcon className="size-5" />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate font-display text-[15px] font-semibold tracking-[-0.015em] text-brand-ink">
                INNOVASAL <span className="text-accent-foreground">Finanzas</span>
              </p>
              <p className="hidden text-xs text-muted-foreground sm:block">Cuentas por cobrar y documentos tributarios</p>
            </div>
          </div>
        </div>

        {email ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              data-menu-cuenta
              aria-label={`Mi cuenta: ${email}`}
              className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-2 text-sm text-brand-ink outline-hidden hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:bg-muted lg:min-h-10"
            >
              <Avatar className="size-8">
                <AvatarFallback aria-hidden="true">{iniciales(email)}</AvatarFallback>
              </Avatar>
              <span className="hidden max-w-[240px] truncate text-xs text-muted-foreground sm:inline">{email}</span>
              <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="font-normal">
                <span className="block text-xs text-muted-foreground">Sesión iniciada como</span>
                <span className="block truncate font-medium text-foreground">{email}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => onProfile?.()}>
                <UserRound aria-hidden="true" />
                Mi perfil
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => onLogout?.()}>
                <LogOut aria-hidden="true" />
                Cerrar sesión
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </header>
  )
}
