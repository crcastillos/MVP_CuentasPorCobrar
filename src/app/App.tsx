import { useState } from 'react'
import { useAuth } from '../presentation/auth/AuthContext'
import { useSessionManager } from '../presentation/auth/useSessionManager'
import { AppHeader } from '../presentation/layout/AppHeader'
import { ProfileModal } from '../presentation/auth/ProfileModal'
import { AppFooter } from '../presentation/layout/AppFooter'
import { MainMenu } from '../presentation/layout/MainMenu'
import { ChevronLeftIcon, SpinnerIcon } from '../presentation/ui/Icons'
import { LoginScreen } from '../presentation/auth/LoginScreen'
import { LeerDte } from '../presentation/documents/screens/LeerDte'
import { DteRegistrados } from '../presentation/documents/screens/DteRegistrados'
import { ConfiguracionesCobros } from '../presentation/receivables/ConfiguracionesCobros'
import { Reportes } from '../presentation/reportes/Reportes'
import { ClientesPanel } from '../presentation/clientes/ClientesPanel'

type Vista = 'inicio' | 'cobros' | 'configuraciones' | 'clientes'
type PestanaCobros = 'leer' | 'registrados' | 'reportes'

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
  const [vista, setVista] = useState<Vista>('inicio')
  const [pestana, setPestana] = useState<PestanaCobros>('leer')
  const [profileOpen, setProfileOpen] = useState(false)

  const volverAlMenu = () => {
    setVista('inicio')
    setPestana('leer')
  }

  const abrirCobros = () => {
    setVista('cobros')
    setPestana('leer')
  }

  return (
    <div className="app-backdrop flex min-h-screen flex-col">
      <AppHeader email={email} onLogout={() => void logout()} onProfile={() => setProfileOpen(true)} />

      {vista === 'inicio' ? (
        <MainMenu onSelect={(modulo) => (modulo === 'cobros' ? abrirCobros() : setVista(modulo))} />
      ) : (
        <>
          <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={volverAlMenu}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-medium text-slate transition-colors hover:bg-navy/5 hover:text-navy"
            >
              <ChevronLeftIcon className="h-4 w-4" />
              Volver al menú principal
            </button>
          </div>

          {vista === 'cobros' ? (
            <nav className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8" aria-label="Cuentas por cobrar">
              <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist">
                <ModuloButton active={pestana === 'leer'} onClick={() => setPestana('leer')}>
                  Leer DTE
                </ModuloButton>
                <ModuloButton active={pestana === 'registrados'} onClick={() => setPestana('registrados')}>
                  DTE Registrados
                </ModuloButton>
                <ModuloButton active={pestana === 'reportes'} onClick={() => setPestana('reportes')}>
                  Reportes
                </ModuloButton>
              </div>
            </nav>
          ) : null}

          <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-10 pt-3 sm:px-6 lg:px-8">
            {vista === 'cobros' && pestana === 'leer' && <LeerDte />}
            {vista === 'cobros' && pestana === 'registrados' && <DteRegistrados />}
            {vista === 'cobros' && pestana === 'reportes' && <Reportes />}
            {vista === 'configuraciones' && <ConfiguracionesCobros />}
            {vista === 'clientes' && <ClientesPanel />}
          </main>
        </>
      )}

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
