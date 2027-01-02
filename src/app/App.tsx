import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ChartColumn, FileUp, ListChecks } from 'lucide-react'
import { useAuth } from '../presentation/auth/AuthContext'
import { useSessionManager } from '../presentation/auth/useSessionManager'
import { AppHeader } from '../presentation/layout/AppHeader'
import { ProfileModal } from '../presentation/auth/ProfileModal'
import { AppFooter } from '../presentation/layout/AppFooter'
import { MainMenu, MenuBodega, MenuCompras, MenuVentas } from '../presentation/layout/MainMenu'
import { AppSidebar } from '../presentation/layout/AppSidebar'
import { BarraInferior } from '../presentation/layout/BarraInferior'
import '../presentation/receivables/cobrosMovil.css'
import '../presentation/receivables/cobrosColores.css'
import { Migas } from '../presentation/layout/Migas'
import {
  grupoPadre, migasDePan, puedeVerModulo, titulosPestanaCobros, titulosVista, type Destino, type PestanaCobros, type Vista, type VistaModulo,
} from '../presentation/layout/navegacion'
import { SidebarInset, SidebarProvider } from '@/presentation/shadcn/ui/sidebar'
import { Tabs } from '../presentation/ui/Tabs'
import { LoginScreen } from '../presentation/auth/LoginScreen'
import { consultarAccesoCuenta } from '../infrastructure/http/empresas'
import { AceptarInvitacion } from '../presentation/empresas/AceptarInvitacion'
import { useLecturaFinanciera } from '../presentation/receivables/finanzasUi'
import { ErrorState, LoadingState } from '../presentation/ui/States'

import '../presentation/layout/modulos.css'

const LandingPage = lazy(() => import('../presentation/landing/LandingPage').then(m => ({ default: m.LandingPage })))
const LeerDte = lazy(() => import('../presentation/documents/screens/LeerDte').then(m => ({ default: m.LeerDte })))
const DteRegistrados = lazy(() => import('../presentation/documents/screens/DteRegistrados').then(m => ({ default: m.DteRegistrados })))
const Reportes = lazy(() => import('../presentation/reportes/Reportes').then(m => ({ default: m.Reportes })))
const ConfiguracionesCobros = lazy(() => import('../presentation/receivables/ConfiguracionesCobros').then(m => ({ default: m.ConfiguracionesCobros })))
const ClientesPanel = lazy(() => import('../presentation/clientes/ClientesPanel').then(m => ({ default: m.ClientesPanel })))
const EmpresasPanel = lazy(() => import('../presentation/empresas/EmpresasPanel').then(m => ({ default: m.EmpresasPanel })))
const ProveedoresPanel = lazy(() => import('../presentation/proveedores/ProveedoresPanel').then(m => ({ default: m.ProveedoresPanel })))
const ComprasPanel = lazy(() => import('../presentation/compras/ComprasPanel').then(m => ({ default: m.ComprasPanel })))
const CuentasPorPagar = lazy(() => import('../presentation/cuentasPorPagar/CuentasPorPagar').then(m => ({ default: m.CuentasPorPagar })))
const ProductosPanel = lazy(() => import('../presentation/productos/ProductosPanel').then(m => ({ default: m.ProductosPanel })))
const BodegasPanel = lazy(() => import('../presentation/bodegas/BodegasPanel').then(m => ({ default: m.BodegasPanel })))
const InventarioPanel = lazy(() => import('../presentation/inventario/InventarioPanel').then(m => ({ default: m.InventarioPanel })))
const SalidaInternaPanel = lazy(() => import('../presentation/inventario/SalidaInternaPanel').then(m => ({ default: m.SalidaInternaPanel })))
const KardexPanel = lazy(() => import('../presentation/inventario/KardexPanel').then(m => ({ default: m.KardexPanel })))
const DespachosPanel = lazy(() => import('../presentation/inventario/DespachosPanel').then(m => ({ default: m.DespachosPanel })))
const DevolucionesPanel = lazy(() => import('../presentation/inventario/DevolucionesPanel').then(m => ({ default: m.DevolucionesPanel })))
const ConteosPanel = lazy(() => import('../presentation/inventario/ConteosPanel').then(m => ({ default: m.ConteosPanel })))
const PresupuestosPanel = lazy(() => import('../presentation/presupuestos/PresupuestosPanel').then(m => ({ default: m.PresupuestosPanel })))
const FacturacionPanel = lazy(() => import('../presentation/presupuestos/FacturacionPanel').then(m => ({ default: m.FacturacionPanel })))

