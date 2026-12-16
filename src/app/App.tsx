import { lazy, Suspense, useState } from 'react'
import { useAuth } from '../presentation/auth/AuthContext'
import { useSessionManager } from '../presentation/auth/useSessionManager'
import { AppHeader } from '../presentation/layout/AppHeader'
import { ProfileModal } from '../presentation/auth/ProfileModal'
import { AppFooter } from '../presentation/layout/AppFooter'
import { AtajosModulo, MainMenu, MenuBodega, MenuCompras, MenuVentas, type VistaModulo } from '../presentation/layout/MainMenu'
import { ChevronLeftIcon, SpinnerIcon } from '../presentation/ui/Icons'
import { Tabs } from '../presentation/ui/Tabs'
import { LoginScreen } from '../presentation/auth/LoginScreen'
import { consultarAccesoCuenta } from '../infrastructure/http/empresas'
import { AceptarInvitacion } from '../presentation/empresas/AceptarInvitacion'
import { useLecturaFinanciera } from '../presentation/receivables/finanzasUi'
import { ErrorState, LoadingState } from '../presentation/ui/States'

const LeerDte = lazy(() => import('../presentation/documents/screens/LeerDte').then(m => ({ default: m.LeerDte })))
const DteRegistrados = lazy(() => import('../presentation/documents/screens/DteRegistrados').then(m => ({ default: m.DteRegistrados })))
const Reportes = lazy(() => import('../presentation/reportes/Reportes').then(m => ({ default: m.Reportes })))
const ConfiguracionesCobros = lazy(() => import('../presentation/receivables/ConfiguracionesCobros').then(m => ({ default: m.ConfiguracionesCobros })))
const ClientesPanel = lazy(() => import('../presentation/clientes/ClientesPanel').then(m => ({ default: m.ClientesPanel })))
const EmpresasPanel = lazy(() => import('../presentation/empresas/EmpresasPanel').then(m => ({ default: m.EmpresasPanel })))
const ProveedoresPanel = lazy(() => import('../presentation/proveedores/ProveedoresPanel').then(m => ({ default: m.ProveedoresPanel })))
const ComprasPanel = lazy(() => import('../presentation/compras/ComprasPanel').then(m => ({ default: m.ComprasPanel })))
const ProductosPanel = lazy(() => import('../presentation/productos/ProductosPanel').then(m => ({ default: m.ProductosPanel })))
const BodegasPanel = lazy(() => import('../presentation/bodegas/BodegasPanel').then(m => ({ default: m.BodegasPanel })))
const InventarioPanel = lazy(() => import('../presentation/inventario/InventarioPanel').then(m => ({ default: m.InventarioPanel })))
const SalidaInternaPanel = lazy(() => import('../presentation/inventario/SalidaInternaPanel').then(m => ({ default: m.SalidaInternaPanel })))
const KardexPanel = lazy(() => import('../presentation/inventario/KardexPanel').then(m => ({ default: m.KardexPanel })))
const PresupuestosPanel = lazy(() => import('../presentation/presupuestos/PresupuestosPanel').then(m => ({ default: m.PresupuestosPanel })))

type Vista = 'inicio' | 'ventas' | 'cobros' | 'configuraciones' | 'clientes' | 'empresas' | 'presupuestos'
  | 'compras' | 'proveedores' | 'registroCompras' | 'bodega' | 'productos' | 'bodegas' | 'inventario' | 'ingresos' | 'kardex' | 'salidaInterna'
type PestanaCobros = 'leer' | 'registrados' | 'reportes'
const pestanaInicialCobros: PestanaCobros = 'registrados'

const grupoPadre: Partial<Record<Vista, { vista: Vista; titulo: string }>> = {
  clientes: { vista: 'ventas', titulo: 'Ventas' },
  presupuestos: { vista: 'ventas', titulo: 'Ventas' },
  proveedores: { vista: 'compras', titulo: 'Compras' },
  registroCompras: { vista: 'compras', titulo: 'Compras' },
  productos: { vista: 'bodega', titulo: 'Bodega' },
  bodegas: { vista: 'bodega', titulo: 'Bodega' },
  inventario: { vista: 'bodega', titulo: 'Bodega' },
  ingresos: { vista: 'bodega', titulo: 'Bodega' },
  kardex: { vista: 'bodega', titulo: 'Bodega' },
  salidaInterna: { vista: 'bodega', titulo: 'Bodega' },
}

export default function App() {
  const { email, booting } = useAuth()
  if (window.location.pathname === '/aceptar-invitacion') return <AceptarInvitacion />

  if (booting) {
    return (
      <div className="app-backdrop flex min-h-screen items-center justify-center">
        <SpinnerIcon className="h-7 w-7 text-navy" />
      </div>
    )
  }

  return email ? <AppShell key={email} email={email} /> : <LoginScreen />
}

