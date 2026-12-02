import { useState } from 'react'
import { useAuth } from '../presentation/auth/AuthContext'
import { useSessionManager } from '../presentation/auth/useSessionManager'
import { AppHeader } from '../presentation/layout/AppHeader'
import { ProfileModal } from '../presentation/auth/ProfileModal'
import { AppFooter } from '../presentation/layout/AppFooter'
import { SpinnerIcon } from '../presentation/ui/Icons'
import { LoginScreen } from '../presentation/auth/LoginScreen'
import { LeerDte } from '../presentation/documents/screens/LeerDte'
import { DteRegistrados } from '../presentation/documents/screens/DteRegistrados'
import { ConfiguracionesCobros } from '../presentation/receivables/ConfiguracionesCobros'
import { Reportes } from '../presentation/reportes/Reportes'

type Modulo = 'leer' | 'registrados' | 'reportes' | 'configuraciones'

export default function App() {
  const { email, booting } = useAuth()

  if (booting) {
    return (
      <div className="app-backdrop flex min-h-screen items-center justify-center">
        <SpinnerIcon className="h-7 w-7 text-navy" />
      </div>
    )
  }

  return email ? <AppShell email={email} /> : <LoginScreen />
}

function AppShell({ email }: { email: string }) {
  const { logout } = useAuth()
  useSessionManager()
  const [modulo, setModulo] = useState<Modulo>('leer')
  const [profileOpen, setProfileOpen] = useState(false)

  return (
    <div className="app-backdrop flex min-h-screen flex-col">
      <AppHeader email={email} onLogout={() => void logout()} onProfile={() => setProfileOpen(true)} />

      <nav className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8" aria-label="Módulos">
        <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist">
          <ModuloButton active={modulo === 'leer'} onClick={() => setModulo('leer')}>
            Leer DTE
          </ModuloButton>
          <ModuloButton active={modulo === 'registrados'} onClick={() => setModulo('registrados')}>
            DTE Registrados
          </ModuloButton>
          <ModuloButton active={modulo === 'reportes'} onClick={() => setModulo('reportes')}>
            Reportes
          </ModuloButton>
          <ModuloButton active={modulo === 'configuraciones'} onClick={() => setModulo('configuraciones')}>
            Configuraciones
          </ModuloButton>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-10 pt-3 sm:px-6 lg:px-8">
        {modulo === 'leer' && <LeerDte />}
        {modulo === 'registrados' && <DteRegistrados />}
        {modulo === 'reportes' && <Reportes />}
        {modulo === 'configuraciones' && <ConfiguracionesCobros />}
      </main>

      <AppFooter />

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  )
}

function ModuloButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative whitespace-nowrap border-b-2 px-3 py-2 text-[12.5px] font-medium transition-colors ${
        active
          ? 'border-navy text-navy'
          : 'border-transparent text-slate hover:border-line-strong hover:text-navy'
      }`}
    >
      {children}
    </button>
  )
}