const pestanaInicialCobros: PestanaCobros = 'registrados'

export default function App() {
  const { email, booting, notice } = useAuth()
  // Sin sesión, `/` es la portada, también al cerrar sesión. El login se muestra en `/login` y cuando
  // una sesión vence, para explicar por qué hay que volver a entrar.
  const ruta = window.location.pathname
  const pideLogin = ruta === '/login' || Boolean(notice)

  useEffect(() => {
    if (booting || ruta === '/aceptar-invitacion' || ruta === '/conoce') return
    const destino = email ? (ruta === '/login' ? '/' : ruta) : pideLogin ? '/login' : ruta
    if (destino !== ruta) window.history.replaceState(null, '', destino)
  }, [booting, email, pideLogin, ruta])

  const portada = <Suspense fallback={<LoadingState label="Cargando…" />}><LandingPage /></Suspense>
  if (ruta === '/aceptar-invitacion') return <AceptarInvitacion />
  if (ruta === '/conoce') return portada

  if (booting) {
    return (
      <div className="app-backdrop flex min-h-screen items-center justify-center">
        <LoadingState label="Verificando tu sesión…" />
      </div>
    )
  }

  if (email) return <AppShell key={email} email={email} />
  return pideLogin ? <LoginScreen /> : portada
}

function AppShell({ email }: { email: string }) {
  const { logout } = useAuth()
  useSessionManager()
  const [vista, seleccionarVista] = useState<Vista>('inicio')
  const [moduloAnterior, setModuloAnterior] = useState<VistaModulo>()
  const [accesoAnterior, setAccesoAnterior] = useState<Vista>()
  const [recepcionCompra, setRecepcionCompra] = useState<number>()
  const [detalleCompraInicial, setDetalleCompraInicial] = useState<number>()
  const [cuentaInicial, setCuentaInicial] = useState<number>()
  const [ventaDevolucion, setVentaDevolucion] = useState<number>()
  function setVista(siguiente: Vista) {
    setVentaDevolucion(undefined)
    seleccionarVista(siguiente)
    setDetalleCompraInicial(undefined)
    setCuentaInicial(undefined)
    if (siguiente !== 'ingresos' && siguiente !== 'inventario') setRecepcionCompra(undefined)
  }
  const [pestana, setPestana] = useState<PestanaCobros>(pestanaInicialCobros)
  const [profileOpen, setProfileOpen] = useState(false)
  const botonCuenta = useRef<HTMLElement>(null)
  const { data: acceso, error, recargar } = useLecturaFinanciera(consultarAccesoCuenta)
  const grupo = acceso?.soloRevisionPresupuestos ? undefined : grupoPadre[vista]
  const puedeAbrir = acceso?.soloRevisionPresupuestos ? vista === 'presupuestos' && acceso.presupuestos
    : vista === 'empresas' ? acceso?.administracionInnovasal
    : vista === 'configuraciones' ? acceso?.configuraciones
    : vista === 'presupuestos' || vista === 'facturacion' ? Boolean(acceso && puedeVerModulo(vista, acceso))
    : vista === 'cuentasPorPagar' ? Boolean(acceso?.empresa && acceso.carteraEmpresa)
    : vista === 'compras' || vista === 'bodega' || grupo === 'compras' || grupo === 'bodega' ? Boolean(acceso?.empresa)
    : vista === 'cobros' || vista === 'ventas' || grupo === 'ventas' ? acceso?.legado || acceso?.carteraEmpresa
    : true
  const vistaActual = puedeAbrir ? vista : 'inicio'

  /** Navegación única para la barra lateral, las migas de pan y las tarjetas del menú. */
  const navegar = (destino: Destino) => {
    if (destino.vista !== 'inicio') {
      const modulo = acceso?.soloRevisionPresupuestos || destino.vista === 'cuentasPorPagar'
        ? destino.vista : (grupoPadre[destino.vista] ?? destino.vista)
      setModuloAnterior(modulo as VistaModulo)
    }
    setAccesoAnterior(grupoPadre[vistaActual] === destino.vista ? vistaActual : undefined)
    setVista(destino.vista)
    setPestana(destino.vista === 'cobros' ? (destino.pestana ?? pestanaInicialCobros) : pestanaInicialCobros)
  }

  const migas = migasDePan(vistaActual, pestana, acceso)
  const tituloVista = vistaActual === 'inicio' ? 'Menú principal'
    : vistaActual === 'cobros' ? titulosPestanaCobros[pestana] : titulosVista[vistaActual]

  return (
    <SidebarProvider className="app-backdrop">
      <a href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg">
        Saltar al contenido
      </a>
      {acceso && !error ? <AppSidebar acceso={acceso} vista={vistaActual} pestana={pestana} onNavigate={navegar} /> : null}
      <SidebarInset className="app-backdrop">
        <AppHeader email={email} conMenu={Boolean(acceso && !error)} onLogout={() => void logout()} onProfile={() => { botonCuenta.current = document.querySelector<HTMLElement>('[data-menu-cuenta]'); setProfileOpen(true) }} />

        <main id="contenido-principal" tabIndex={-1} aria-label={tituloVista} className="mx-auto flex w-full max-w-[1760px] flex-1 flex-col outline-hidden">
          {!acceso || error ? (
            <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
              {error ? <ErrorState message={error} onRetry={recargar} /> : <LoadingState label="Verificando tu acceso…" />}
            </div>
          ) : vistaActual === 'inicio' ? (
            <MainMenu acceso={acceso} enfocarModulo={moduloAnterior} onSelect={navegar} />
          ) : (
            <>
              <div className="px-4 pt-3 sm:px-6 lg:px-8">
                <Migas migas={migas} onNavigate={navegar} />
              </div>

              {vistaActual === 'cobros' ? (
                <div data-color-modulo="cobros">
                <Tabs
                  ariaLabel="Cuentas por cobrar"
                  panelId="panel-cobros"
                  className="w-full px-4 sm:px-6 lg:px-8"
                  value={pestana}
                  onChange={valor => setPestana(valor)}
                  items={[
                    { id: 'registrados', label: <><ListChecks aria-hidden="true" className="max-sm:hidden" />{titulosPestanaCobros.registrados}</> },
                    { id: 'leer', label: <><FileUp aria-hidden="true" className="max-sm:hidden" />{titulosPestanaCobros.leer}</> },
                    { id: 'reportes', label: <><ChartColumn aria-hidden="true" className="max-sm:hidden" />{titulosPestanaCobros.reportes}</> },
                  ]}
                />
                </div>
              ) : null}

              <div id="panel-cobros" data-color-modulo={['cobros', 'ventas', 'compras', 'bodega'].find(modulo => modulo === (grupoPadre[vistaActual] ?? vistaActual))} role={vistaActual === 'cobros' ? 'tabpanel' : undefined}
                aria-labelledby={vistaActual === 'cobros' ? `panel-cobros-${pestana}` : undefined}
                className="flex-1 px-4 pb-10 pt-3 sm:px-6 lg:px-8">
                {vistaActual === 'ventas' && <MenuVentas enfocar={accesoAnterior} abrirClientes={() => setVista('clientes')}
                  abrirPresupuestos={acceso.empresa && acceso.carteraEmpresa ? () => setVista('presupuestos') : undefined} />}
                {vistaActual === 'compras' && <MenuCompras enfocar={accesoAnterior} onSelect={setVista} carteraEmpresa={acceso.carteraEmpresa} />}
                {vistaActual === 'bodega' && <MenuBodega enfocar={accesoAnterior} onSelect={setVista} />}
                <Suspense fallback={<LoadingState label={`Cargando ${tituloVista}…`} />}>
                  {vistaActual === 'cobros' && pestana === 'leer' && <LeerDte />}
                  {vistaActual === 'cobros' && pestana === 'registrados' && <DteRegistrados carteraEmpresa={Boolean(acceso.carteraEmpresa && acceso.empresa)} />}
                  {vistaActual === 'cobros' && pestana === 'reportes' && <Reportes permiteLibro={acceso.carteraEmpresa} />}
                  {vistaActual === 'configuraciones' && <ConfiguracionesCobros />}
                  {vistaActual === 'clientes' && <ClientesPanel carteraEmpresa={acceso.carteraEmpresa} />}
                  {vistaActual === 'presupuestos' && <PresupuestosPanel soloRevision={acceso.soloRevisionPresupuestos} />}
                  {vistaActual === 'facturacion' && <FacturacionPanel carteraEmpresa={Boolean(acceso.empresa && acceso.carteraEmpresa)} />}
                  {vistaActual === 'empresas' && <EmpresasPanel />}
                  {vistaActual === 'proveedores' && <ProveedoresPanel />}
                  {(vistaActual === 'registroCompras' || recepcionCompra !== undefined) &&
                    <div hidden={vistaActual !== 'registroCompras'}>
                      <ComprasPanel enRecepcion={vistaActual !== 'registroCompras'} detalleInicial={detalleCompraInicial}
                        verCuenta={acceso.carteraEmpresa ? id => { setCuentaInicial(id); seleccionarVista('cuentasPorPagar') } : undefined}
                        recibir={id => { setRecepcionCompra(id); seleccionarVista('ingresos') }} />
                    </div>}
                  {vistaActual === 'cuentasPorPagar' && <CuentasPorPagar detalleInicial={cuentaInicial} />}
                  {vistaActual === 'productos' && <ProductosPanel />}
                  {vistaActual === 'bodegas' && <BodegasPanel />}
                  {(vistaActual === 'inventario' || vistaActual === 'ingresos') &&
                    <InventarioPanel vista={vistaActual === 'ingresos' ? 'ingreso' : 'existencias'}
                      compraInicial={recepcionCompra}
                      volverCompra={recepcionCompra === undefined ? undefined : () => setVista('registroCompras')}
                      revisarCompra={id => { setDetalleCompraInicial(id); seleccionarVista('registroCompras') }}
                      cambiarVista={siguiente => setVista(siguiente === 'ingreso' ? 'ingresos' : 'inventario')} />}
                  {vistaActual === 'salidaInterna' && <SalidaInternaPanel />}
                  {vistaActual === 'conteosAjustes' && <ConteosPanel />}
                  {vistaActual === 'kardex' && <KardexPanel />}
                  {vistaActual === 'despachos' && <DespachosPanel devolver={id => { setVentaDevolucion(id); seleccionarVista('devoluciones') }} />}
                  {vistaActual === 'devoluciones' && <DevolucionesPanel ventaInicial={ventaDevolucion} />}
                </Suspense>
              </div>
            </>
          )}
        </main>

        <AppFooter />
        {acceso && !error ? <BarraInferior acceso={acceso} vista={vistaActual} onNavigate={navegar} /> : null}
      </SidebarInset>

      <ProfileModal returnFocusTo={botonCuenta} open={profileOpen} onClose={() => setProfileOpen(false)} accesoLegado={acceso?.legado ?? false} />
    </SidebarProvider>
  )
}