function AppShell({ email }: { email: string }) {
  const { logout } = useAuth()
  useSessionManager()
  const [vista, seleccionarVista] = useState<Vista>('inicio')
  const [moduloAnterior, setModuloAnterior] = useState<VistaModulo>()
  const [accesoAnterior, setAccesoAnterior] = useState<Vista>()
  const [recepcionCompra, setRecepcionCompra] = useState<number>()
  const [detalleCompraInicial, setDetalleCompraInicial] = useState<number>()
  function setVista(siguiente: Vista) {
    seleccionarVista(siguiente)
    setDetalleCompraInicial(undefined)
    if (siguiente !== 'ingresos' && siguiente !== 'inventario') setRecepcionCompra(undefined)
  }
  const [pestana, setPestana] = useState<PestanaCobros>(pestanaInicialCobros)
  const [profileOpen, setProfileOpen] = useState(false)
  const { data: acceso, error, recargar } = useLecturaFinanciera(consultarAccesoCuenta)
  const grupo = acceso?.soloRevisionPresupuestos ? undefined : grupoPadre[vista]
  const puedeAbrir = acceso?.soloRevisionPresupuestos ? vista === 'presupuestos' && acceso.presupuestos
    : vista === 'empresas' ? acceso?.administracionInnovasal
    : vista === 'configuraciones' ? acceso?.configuraciones
    : vista === 'presupuestos' ? Boolean(acceso?.empresa && acceso.carteraEmpresa)
    : vista === 'compras' || vista === 'bodega' || grupo?.vista === 'compras' || grupo?.vista === 'bodega' ? Boolean(acceso?.empresa)
    : vista === 'cobros' || vista === 'ventas' || grupo?.vista === 'ventas' ? acceso?.legado || acceso?.carteraEmpresa
    : true
  const vistaActual = puedeAbrir ? vista : 'inicio'

  const volverAlMenu = () => {
    setVista('inicio')
    setPestana(pestanaInicialCobros)
  }

  const abrirCobros = () => {
    setVista('cobros')
    setPestana(pestanaInicialCobros)
  }

  return (
    <div className="app-backdrop flex min-h-screen flex-col">
      <AppHeader email={email} onLogout={() => void logout()} onProfile={() => setProfileOpen(true)} />

      {!acceso || error ? (
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {error ? <ErrorState message={error} onRetry={recargar} /> : <LoadingState label="Cargando acceso…" />}
        </main>
      ) : vistaActual === 'inicio' ? (
        <MainMenu acceso={acceso} enfocarModulo={moduloAnterior} onSelect={modulo => {
          setModuloAnterior(modulo)
          setAccesoAnterior(undefined)
          if (modulo === 'cobros') abrirCobros()
          else setVista(modulo)
        }} />
      ) : (
        <>
          <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={grupo ? () => {
                setAccesoAnterior(vistaActual)
                setVista(grupo.vista)
              } : volverAlMenu}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-medium text-slate transition-colors hover:bg-navy/5 hover:text-navy"
            >
              <ChevronLeftIcon className="h-4 w-4" />
              {grupo ? `Volver a ${grupo.titulo}` : 'Volver al menú principal'}
            </button>
          </div>

          {vistaActual === 'cobros' ? (
            <Tabs
              ariaLabel="Cuentas por cobrar"
              className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8"
              value={pestana}
              onChange={valor => setPestana(valor)}
              items={[
                { id: 'registrados', label: 'DTE Registrados' },
                { id: 'leer', label: 'Leer DTE' },
                { id: 'reportes', label: 'Reportes' },
              ]}
            />
          ) : null}

          <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-10 pt-3 sm:px-6 lg:px-8">
            {grupo && <AtajosModulo grupo={grupo.vista} actual={vistaActual} acceso={acceso} onSelect={setVista} />}
            {vistaActual === 'ventas' && <MenuVentas enfocar={accesoAnterior} abrirClientes={() => setVista('clientes')}
              abrirPresupuestos={acceso.empresa && acceso.carteraEmpresa ? () => setVista('presupuestos') : undefined} />}
            {vistaActual === 'compras' && <MenuCompras enfocar={accesoAnterior} onSelect={setVista} />}
            {vistaActual === 'bodega' && <MenuBodega enfocar={accesoAnterior} onSelect={setVista} />}
            <Suspense fallback={<LoadingState label="Cargando módulo…" />}>
              {vistaActual === 'cobros' && pestana === 'leer' && <LeerDte />}
              {vistaActual === 'cobros' && pestana === 'registrados' && <DteRegistrados />}
              {vistaActual === 'cobros' && pestana === 'reportes' && <Reportes permiteLibro={acceso.carteraEmpresa} />}
              {vistaActual === 'configuraciones' && <ConfiguracionesCobros />}
              {vistaActual === 'clientes' && <ClientesPanel carteraEmpresa={acceso.carteraEmpresa} />}
              {vistaActual === 'presupuestos' && <PresupuestosPanel soloRevision={acceso.soloRevisionPresupuestos} />}
              {vistaActual === 'empresas' && <EmpresasPanel />}
              {vistaActual === 'proveedores' && <ProveedoresPanel />}
              {(vistaActual === 'registroCompras' || recepcionCompra !== undefined) &&
                <div hidden={vistaActual !== 'registroCompras'}>
                  <ComprasPanel enRecepcion={vistaActual !== 'registroCompras'} detalleInicial={detalleCompraInicial}
                    recibir={id => { setRecepcionCompra(id); seleccionarVista('ingresos') }} />
                </div>}
              {vistaActual === 'productos' && <ProductosPanel />}
              {vistaActual === 'bodegas' && <BodegasPanel />}
              {(vistaActual === 'inventario' || vistaActual === 'ingresos') &&
                <InventarioPanel vista={vistaActual === 'ingresos' ? 'ingreso' : 'existencias'}
                  compraInicial={recepcionCompra}
                  volverCompra={recepcionCompra === undefined ? undefined : () => setVista('registroCompras')}
                  revisarCompra={id => { setDetalleCompraInicial(id); seleccionarVista('registroCompras') }}
                  cambiarVista={siguiente => setVista(siguiente === 'ingreso' ? 'ingresos' : 'inventario')} />}
              {vistaActual === 'salidaInterna' && <SalidaInternaPanel />}
              {vistaActual === 'kardex' && <KardexPanel />}
            </Suspense>
          </main>
        </>
      )}

      <AppFooter />

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} accesoLegado={acceso?.legado ?? false} />
    </div>
  )
}
