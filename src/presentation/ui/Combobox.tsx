/** Selector con búsqueda (shadcn Popover + Command). Los resultados los filtra o trae `buscar`. */
import { useEffect, useRef, useState } from 'react'
import { Check, ChevronsUpDown, LoaderCircle, X } from 'lucide-react'
import { Button } from '@/presentation/shadcn/ui/button'
import { Command, CommandInput, CommandItem, CommandList } from '@/presentation/shadcn/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/presentation/shadcn/ui/popover'
import { controlClassName } from './controls'

export interface OpcionCombobox {
  id: string
  text: string
}

export interface ResultadosCombobox {
  results: OpcionCombobox[]
  pagination?: { more?: boolean }
}

export function Combobox({ id, etiqueta, placeholder, valor, alCambiar, buscar, disabled = false, requerido, errorId, className = '' }: {
  id: string
  etiqueta: string
  placeholder: string
  valor: OpcionCombobox | null
  alCambiar: (opcion: OpcionCombobox | null) => void
  buscar: (texto: string, pagina: number, signal: AbortSignal) => Promise<ResultadosCombobox>
  disabled?: boolean
  requerido?: boolean
  errorId?: string
  className?: string
}) {
  const disparador = useRef<HTMLButtonElement>(null)
  const [abierto, setAbierto] = useState(false)
  const [contenedor, setContenedor] = useState<HTMLElement | null>(null)

  function cambiarApertura(siguiente: boolean) {
    // Dentro de un diálogo se monta en él, para no quedar fuera de su trampa de foco.
    if (siguiente) setContenedor(disparador.current?.closest<HTMLElement>('[role="dialog"]') ?? disparador.current?.parentElement ?? null)
    setAbierto(siguiente && !disabled)
  }

  return (
    <div className={`relative min-w-0 ${className}`}>
      <Popover open={abierto && !disabled} onOpenChange={cambiarApertura}>
        <PopoverTrigger asChild>
          <Button unstyled ref={disparador} id={id} role="combobox" aria-label={etiqueta} aria-expanded={abierto}
            aria-required={requerido || undefined} aria-invalid={errorId ? true : undefined} aria-describedby={errorId}
            aria-disabled={disabled} disabled={disabled} title={valor?.text}
            onKeyDown={evento => { if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') { evento.preventDefault(); cambiarApertura(true) } }}
            className={`${controlClassName} flex items-center justify-between gap-2 text-left focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60 ${valor ? 'pr-16' : ''}`}>
            <span data-slot="combobox-valor" className={`truncate ${valor ? '' : 'text-muted-foreground'}`}>{valor?.text ?? placeholder}</span>
            <ChevronsUpDown aria-hidden="true" className="absolute right-3 size-4 shrink-0 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent container={contenedor} align="start" role="presentation" className="w-(--radix-popover-trigger-width) min-w-64 max-w-[calc(100vw-2rem)] p-0">
          <Opciones etiqueta={etiqueta} valor={valor} buscar={buscar}
            elegir={opcion => { alCambiar(opcion); setAbierto(false); disparador.current?.focus() }} />
        </PopoverContent>
      </Popover>
      {valor && !disabled && (
        <Button unstyled aria-label={`Quitar selección de ${etiqueta.toLowerCase()}`} onClick={() => { alCambiar(null); disparador.current?.focus() }}
          className="absolute top-1/2 right-8 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground outline-hidden hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <X aria-hidden="true" className="size-4" />
        </Button>
      )}
    </div>
  )
}

/** Se monta al abrir: cada apertura empieza con una búsqueda limpia. */
function Opciones({ etiqueta, valor, buscar, elegir }: {
  etiqueta: string
  valor: OpcionCombobox | null
  buscar: (texto: string, pagina: number, signal: AbortSignal) => Promise<ResultadosCombobox>
  elegir: (opcion: OpcionCombobox) => void
}) {
  const [consulta, setConsulta] = useState({ texto: '', pagina: 1 })
  const [datos, setDatos] = useState<{ clave: string; opciones: OpcionCombobox[]; hayMas: boolean; error: boolean }>(
    { clave: '', opciones: [], hayMas: false, error: false })
  const buscador = useRef(buscar)
  useEffect(() => { buscador.current = buscar }, [buscar])
  const clave = `${consulta.pagina}:${consulta.texto}`
  const cargando = datos.clave !== clave

  useEffect(() => {
    const control = new AbortController()
    const espera = window.setTimeout(() => {
      void buscador.current(consulta.texto, consulta.pagina, control.signal).then(respuesta => {
        if (control.signal.aborted) return
        setDatos(previo => ({
          clave: `${consulta.pagina}:${consulta.texto}`, error: false, hayMas: Boolean(respuesta.pagination?.more),
          opciones: consulta.pagina === 1 ? respuesta.results : [...previo.opciones, ...respuesta.results],
        }))
      }).catch(() => {
        if (!control.signal.aborted) setDatos({ clave: `${consulta.pagina}:${consulta.texto}`, opciones: [], hayMas: false, error: true })
      })
    }, consulta.texto ? 240 : 0)
    return () => { window.clearTimeout(espera); control.abort() }
  }, [consulta])

  const nombre = `Buscar ${etiqueta.toLowerCase()}`
  // Al escribir se ocultan los resultados de la búsqueda anterior.
  const visibles = cargando && consulta.pagina === 1 ? [] : datos.opciones
  return (
    <Command shouldFilter={false} label={nombre}>
      <CommandInput aria-label={nombre} placeholder={nombre} maxLength={150} value={consulta.texto}
        onValueChange={texto => setConsulta({ texto, pagina: 1 })} />
      <CommandList label={etiqueta} aria-busy={cargando}>
        {visibles.map(opcion => (
          <CommandItem key={opcion.id} value={opcion.id} onSelect={() => elegir(opcion)}>
            <Check aria-hidden="true" className={`size-4 shrink-0 text-primary ${valor?.id === opcion.id ? '' : 'invisible'}`} />
            <span className="min-w-0">{opcion.text}</span>
          </CommandItem>
        ))}
        {!cargando && datos.hayMas && (
          <CommandItem value="__mas" onSelect={() => setConsulta(actual => ({ ...actual, pagina: actual.pagina + 1 }))}
            className="justify-center font-semibold text-primary">Cargar más resultados</CommandItem>
        )}
      </CommandList>
      <div role="status" className="px-3 text-sm text-muted-foreground not-empty:py-2.5">
        {cargando ? <span className="flex items-center gap-2"><LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />Buscando…</span>
          : datos.error ? <span className="text-destructive">No se pudieron cargar las opciones. Cierra la lista y vuelve a abrirla.</span>
            : datos.opciones.length === 0 ? 'No se encontraron coincidencias.' : null}
      </div>
    </Command>
  )
}
