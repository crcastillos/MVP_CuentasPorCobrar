import { useEffect, useRef } from 'react'
import $ from 'jquery'
import * as moduloSelect2 from 'select2'
import type { Options, ProcessedResult } from 'select2'
import 'select2/dist/css/select2.css'
import './Select2.css'

export interface OpcionSelect2 {
  id: string
  text: string
}

type Resultados = ProcessedResult<OpcionSelect2>

const instalarSelect2 = (moduloSelect2 as unknown as {
  default: (ventana: Window, jquery: JQueryStatic) => void
}).default

export function Select2({ id, etiqueta, placeholder, valor, alCambiar, buscar, disabled = false, requerido, errorId, className = '' }: {
  id: string
  etiqueta: string
  placeholder: string
  valor: OpcionSelect2 | null
  alCambiar: (opcion: OpcionSelect2 | null) => void
  buscar: (texto: string, pagina: number, signal: AbortSignal) => Promise<Resultados>
  disabled?: boolean
  requerido?: boolean
  errorId?: string
  className?: string
}) {
  const campo = useRef<HTMLSelectElement>(null)
  const acciones = useRef({ alCambiar, buscar })

  useEffect(() => {
    acciones.current = { alCambiar, buscar }
  }, [alCambiar, buscar])

  useEffect(() => {
    const select = campo.current
    if (!select) return
    if (!$.fn.select2) instalarSelect2(window, $)

    let activo = true
    let solicitud: AbortController | null = null
    const $select = $(select)
    const contenedor = select.closest<HTMLElement>('[role="dialog"]') ?? select.parentElement!
    const opciones: Options<OpcionSelect2, Resultados> = {
      width: '100%',
      placeholder,
      allowClear: true,
      dropdownParent: $(contenedor),
      dropdownCssClass: 'filtro-select2-opciones',
      maximumInputLength: 150,
      language: {
        searching: () => 'Buscando…',
        loadingMore: () => 'Cargando más resultados…',
        errorLoading: () => 'No se pudieron cargar las opciones.',
        noResults: () => 'No se encontraron coincidencias.',
        inputTooLong: () => 'La búsqueda admite hasta 150 caracteres.',
      },
      ajax: {
        delay: 240,
        data: (params) => ({ texto: params.term ?? '', pagina: params.page ?? 1 }),
        transport: (params, resolver, rechazar) => {
          const control = new AbortController()
          const peticion = { abort: () => control.abort() }
          if (!activo) return peticion
          solicitud = control
          const { texto, pagina } = params.data as { texto: string; pagina: number }
          void acciones.current.buscar(texto, pagina, control.signal).then((datos) => {
            if (activo && !control.signal.aborted) resolver(datos)
          }).catch(() => {
            if (activo && !control.signal.aborted) rechazar()
          })
          return peticion
        },
      },
    }
    $select.select2(opciones)
    const $selector = $select.next('.select2-container')
    $selector.find('[role="combobox"]')
      .removeAttr('aria-labelledby').attr('aria-label', etiqueta)
    $select.on('select2:open.reactSelect2', () => {
      const campoBusqueda = contenedor.querySelector<HTMLInputElement>('.filtro-select2-opciones .select2-search__field')
      const texto = `Buscar ${etiqueta.toLowerCase()}`
      campoBusqueda?.setAttribute('aria-label', texto)
      campoBusqueda?.setAttribute('placeholder', texto)
    })
    $select.on('change.reactSelect2', () => {
      const opcion = select.selectedOptions[0]
      acciones.current.alCambiar(opcion?.value ? { id: opcion.value, text: opcion.text } : null)
    })

    function cerrarAlPulsarFuera(evento: PointerEvent) {
      const objetivo = evento.target
      if (objetivo instanceof Element && $selector.hasClass('select2-container--open') &&
        !$selector[0].contains(objetivo) && !objetivo.closest('.filtro-select2-opciones')) {
        $select.select2('close')
      }
    }
    contenedor.addEventListener('pointerdown', cerrarAlPulsarFuera, true)

    return () => {
      activo = false
      solicitud?.abort()
      contenedor.removeEventListener('pointerdown', cerrarAlPulsarFuera, true)
      $select.off('.reactSelect2').select2('destroy')
    }
  }, [etiqueta, placeholder])

  useEffect(() => {
    const select = campo.current
    if (!select) return
    if (valor && !Array.from(select.options).some((opcion) => opcion.value === valor.id)) {
      select.add(new Option(valor.text, valor.id))
    }
    $(select).val(valor?.id ?? '').trigger('change.select2')
  }, [valor, etiqueta, placeholder])

  useEffect(() => {
    if (!campo.current) return
    const combo = $(campo.current).next('.select2-container').find('[role="combobox"]')
    combo.attr('aria-required', requerido ? 'true' : null)
      .attr('aria-invalid', errorId ? 'true' : null)
      .attr('aria-describedby', errorId ?? null)
  }, [requerido, errorId, etiqueta, placeholder])

  return (
    <div className={`filtro-select2 min-w-0 ${className}`}>
      <select ref={campo} id={id} className="w-full" aria-label={etiqueta} disabled={disabled}>
        <option value="">{placeholder}</option>
      </select>
    </div>
  )
}
