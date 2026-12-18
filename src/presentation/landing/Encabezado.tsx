import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { ArrowRight, Menu } from 'lucide-react'
import { Button } from '@/presentation/shadcn/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/presentation/shadcn/ui/sheet'
import type { ItemNavegacion } from '../layout/navegacion'
import { Entrar } from './Entrar'
import { Marca } from './Marca'

/** Sección que ocupa la zona de lectura, para marcar su enlace. Ninguna en el hero ni en el cierre. */
function useSeccionVisible(ids: string) {
  const [estado, setEstado] = useState<{ activa?: string; desplazado: boolean }>({ desplazado: false })
  useEffect(() => {
    const revisar = () => {
      const linea = window.innerHeight * 0.4
      const activa = ids.split(' ').find(id => {
        const caja = document.getElementById('modulo-' + id)?.getBoundingClientRect()
        return caja && caja.top <= linea && caja.bottom > linea
      })
      const desplazado = window.scrollY > 8
      setEstado(actual => actual.activa === activa && actual.desplazado === desplazado ? actual : { activa, desplazado })
    }
    revisar()
    window.addEventListener('scroll', revisar, { passive: true })
    window.addEventListener('resize', revisar)
    return () => {
      window.removeEventListener('scroll', revisar)
      window.removeEventListener('resize', revisar)
    }
  }, [ids])
  return estado
}

export function Encabezado({ modulos, accion, conSesion, onAbrir }: {
  modulos: ItemNavegacion[]
  accion: string
  conSesion: boolean
  onAbrir: (boton: HTMLElement) => void
}) {
  const { activa, desplazado } = useSeccionVisible(modulos.map(modulo => modulo.id).join(' '))
  const [menuAbierto, setMenuAbierto] = useState(false)
  const botonMenu = useRef<HTMLButtonElement>(null)
  /** Lo que se hace cuando el menú termina de cerrarse, para no competir por el foco. */
  const pendiente = useRef<() => void>(null)

  const cerrarY = (tarea: () => void) => {
    pendiente.current = tarea
    setMenuAbierto(false)
  }
  const irA = (evento: MouseEvent, id: string) => {
    evento.preventDefault()
    cerrarY(() => {
      window.history.replaceState(null, '', '#modulo-' + id)
      const seccion = document.getElementById('modulo-' + id)
      seccion?.focus({ preventScroll: true })
      seccion?.scrollIntoView()
    })
  }

  return (
    <header data-desplazado={desplazado} className="landing-cabecera sticky top-0 z-40">
      <div className="mx-auto flex h-20 w-full max-w-[1240px] items-center gap-2 px-4 sm:h-24 sm:gap-6 sm:px-8">
        <a href="#contenido-principal" aria-label="INNOVASAL Finanzas, volver al inicio" className="rounded-md">
          <Marca />
        </a>

        {modulos.length > 0 && (
          <nav aria-label="Secciones" className="hidden flex-1 justify-center gap-1 lg:flex">
            {modulos.map(({ id, titulo }) => (
              <a key={id} href={'#modulo-' + id} aria-current={activa === id ? 'location' : undefined}
                className="landing-enlace relative inline-flex min-h-11 items-center px-4 text-[15px] font-semibold">
                {titulo}
              </a>
            ))}
          </nav>
        )}

        <div className="ml-auto flex flex-none items-center gap-2">
          <Button asChild className="landing-cta h-11 rounded-full bg-(--violeta) px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgb(91_62_228/0.6)] hover:bg-(--violeta-hondo) sm:h-12 sm:px-6 sm:text-[15px]">
            <Entrar conSesion={conSesion} onAbrir={onAbrir}>{accion} <ArrowRight aria-hidden="true" className="max-sm:hidden" /></Entrar>
          </Button>

          {modulos.length > 0 && (
            <Sheet open={menuAbierto} onOpenChange={setMenuAbierto}>
              <SheetTrigger asChild>
                <Button ref={botonMenu} variant="outline" aria-label="Abrir menú"
                  className="size-11 rounded-full border-(--filete) p-0 text-(--tinta) lg:hidden">
                  <Menu aria-hidden="true" className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="landing-menu w-[86%] max-w-sm gap-0 overflow-y-auto bg-white px-6 pt-16 pb-8"
                onCloseAutoFocus={evento => {
                  const tarea = pendiente.current
                  pendiente.current = null
                  if (!tarea) return
                  evento.preventDefault()
                  tarea()
                }}>
                <SheetTitle className="text-xs font-bold uppercase tracking-[0.2em] text-(--violeta)">Menú</SheetTitle>
                <SheetDescription className="sr-only">Secciones de la página y acceso a la plataforma.</SheetDescription>
                <nav aria-label="Secciones del menú" className="mt-4 border-t border-(--filete)">
                  {modulos.map(({ id, titulo }) => (
                    <a key={id} href={'#modulo-' + id} onClick={evento => irA(evento, id)}
                      aria-current={activa === id ? 'location' : undefined}
                      className="landing-titular flex min-h-16 items-center justify-between border-b border-(--filete) text-2xl font-bold aria-[current]:text-(--violeta)">
                      {titulo}
                      <ArrowRight aria-hidden="true" className="size-5 text-(--violeta)" />
                    </a>
                  ))}
                </nav>
                <Button asChild className="mt-8 h-13 rounded-full bg-(--violeta) text-base font-semibold text-white hover:bg-(--violeta-hondo)">
                  <Entrar conSesion={conSesion} onAbrir={() => cerrarY(() => onAbrir(botonMenu.current!))}>{accion}</Entrar>
                </Button>
              </SheetContent>
            </Sheet>
          )}
        </div>
      </div>
    </header>
  )
}
