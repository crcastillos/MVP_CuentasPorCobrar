import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/presentation/shadcn/ui/button'
import { Card } from '@/presentation/shadcn/ui/card'
import { consultarAccesoCuenta } from '../../infrastructure/http/empresas'
import { useAuth } from '../auth/AuthContext'
import type { ItemNavegacion } from '../layout/navegacion'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { EmptyState, ErrorState, LoadingState } from '../ui/States'
import { modulosActivos, textosFuncion, textosModulo } from './contenido'
import { IlustracionHero, IlustracionModulo } from './Ilustraciones'
import { PanelAcceso } from './PanelAcceso'
import { Encabezado } from './Encabezado'
import { Entrar } from './Entrar'
import { Pie } from './Pie'
import './landing.css'

const ancho = 'mx-auto w-full max-w-[1240px] px-5 sm:px-8'
const botonPrincipal = 'landing-cta h-13 rounded-full bg-(--violeta) px-7 text-base font-semibold text-white hover:bg-(--violeta-hondo)'

const claves = [
  ['DTE desde JSON', 'Carga el archivo y consúltalo al instante.'],
  ['Documentos en PDF', 'Una representación lista para imprimir.'],
  ['Reportes exportables', 'Llévate la información cuando la necesites.'],
  ['Acceso por cuenta', 'Cada persona ve solo lo que le corresponde.'],
]

/** Presentación pública del producto. Con sesión iniciada, muestra solo los módulos de la cuenta. */
export function LandingPage() {
  const { email, booting } = useAuth()

  useEffect(() => {
    const anterior = document.title
    document.title = 'Conoce INNOVASAL Finanzas'
    return () => { document.title = anterior }
  }, [])

  if (booting) return <div className="flex min-h-screen items-center justify-center"><LoadingState label="Cargando…" /></div>
  return email ? <ConSesion /> : <Pagina modulos={modulosActivos()} conSesion={false} />
}

function ConSesion() {
  const { data, error, recargar } = useLecturaFinanciera(consultarAccesoCuenta)
  if (error) return <div className="p-6"><ErrorState message={error} onRetry={recargar} /></div>
  if (!data) return <div className="flex min-h-screen items-center justify-center"><LoadingState label="Verificando tu acceso…" /></div>
  return <Pagina modulos={modulosActivos(data)} conSesion />
}

function Pagina({ modulos, conSesion }: { modulos: ItemNavegacion[]; conSesion: boolean }) {
  const accion = conSesion ? 'Ir a mi menú' : 'Iniciar sesión'
  const [accesoAbierto, setAccesoAbierto] = useState(false)
  const origen = useRef<HTMLElement | null>(null)
  const abrirAcceso = (boton: HTMLElement) => {
    origen.current = boton
    // Desde el alias `/conoce`, al entrar debe abrirse la aplicación y no la portada.
    if (window.location.pathname !== '/') window.history.replaceState(null, '', '/')
    setAccesoAbierto(true)
  }
  const acceso = { conSesion, onAbrir: abrirAcceso }

  return (
    <div className="landing min-h-screen bg-background text-foreground">
      <a href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-navy focus:shadow-lg">
        Saltar al contenido
      </a>

      <Encabezado modulos={modulos} accion={accion} conSesion={conSesion} onAbrir={abrirAcceso} />

      <main id="contenido-principal" tabIndex={-1} className="overflow-x-clip outline-hidden">
        <section aria-labelledby="landing-titulo" className="bg-(--niebla)">
          <div className={ancho + ' grid items-center gap-8 pt-10 pb-20 lg:grid-cols-[minmax(0,10fr)_minmax(0,11fr)] lg:gap-10 lg:pt-12 lg:pb-28'}>
          <div className="landing-entrada">
            <p className="landing-titular text-lg font-semibold text-(--gris) sm:text-xl">
              Gestión comercial y financiera
            </p>
            <h1 id="landing-titulo" className="landing-titular mt-6 text-[2.75rem] font-extrabold leading-[1.02] sm:text-7xl lg:text-[4.25rem]">
              Tus cuentas por cobrar, <span className="text-(--violeta)">claras de principio a fin.</span>
            </h1>
            <p className="mt-7 max-w-lg text-lg leading-relaxed text-(--gris)">
              INNOVASAL Finanzas reúne tus documentos tributarios electrónicos, el seguimiento de cobros y los reportes
              en un solo lugar. Menos búsquedas, menos hojas sueltas y más certeza para decidir qué hacer hoy.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3">
              <Button asChild className={botonPrincipal}>
                <Entrar {...acceso}>{accion} <ArrowRight aria-hidden="true" /></Entrar>
              </Button>
              {modulos.length > 0 && (
                <a href="#modulos" className="inline-flex min-h-11 items-center text-base font-semibold underline decoration-(--filete) decoration-2 underline-offset-8 hover:decoration-(--violeta)">
                  Ver qué incluye
                </a>
              )}
            </div>
          </div>

          <figure className="landing-entrada mx-auto w-full min-w-0 max-w-[36rem] px-4 sm:px-6" style={{ animationDelay: '150ms' }}>
            <IlustracionHero modulos={modulos.map(modulo => modulo.titulo)} />
            <figcaption className="mt-3 text-center text-xs text-(--gris)">Vista ilustrativa con datos de ejemplo.</figcaption>
          </figure>
          </div>
        </section>

        {/* Las claves montan sobre el borde del hero, como las tarjetas de la referencia. */}
        <dl className={ancho + ' relative -mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4'}>
          {claves.map(([titulo, texto], indice) => (
            <Card key={titulo} className="landing-tarjeta gap-0 rounded-3xl border-0 p-6">
              <span aria-hidden="true" className="mb-4 h-1.5 w-12 rounded-full" style={{ background: ['#f7603f', '#45b8e8', '#5b3ee4', '#1e1b33'][indice] }} />
              <dt className="landing-titular text-lg font-bold">{titulo}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-(--gris)">{texto}</dd>
            </Card>
          ))}
        </dl>

        <div id="modulos">
          {modulos.length === 0 ? (
            <div className={ancho + ' py-16'}>
              <EmptyState title="Tu cuenta aún no tiene módulos asignados." description="Pide acceso al administrador de tu empresa." />
            </div>
          ) : (
            <>
              <p className={ancho + ' landing-titular pt-20 text-3xl font-bold leading-tight text-balance sm:pt-28 sm:text-5xl'}>
                Cada área de tu operación,<br className="max-sm:hidden" /> <span className="text-(--violeta)">con su propio espacio.</span>
              </p>
              {modulos.map((modulo, indice) => (
                <SeccionModulo key={modulo.id} modulo={modulo} numero={indice + 1} pestanas={modulos.map(m => m.titulo)} />
              ))}
            </>
          )}
        </div>

        <section aria-labelledby="landing-cierre" className="landing-cierre relative overflow-hidden bg-(--violeta) text-white">
          <div className={ancho + ' relative grid items-end gap-8 py-20 lg:grid-cols-[1fr_auto] lg:py-28'}>
            <div>
              <h2 id="landing-cierre" className="landing-titular text-4xl font-extrabold leading-[1.05] text-balance sm:text-6xl">¿Listo para continuar?</h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-white/80">
                {conSesion ? 'Tu sesión está activa. Retoma tu trabajo donde lo necesites.' : 'El acceso es restringido. Entra con la cuenta que te asignaron.'}
              </p>
            </div>
            <Button asChild className="landing-cta h-13 justify-self-start rounded-full bg-white px-7 text-base font-semibold text-(--violeta) hover:bg-(--niebla)">
              <Entrar {...acceso}>{accion} <ArrowRight aria-hidden="true" /></Entrar>
            </Button>
          </div>
        </section>
      </main>

      <Pie modulos={modulos} accion={accion} conSesion={conSesion} onAbrir={abrirAcceso} />

      {!conSesion && <PanelAcceso abierto={accesoAbierto} onCambio={setAccesoAbierto} origen={origen} />}
    </div>
  )
}

