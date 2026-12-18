import { ArrowRight, ArrowUp } from 'lucide-react'
import { Button } from '@/presentation/shadcn/ui/button'
import type { ItemNavegacion } from '../layout/navegacion'
import { Entrar } from './Entrar'

const anio = new Date().getFullYear()
const rotulo = 'text-xs font-bold uppercase tracking-[0.2em] text-(--coral-claro)'
const enlace = 'inline-flex min-h-11 items-center text-base text-white/80 underline-offset-8 transition-colors hover:text-white hover:underline hover:decoration-(--coral-claro) hover:decoration-2'

export function Pie({ modulos, accion, conSesion, onAbrir }: {
  modulos: ItemNavegacion[]
  accion: string
  conSesion: boolean
  onAbrir: (boton: HTMLElement) => void
}) {
  return (
    <footer className="overflow-hidden bg-(--tinta) text-white">
      <div className="mx-auto w-full max-w-[1240px] px-5 pt-16 sm:px-8 sm:pt-20">
        <div className="grid gap-12 pb-14 sm:grid-cols-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,3fr)]">
          <div className="sm:col-span-2 lg:col-span-1">
            {/* El logotipo es gris oscuro sobre blanco: invertido y en modo pantalla queda claro sobre la tinta. */}
            <img src="/logo-innovasal.png" alt="INNOVASAL" width={512} height={137}
              className="h-14 w-auto mix-blend-screen brightness-150 grayscale invert" />
            <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.34em] text-(--coral-claro)">Finanzas</p>
            <p className="landing-titular mt-6 max-w-sm text-2xl font-bold leading-snug text-balance">
              Tus cobros, documentos y reportes en un solo lugar.
            </p>
          </div>

          {modulos.length > 0 && (
            <nav aria-label="Plataforma">
              <h2 className={rotulo}>Plataforma</h2>
              <ul className="mt-4">
                {modulos.map(({ id, titulo }) => (
                  <li key={id}><a href={'#modulo-' + id} className={enlace}>{titulo}</a></li>
                ))}
              </ul>
            </nav>
          )}

          <div>
            <h2 className={rotulo}>Acceso</h2>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/70">
              {conSesion ? 'Tu sesión está activa.' : 'Acceso restringido a las cuentas asignadas.'}
            </p>
            <Button asChild className="landing-cta mt-5 h-12 rounded-full bg-(--coral-claro) px-6 text-[15px] font-semibold text-(--tinta) hover:bg-white">
              <Entrar conSesion={conSesion} onAbrir={onAbrir}>{accion} <ArrowRight aria-hidden="true" /></Entrar>
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/15 py-6 text-xs leading-relaxed text-white/70 sm:flex-row sm:items-center sm:justify-between">
          <p>© {anio} INNOVASAL. Todos los derechos reservados.</p>
          <p>Las imágenes son ilustrativas y usan datos de ejemplo.</p>
          <a href="#contenido-principal" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-white hover:text-(--coral-claro)">
            Volver arriba <ArrowUp aria-hidden="true" className="size-4" />
          </a>
        </div>

        <p aria-hidden="true" className="landing-titular -mb-[0.22em] select-none text-center text-[17.5vw] font-extrabold leading-none text-white/[0.06] min-[1240px]:text-[13.6rem]">
          INNOVASAL
        </p>
      </div>
    </footer>
  )
}