function SeccionModulo({ modulo, numero, pestanas }: { modulo: ItemNavegacion; numero: number; pestanas: string[] }) {
  const { id, titulo, hijos = [] } = modulo
  const texto = textosModulo[modulo.modulo]
  const tituloId = `modulo-${id}-titulo`
  const invertida = numero % 2 === 0
  const noche = numero % 3 === 2

  return (
    <section id={'modulo-' + id} data-modulo={modulo.modulo} aria-labelledby={tituloId} tabIndex={-1} className="landing-modulo scroll-mt-20 outline-hidden sm:scroll-mt-24">
      <div className={ancho + ' grid items-start gap-10 py-14 lg:grid-cols-12 lg:gap-14 lg:py-20'}>
        <div data-noche={noche} className={'landing-escena landing-revela overflow-hidden rounded-[2rem] px-6 py-8 sm:px-8 sm:py-12 lg:col-span-7' + (invertida ? ' lg:order-2' : '')}>
          <div className="mx-auto max-w-[27rem]">
            <IlustracionModulo modulo={modulo.modulo} pestanas={pestanas} activa={titulo} noche={noche} />
          </div>
        </div>
        <div className="min-w-0 lg:col-span-5 lg:pt-6">
          <p className="flex items-baseline gap-3 text-sm font-semibold text-(--violeta)">
            <span aria-hidden="true" className="landing-titular text-base tabular-nums">{String(numero).padStart(2, '0')}</span>
            {titulo}
          </p>
          <h2 id={tituloId} className="landing-titular mt-4 text-3xl font-bold leading-[1.1] text-balance sm:text-[2.75rem]">
            {texto?.lema ?? titulo}
          </h2>
          {texto && <p className="mt-5 text-lg leading-relaxed text-(--gris)">{texto.descripcion}</p>}
          {hijos.length > 0 && (
            <ul className="landing-tarjeta mt-8 rounded-3xl bg-white px-5">
              {hijos.map(funcion => (
                <li key={funcion.id}
                  className="landing-funcion grid gap-x-4 border-b border-(--filete) py-3.5 last:border-b-0 text-sm leading-relaxed sm:grid-cols-[9.5rem_minmax(0,1fr)]">
                  <strong className="font-bold">{funcion.titulo}</strong>
                  <span className="text-(--gris)">{textosFuncion[funcion.id]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
