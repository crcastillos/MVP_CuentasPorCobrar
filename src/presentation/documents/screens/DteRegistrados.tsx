import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  assignPaymentTerms,
  listDocuments,
  getDocumentJson,
  getDocumentFiscalDetail,
  deleteDocument,
  updateDueDate,
  type DocumentFilters,
  type DocumentListItem,
  type EstadoCobroFiltro,
  type ResumenCartera,
} from '../../../infrastructure/http/dte'
import { useGeneratedPdf } from '../hooks/useGeneratedPdf'
import { DocumentSummary } from '../components/DocumentSummary'
import { Card, CardHeader } from '../../ui/Card'
import { Button } from '../../ui/Button'
import { Field } from '../../ui/Field'
import { ErrorState } from '../../ui/States'
import { CollapsibleSection, PageHeader, SectionHeader } from '../../ui/Layout'
import { Modal } from '../../ui/Modal'
import { FormDialog } from '../../ui/FormDialog'
import { ConfirmDialog } from '../../ui/ConfirmDialog'
import { AlertDialog } from '../../ui/AlertDialog'
import { Steps } from '../../ui/Steps'
import { DocumentList } from '../components/DocumentList'
import { EmptySearchIllustration } from '../components/EmptySearchIllustration'
import { type DteCardData } from '../components/DteCard'
import { AlertIcon, CheckIcon, ChevronLeftIcon, FileIcon, FilterIcon, RefreshIcon, SearchIcon, SpinnerIcon } from '../../ui/Icons'
import { PaymentConditionDialog } from '../../payments/PaymentConditionDialog'
import { EditDueDateDialog } from '../../payments/EditDueDateDialog'
import { PaymentTermsCard } from '../../payments/PaymentTermsCard'
import { CuentasPorCobrarPanel } from '../../receivables/CuentasPorCobrarPanel'
import { mensajeConflictoDte } from '../conflictosDte'
import { ApiError } from '../../../infrastructure/http/client'
import { ClienteDialog } from '../../clientes/ClienteDialog'
import { controlClassName } from '../../ui/controls'
import { receptorDeVenta, ventasSinCliente, type ClienteVenta } from '../../../infrastructure/http/clientes'
import { validarEstructuraDte } from '../../../domain/documents/dteValidation'
import { nombreArchivoPdf } from '../../../infrastructure/pdf/pdfFiles'
import { DetalleSkeleton } from '../components/DetalleSkeleton'
import { deleteConfirmText } from '../deleteMessages'
import { formatMoney } from '../../../shared/format'
import { getMonthRange } from '../../../application/documents/dateRange'
import { formatIsoDateLong, formatIsoDateShort, PAYMENT_CONDITION_LABELS } from '../../payments/paymentTermsDisplay'
import type { PaymentTermsInput } from '../../../application/payments/paymentTermsTypes'
import type { PaymentCondition } from '../../../domain/payments/paymentTypes'
import type { DteFileEntry } from '../../../domain/documents/dte'
import { SelectInput } from '../../ui/SelectInput'
import { Input } from '@/presentation/shadcn/ui/input'
import { Button as BotonBase } from '@/presentation/shadcn/ui/button'
import { DateInput } from '../../ui/DateInput'
import { Plegable } from '../../ui/Plegable'
import { FiltroEstados } from '../../ui/FiltroEstados'
import { ResumenSaldos } from '../../ui/ResumenSaldos'
import { Skeleton } from '@/presentation/shadcn/ui/skeleton'
import { DatosFiscalesDialog, type DatosFiscalesCaptura } from '../components/DatosFiscalesDialog'
import { completarDatosFiscales } from '../../../infrastructure/http/facturacion'
import { useClaveOperacion } from '../../receivables/finanzasUi'

const PdfPreview = lazy(() =>
  import('../components/PdfPreview').then((module) => ({ default: module.PdfPreview })),
)

const inputClass = controlClassName

const ESTADOS_COBRO: Array<{ valor: '' | EstadoCobroFiltro; texto: string; conteo: keyof ResumenCartera['conteos'] }> = [
  { valor: '', texto: 'Todos', conteo: 'todos' },
  { valor: 'VENCIDO', texto: 'Vencidos', conteo: 'vencido' },
  { valor: 'PENDIENTE', texto: 'Pendientes', conteo: 'pendiente' },
  { valor: 'PARCIAL', texto: 'Parciales', conteo: 'parcial' },
  { valor: 'PAGADO', texto: 'Sin saldo', conteo: 'pagado' },
]

const PASOS = ['Selecciona un DTE', 'Revisa el resumen', 'Visualiza la representación']

const EMPTY_TITLE = 'Ningún DTE coincide con la búsqueda'
const EMPTY_MESSAGE =
  'Prueba otro cliente, número o rango de fechas. Los filtros activos aparecen arriba.'

interface QueryState {
  filters: DocumentFilters
  page: number
  pageSize: number
}

interface TermsTarget {
  id: number
  numeroControl: string
  fechaEmision: string
  condicionPago: PaymentCondition | null
  fechaVencimiento: string | null
  diasCredito: number | null
}

interface TermsAlert {
  kind: 'success' | 'cancelled'
  title: string
  message: string
}

const toTermsTarget = (item: DocumentListItem): TermsTarget => ({
  id: item.id,
  numeroControl: item.numeroControl ?? `Venta ${item.id}`,
  fechaEmision: item.fechaEmision,
  condicionPago: item.condicionPago ?? null,
  fechaVencimiento: item.fechaVencimiento ?? null,
  diasCredito: item.diasCredito ?? null,
})

export function DteRegistrados({ carteraEmpresa = false }: { carteraEmpresa?: boolean }) {
  const [initialRange] = useState(() => getMonthRange())

  const [items, setItems] = useState<DocumentListItem[]>([])
  const [total, setTotal] = useState(0)
  const [resumen, setResumen] = useState<ResumenCartera | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [ventasPendientes, setVentasPendientes] = useState<number[]>([])
  const [edicionCliente, setEdicionCliente] = useState<{ id: number; venta: ClienteVenta } | null>(null)
  const [errorCliente, setErrorCliente] = useState('')
  const [revisionClientes, setRevisionClientes] = useState(0)
  const [entry, setEntry] = useState<DteFileEntry | null>(null)
  const [pendienteFiscal, setPendienteFiscal] = useState<DocumentListItem | null>(null)
  const [fiscalAbierto, setFiscalAbierto] = useState(false), [fiscalOcupado, setFiscalOcupado] = useState(false), [fiscalError, setFiscalError] = useState('')
  const [consultaFiscal, setConsultaFiscal] = useState(false)
  const [fiscalMensaje, setFiscalMensaje] = useState('')
  const claveFiscal = useClaveOperacion()
  const [viewerOpen, setViewerOpen] = useState(false)
  const [consultaSaldo, setConsultaSaldo] = useState<DteCardData | null>(null)
  const [verListaMovil, setVerListaMovil] = useState(true)
  const [esqueletoPara, setEsqueletoPara] = useState<number | null>(null)
  const resultadosRef = useRef<HTMLDivElement | null>(null)
  const saldoTrigger = useRef<HTMLButtonElement | null>(null)
  const [pendingDelete, setPendingDelete] = useState<DocumentListItem | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [selectedTarget, setSelectedTarget] = useState<TermsTarget | null>(null)
  const [assignTarget, setAssignTarget] = useState<TermsTarget | null>(null)
  const [editTarget, setEditTarget] = useState<TermsTarget | null>(null)
  const [termsSaving, setTermsSaving] = useState(false)
  const [termsError, setTermsError] = useState<string | null>(null)
  const [termsAlert, setTermsAlert] = useState<TermsAlert | null>(null)
  const [draft, setDraft] = useState<DocumentFilters>(() => ({
    fechaDesde: initialRange.desde,
    fechaHasta: initialRange.hasta,
  }))
  const [query, setQuery] = useState<QueryState>(() => ({
    filters: { fechaDesde: initialRange.desde, fechaHasta: initialRange.hasta },
    page: 1,
    pageSize: 10,
  }))
  const [refreshKey, setRefreshKey] = useState(0)

  const intentRef = useRef<'search' | 'nav'>('nav')
  const firstDraft = useRef(true)
  const aperturaActual = useRef<AbortController | null>(null)
  const aperturaCliente = useRef<AbortController | null>(null)

  useEffect(() => () => aperturaCliente.current?.abort(), [])

  useEffect(() => {
    const ids = new Set(items.filter((item) => ['01', '03'].includes(item.tipoDte)).map((item) => item.id))
    if (selectedId !== null) ids.add(selectedId)
    if (!ids.size) return
    const controller = new AbortController()
    void ventasSinCliente([...ids], controller.signal).then((resultado) => {
      if (!controller.signal.aborted) {
        setVentasPendientes(resultado)
        setErrorCliente('')
      }
    }).catch((causa: unknown) => {
      if (!controller.signal.aborted) {
        setVentasPendientes([])
        setErrorCliente(causa instanceof Error ? causa.message : 'No se pudo consultar el maestro de clientes.')
      }
    })
    return () => controller.abort()
  }, [items, selectedId, revisionClientes, refreshKey])

  async function abrirCliente(id: number) {
    aperturaCliente.current?.abort()
    const controller = new AbortController()
    aperturaCliente.current = controller
    setErrorCliente('')
    try {
      const venta = await receptorDeVenta(id, controller.signal)
      if (controller.signal.aborted) return
      if (venta.existe) {
        setVentasPendientes((actuales) => actuales.filter((actual) => actual !== id))
        return
      }
      setEdicionCliente({ id, venta })
    } catch (causa) {
      if (!controller.signal.aborted)
        setErrorCliente(causa instanceof Error ? causa.message : 'No se pudo abrir la ficha del receptor.')
    }
  }

  const document = entry?.document ?? null
  const cargandoDetalle = entry !== null && selectedId !== null && entry.id !== String(selectedId)
  const mostrarEsqueleto = cargandoDetalle && esqueletoPara === selectedId
  // Cargas de menos de 300 ms no muestran esqueleto, para evitar un parpadeo.
  useEffect(() => {
    if (!cargandoDetalle) return
    const id = window.setTimeout(() => setEsqueletoPara(selectedId), 300)
    return () => window.clearTimeout(id)
  }, [cargandoDetalle, selectedId])
  const pdf = useGeneratedPdf(document)
  const currentStep = !entry ? 1 : viewerOpen ? 3 : 2
  const hasFilters = Object.values(query.filters).some((value) => Boolean(value && value.trim()))

  const aplicar = useCallback((filters: DocumentFilters) => {
    intentRef.current = 'search'
    setQuery((q) => ({ ...q, filters, page: 1 }))
  }, [])

  // Debounce de 400 ms: aplica el borrador al dejar de escribir (se omite en el montaje).
  useEffect(() => {
    if (firstDraft.current) {
      firstDraft.current = false
      return
    }
    const id = window.setTimeout(() => aplicar(draft), 400)
    return () => window.clearTimeout(id)
  }, [draft, aplicar])

  const cargar = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true)
      setError(null)
      try {
        const res = await listDocuments(
          { ...query.filters, page: query.page, pageSize: query.pageSize, incluirResumen: true },
          signal,
        )
        if (signal?.aborted) return
        setItems(res.items)
        setTotal(res.total)
        setResumen(res.resumen ?? null)
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || signal?.aborted) return
        setResumen(null)
        setError(err instanceof Error ? err.message : 'No se pudo cargar los documentos.')
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [query],
  )

  useEffect(() => {
    const controller = new AbortController()
    void cargar(controller.signal)
    return () => controller.abort()
  }, [cargar, refreshKey])

  useEffect(() => () => aperturaActual.current?.abort(), [])

  const abrir = useCallback(async (item: DocumentListItem) => {
    aperturaActual.current?.abort()
    const apertura = new AbortController()
    aperturaActual.current = apertura
    setSelectedId(item.id)
    setEsqueletoPara(null)
    setError(null)
    if (item.estado === 'PendienteFiscal') { setEntry(null); setSelectedTarget(toTermsTarget(item)); setPendienteFiscal(item); return }
    setPendienteFiscal(null)
    // El detalle anterior permanece hasta que llegue el nuevo: vaciarlo devolvía la vista a la lista general.
    try {
      const [json, detalleFiscal] = await Promise.all([getDocumentJson(item.id, apertura.signal), getDocumentFiscalDetail(item.id, apertura.signal)])
      if (apertura.signal.aborted) return
      const doc = validarEstructuraDte(json)
      if (detalleFiscal.selloRecibido) doc.selloRecibido = detalleFiscal.selloRecibido
      setSelectedTarget(toTermsTarget(item))
      setEntry({
        id: String(item.id),
        fileName: nombreArchivoPdf(doc),
        size: 0,
        raw: json,
        document: doc,
        error: null,
        warnings: [],
      })
    } catch (err) {
      if (apertura.signal.aborted) return
      setEntry(null)
      setSelectedTarget(null)
      setError(err instanceof Error ? err.message : 'No se pudo abrir el documento.')
    }
  }, [])

  const enfocarAccionVisible = useCallback((etiqueta: string | null) => {
    if (!etiqueta) return
    const acciones = resultadosRef.current?.querySelectorAll<HTMLButtonElement>('button[aria-label]')
    const accion = acciones && [...acciones].find(boton =>
      boton.getAttribute('aria-label') === etiqueta && boton.getClientRects().length > 0)
    accion?.focus({ preventScroll: true })
  }, [])

  const enfocarDisparadorSaldo = useCallback(() => {
    const activo = window.document.activeElement
    if (activo && activo !== window.document.body) return
    enfocarAccionVisible(saldoTrigger.current?.getAttribute('aria-label') ?? null)
  }, [enfocarAccionVisible])

  const cerrarConsultaSaldo = useCallback(() => {
    setConsultaSaldo(null)
    window.requestAnimationFrame(enfocarDisparadorSaldo)
    window.setTimeout(enfocarDisparadorSaldo, 200)
    window.setTimeout(enfocarDisparadorSaldo, 600)
  }, [enfocarDisparadorSaldo])

  const eliminar = useCallback(
    async (item: DocumentListItem) => {
      setDeletingId(item.id)
      setError(null)
      try {
        await deleteDocument(item.id)
        if (selectedId === item.id) {
          aperturaActual.current?.abort()
          setSelectedId(null)
          setSelectedTarget(null)
          setEntry(null)
          setViewerOpen(false)
          setAssignTarget(null)
          setEditTarget(null)
          setTermsError(null)
        }
        intentRef.current = 'nav'
        if (items.length === 1 && query.page > 1) {
          setQuery((q) => ({ ...q, page: q.page - 1 }))
        } else {
          setRefreshKey((k) => k + 1)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo eliminar el documento.')
      } finally {
        setDeletingId(null)
      }
    },
    [items.length, query.page, selectedId],
  )

  const confirmarEliminar = useCallback(async () => {
    if (!pendingDelete) return
    setConfirming(true)
    await eliminar(pendingDelete)
    setConfirming(false)
    setPendingDelete(null)
  }, [pendingDelete, eliminar])

  const abrirAsignacion = useCallback((target: TermsTarget | null) => {
    if (!target) return
    setTermsError(null)
    setAssignTarget(target)
  }, [])

  const abrirEdicion = useCallback((target: TermsTarget | null) => {
    if (!target || target.condicionPago !== 'CREDITO') return
    setTermsError(null)
    setEditTarget(target)
  }, [])

  const cancelarAsignacion = useCallback(() => {
    setAssignTarget(null)
    setTermsError(null)
    setTermsAlert({
      kind: 'cancelled',
      title: 'Condición no asignada',
      message: 'No se asignó la condición de pago; el documento no fue modificado.',
    })
  }, [])

  const cancelarEdicion = useCallback(() => {
    setEditTarget(null)
    setTermsError(null)
    setTermsAlert({
      kind: 'cancelled',
      title: 'Cambios no guardados',
      message: 'La fecha de vencimiento no fue modificada.',
    })
  }, [])

  const aplicarCondicionGuardada = useCallback((target: TermsTarget, info: {
    condicionPago: PaymentCondition
    fechaVencimiento: string | null
    diasCredito: number | null
    fechaEmision: string
  }) => {
    setSelectedTarget({
      ...target,
      fechaEmision: info.fechaEmision,
      condicionPago: info.condicionPago,
      fechaVencimiento: info.fechaVencimiento,
      diasCredito: info.diasCredito,
    })
    intentRef.current = 'nav'
    setRefreshKey((k) => k + 1)
  }, [])

  const confirmarAsignacion = useCallback(
    async (terms: PaymentTermsInput) => {
      if (!assignTarget) return

      setTermsSaving(true)
      setTermsError(null)
      try {
        const info = await assignPaymentTerms(assignTarget.id, terms)
        aplicarCondicionGuardada(assignTarget, info)
        setAssignTarget(null)
        setTermsAlert({
          kind: 'success',
          title: 'Condición asignada',
          message: info.fechaVencimiento
            ? `La condición de pago se registró como ${PAYMENT_CONDITION_LABELS[info.condicionPago]}, con vencimiento el ${formatIsoDateLong(info.fechaVencimiento)}.`
            : `La condición de pago se registró como ${PAYMENT_CONDITION_LABELS[info.condicionPago]}.`,
        })
      } catch (err) {
        setTermsError(err instanceof Error ? err.message : 'No se pudo asignar la condición de pago.')
      } finally {
        setTermsSaving(false)
      }
    },
    [assignTarget, aplicarCondicionGuardada],
  )

  const confirmarEdicion = useCallback(
    async (fechaVencimiento: string) => {
      if (!editTarget) return

      setTermsSaving(true)
      setTermsError(null)
      try {
        const info = await updateDueDate(editTarget.id, fechaVencimiento)
        aplicarCondicionGuardada(editTarget, info)
        setEditTarget(null)
        setTermsAlert({
          kind: 'success',
          title: 'Vencimiento actualizado',
          message: `La fecha de vencimiento se actualizó al ${formatIsoDateLong(info.fechaVencimiento)}.`,
        })
      } catch (err) {
        setTermsError(err instanceof Error ? err.message : 'No se pudo actualizar la fecha de vencimiento.')
      } finally {
        setTermsSaving(false)
      }
    },
    [editTarget, aplicarCondicionGuardada],
  )

  /** Cliente e importe del documento, para las ventanas de condición y vencimiento. */
  const contextoDe = (id: number) => {
    const item = items.find((i) => i.id === id)
    return item && `${item.receptorNombre} · ${formatMoney(item.totalPagar, item.moneda ?? 'USD')}`
  }

  const cardData: DteCardData[] = items.map((item) => ({
    id: item.id,
    tipoDte: item.tipoDte,
      version: item.version,
    identificador: item.numeroControl ?? `Venta ${item.id}`,
    pendienteFiscal: item.estado === 'PendienteFiscal',
    cliente: item.receptorNombre,
    importe: item.totalPagar,
    saldo: item.saldoPendiente,
    retencion: item.retencionAplicada,
    moneda: item.moneda,
    fechaEmision: item.fechaEmision,
    condicionPago: item.condicionPago ?? null,
    fechaVencimiento: item.fechaVencimiento ?? null,
    diasCredito: item.diasCredito ?? null,
  }))

  const onSelectCard = useCallback(
    (card: DteCardData) => {
      const item = items.find((i) => i.id === card.id)
      if (item) {
        setVerListaMovil(false)
        void abrir(item)
      }
    },
    [items, abrir],
  )

  const onDeleteCard = useCallback(
    (card: DteCardData) => {
      const item = items.find((i) => i.id === card.id)
      if (item) setPendingDelete(item)
    },
    [items],
  )

  const cerrarDetalle = () => {
    const etiqueta = selectedTarget ? `Ver detalle de ${selectedTarget.numeroControl}` : null
    aperturaActual.current?.abort()
    setSelectedId(null)
    setSelectedTarget(null)
    setPendienteFiscal(null)
    setEntry(null)
    setViewerOpen(false)
    setVerListaMovil(true)
    window.requestAnimationFrame(() => enfocarAccionVisible(etiqueta))
  }

  const buscar = () => aplicar(draft)
  const verPendientes = () => {
    const filtros: DocumentFilters = { condicionPago: 'PENDIENTE' }
    setDraft(filtros)
    aplicar(filtros)
  }
  const limpiar = () => {
    // Igual que la carga inicial: limpia los demás filtros y vuelve al mes en curso.
    const range = getMonthRange()
    setDraft({ fechaDesde: range.desde, fechaHasta: range.hasta })
  }
  const actualizar = useCallback(() => {
    intentRef.current = 'nav'
    setRefreshKey((k) => k + 1)
  }, [])
  const setPage = (page: number) => {
    intentRef.current = 'nav'
    setQuery((q) => ({ ...q, page: Math.max(1, page) }))
  }
  const setPageSize = (pageSize: number) => {
    intentRef.current = 'nav'
    setQuery((q) => ({ ...q, pageSize, page: 1 }))
  }
  const setCampo = (campo: keyof DocumentFilters, valor: string) => {
    setDraft((d) => ({ ...d, [campo]: valor }))
  }

  const filtrarPorCobro = (estadoCobro: string) => {
    const siguiente = { ...draft, estadoCobro }
    setDraft(siguiente)
    aplicar(siguiente)
  }

  const quitarFiltro = (campo: keyof DocumentFilters) => {
    const siguiente = { ...query.filters }
    delete siguiente[campo]
    setDraft(siguiente)
    aplicar(siguiente)
  }

  const chips: Array<{ campo: keyof DocumentFilters; etiqueta: string }> = []
  if (query.filters.cliente) chips.push({ campo: 'cliente', etiqueta: `Cliente: ${query.filters.cliente}` })
  if (query.filters.numeroControl) chips.push({ campo: 'numeroControl', etiqueta: `DTE: ${query.filters.numeroControl}` })
  if (query.filters.codigoGeneracion) chips.push({ campo: 'codigoGeneracion', etiqueta: `Código: ${query.filters.codigoGeneracion}` })
  if (query.filters.condicionPago) {
    const condicion = query.filters.condicionPago
    const etiqueta = condicion === 'PENDIENTE'
      ? 'Pendiente de asignación'
      : condicion === 'CREDITO' ? 'Crédito' : 'Contado'
    chips.push({ campo: 'condicionPago', etiqueta: `Condición: ${etiqueta}` })
  }
  if (query.filters.vencimientoDesde) chips.push({ campo: 'vencimientoDesde', etiqueta: `Vence desde: ${formatIsoDateShort(query.filters.vencimientoDesde)}` })
  if (query.filters.vencimientoHasta) chips.push({ campo: 'vencimientoHasta', etiqueta: `Vence hasta: ${formatIsoDateShort(query.filters.vencimientoHasta)}` })
  if (query.filters.fechaDesde && query.filters.fechaDesde !== initialRange.desde) chips.push({ campo: 'fechaDesde', etiqueta: `Emisión desde: ${formatIsoDateShort(query.filters.fechaDesde)}` })
  if (query.filters.fechaHasta && query.filters.fechaHasta !== initialRange.hasta) chips.push({ campo: 'fechaHasta', etiqueta: `Emisión hasta: ${formatIsoDateShort(query.filters.fechaHasta)}` })

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Documentos"
        title="DTE registrados"
        description="Busca un DTE, revisa su estado y registra cobros."
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate" role="status">
          {loading ? 'Buscando…' : `${total} DTE${total === 1 ? '' : 's'}`}
        </span>
        <Plegable titulo="Cómo funciona" className="text-xs text-slate" tituloClassName="font-medium text-link">
          <div className="mt-2 rounded-lg border border-line bg-white px-3 py-2">
            <Steps current={currentStep} items={PASOS} />
          </div>
        </Plegable>
      </div>

      <div className="space-y-1.5">
        <FiltroEstados etiqueta="Filtrar por estado de cobro" valor={query.filters.estadoCobro ?? ''} alCambiar={filtrarPorCobro}
          opciones={ESTADOS_COBRO.map(({ valor, texto, conteo }) => ({ valor, texto, cantidad: resumen?.conteos[conteo] }))} />
        <p className="text-xs text-slate">
          Pendientes: sin cobros. Parciales: con cobros y saldo. Los vencidos también cuentan en uno de esos dos.
        </p>
      </div>

      {error || (!loading && !resumen) ? null : (
        <Card className="px-4 py-3 sm:px-5">
          <section aria-label="Saldo de los DTE filtrados" aria-busy={loading} className={loading && resumen ? 'opacity-60' : ''}>
            {resumen ? (
              <ResumenSaldos totales={resumen.totales} vacio="No hay saldo pendiente con estos filtros." />
            ) : loading ? (
              <>
                <span className="sr-only">Calculando saldos…</span>
                <Skeleton className="h-14 w-full" />
              </>
            ) : null}
            {resumen?.totales.length ? (
              <p className="mt-1 text-xs text-slate">
                Ventas que coinciden con los filtros, con emisión{' '}
                {query.filters.fechaDesde ? `desde ${formatIsoDateShort(query.filters.fechaDesde)}` : 'sin fecha inicial'}
                {query.filters.fechaHasta ? ` hasta ${formatIsoDateShort(query.filters.fechaHasta)}` : ''}.
              </p>
            ) : null}
          </section>
        </Card>
      )}

      <Card className="overflow-hidden">
        <SectionHeader
          title="Buscar y filtrar"
          description="La búsqueda se aplica al escribir. Los filtros avanzados quedan plegados."
          action={
            <Button variant="ghost" size="sm" onClick={verPendientes}>
              Ver pendientes de asignación
            </Button>
          }
        />

        <div className="space-y-3 px-4 pb-3 sm:px-5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Field label="Cliente" htmlFor="filtro-cliente">
              <Input
                id="filtro-cliente"
                className={inputClass}
                placeholder="Nombre o NIT"
                value={draft.cliente ?? ''}
                onChange={(e) => setCampo('cliente', e.target.value)}
              />
            </Field>
            <Field label="Número de DTE" htmlFor="filtro-numero-control">
              <Input
                id="filtro-numero-control"
                className={inputClass}
                placeholder="Ej. DTE-03-M001…"
                value={draft.numeroControl ?? ''}
                onChange={(e) => setCampo('numeroControl', e.target.value)}
              />
            </Field>
            <Field label="Condición de pago" htmlFor="filtro-condicion">
              <SelectInput
                id="filtro-condicion"
                className={inputClass}
                value={draft.condicionPago ?? ''}
                onChange={(e) => setCampo('condicionPago', e.target.value)}
              >
                <option value="">Todas las condiciones</option>
                <option value="CONTADO">Contado</option>
                <option value="CREDITO">Crédito</option>
                <option value="PENDIENTE">Pendiente de asignación</option>
              </SelectInput>
            </Field>
          </div>

          <CollapsibleSection
            title="Filtros avanzados"
            summary={`Emisión ${formatIsoDateShort(draft.fechaDesde)}–${formatIsoDateShort(draft.fechaHasta)}${draft.codigoGeneracion ? ' · Código de generación' : ''}`}
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Código de generación" htmlFor="filtro-codigo-generacion">
                <Input
                  id="filtro-codigo-generacion"
                  className={inputClass}
                  placeholder="Ej. 628433F1…"
                  value={draft.codigoGeneracion ?? ''}
                  onChange={(e) => setCampo('codigoGeneracion', e.target.value)}
                />
              </Field>
              <Field label="Emisión desde" htmlFor="filtro-emision-desde">
                <DateInput
                  id="filtro-emision-desde"
                  className={inputClass}
                 
                  value={draft.fechaDesde ?? ''} max={draft.fechaHasta || undefined}
                  onChange={(e) => setCampo('fechaDesde', e.target.value)}
                />
              </Field>
              <Field label="Emisión hasta" htmlFor="filtro-emision-hasta">
                <DateInput
                  id="filtro-emision-hasta"
                  className={inputClass}
                 
                  value={draft.fechaHasta ?? ''} min={draft.fechaDesde || undefined}
                  onChange={(e) => setCampo('fechaHasta', e.target.value)}
                />
              </Field>
              <Field label="Vence desde" htmlFor="filtro-vencimiento-desde">
                <DateInput
                  id="filtro-vencimiento-desde"
                  className={inputClass}
                 
                  value={draft.vencimientoDesde ?? ''} max={draft.vencimientoHasta || undefined}
                  onChange={(e) => setCampo('vencimientoDesde', e.target.value)}
                />
              </Field>
              <Field label="Vence hasta" htmlFor="filtro-vencimiento-hasta">
                <DateInput
                  id="filtro-vencimiento-hasta"
                  className={inputClass}
                 
                  value={draft.vencimientoHasta ?? ''} min={draft.vencimientoDesde || undefined}
                  onChange={(e) => setCampo('vencimientoHasta', e.target.value)}
                />
              </Field>
            </div>
          </CollapsibleSection>

          {chips.length ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium uppercase tracking-[0.06em] text-slate">Filtros activos</span>
              {chips.map((chip) => (
                <BotonBase unstyled
                  key={chip.campo}
                  type="button"
                  onClick={() => quitarFiltro(chip.campo)}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-soft px-2 py-0.5 text-xs text-navy transition-colors hover:border-navy/40"
                >
                  {chip.etiqueta}
                  <span aria-hidden="true">×</span>
                </BotonBase>
              ))}
            </div>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
            <Button variant="secondary" size="sm" onClick={limpiar} className="w-full sm:w-auto">
              Limpiar
            </Button>
            <Button size="sm" variant="secondary" onClick={buscar} className="w-full sm:w-auto">
              Buscar
            </Button>
          </div>
        </div>
      </Card>

      {errorCliente ? <ErrorState message={errorCliente} /> : null}
      <div className={`grid grid-cols-1 items-start gap-4 ${entry ? 'lg:grid-cols-12' : ''}`}>
        <div ref={resultadosRef} className={`min-w-0 ${entry && !verListaMovil ? 'hidden lg:block' : ''} ${entry ? 'lg:col-span-5 xl:col-span-4' : ''}`}>
          <Card className="overflow-hidden">
            <CardHeader
              title="Resultados"
              description={loading ? 'Buscando…' : `${total} DTE encontrado${total === 1 ? '' : 's'}`}
              action={
                <Button variant="secondary" size="sm" onClick={actualizar}>
                  Actualizar lista
                </Button>
              }
            />
            <DocumentList
              registered
              items={cardData}
              total={total}
              loading={loading}
              error={error}
              selectedId={selectedId}
              deletingId={deletingId}
              page={query.page}
              pageSize={query.pageSize}
              hasFilters={hasFilters}
              emptyState={
                <div className="px-4 py-8">
                  <EmptySearchIllustration className="mx-auto h-[140px] w-[180px]" />
                  <h3 className="mt-3 text-center font-display text-[15px] font-semibold text-navy">{EMPTY_TITLE}</h3>
                  <p className="mx-auto mt-1.5 max-w-md text-center text-[12px] leading-relaxed text-slate">
                    {EMPTY_MESSAGE}
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <Tip icon={<SearchIcon className="h-4 w-4" />} label="Revisa los términos de búsqueda" />
                    <Tip icon={<FilterIcon className="h-4 w-4" />} label="Ajusta los filtros seleccionados" />
                    <Tip icon={<RefreshIcon className="h-4 w-4" />} label="Intenta una nueva búsqueda" />
                  </div>
                </div>
              }
              onSelect={onSelectCard}
              accionCliente={(item) => ventasPendientes.includes(Number(item.id))
                ? () => void abrirCliente(Number(item.id)) : undefined}
              onSaldo={(item, trigger) => {
                saldoTrigger.current = trigger
                setConsultaSaldo(item)
              }}
              onDelete={onDeleteCard}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              onRetry={actualizar}
            />
          </Card>
          {fiscalMensaje && <p role="status" className="mt-3 text-sm text-success">{fiscalMensaje}</p>}
          {!entry && !pendienteFiscal ? (
            <Card className="mt-4 flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-soft text-navy">
                <FileIcon className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-[14px] font-semibold text-navy">Selecciona un DTE para continuar</h2>
                <p className="mt-0.5 text-xs text-slate">
                  Elige un documento de la lista para revisar su resumen, condición de pago y representación gráfica.
                </p>
              </div>
            </Card>
          ) : null}
        </div>

        {pendienteFiscal && <div className={`min-w-0 space-y-4 lg:col-span-7 xl:col-span-8 ${verListaMovil ? 'hidden lg:block' : ''}`}>
          <Button size="sm" variant="secondary" onClick={cerrarDetalle}>Volver a resultados</Button>
          <Card className="space-y-3 p-4"><h2 className="font-semibold">{pendienteFiscal.receptorNombre} · Venta {pendienteFiscal.id}</h2>
            <p className="rounded-lg bg-warning-soft p-3 text-sm text-warning" role="status">Datos fiscales pendientes. Completa los datos para descargar o imprimir el DTE.</p>
            {carteraEmpresa && <Button onClick={() => { setFiscalError(''); setFiscalAbierto(true) }}>Completar datos fiscales</Button>}
          </Card>
          <CuentasPorCobrarPanel key={pendienteFiscal.id} id={pendienteFiscal.id} tipo={pendienteFiscal.tipoDte} cliente={pendienteFiscal.receptorNombre}
            condicion={pendienteFiscal.condicionPago ?? null} vencimiento={pendienteFiscal.fechaVencimiento ?? null} onCambio={actualizar} />
        </div>}
        {entry ? (
          <div className={`min-w-0 space-y-4 lg:col-span-7 xl:col-span-8 ${verListaMovil ? 'hidden lg:block' : ''}`}>
            <Button size="sm" variant="secondary" className="lg:hidden" onClick={() => setVerListaMovil(true)}>
              <ChevronLeftIcon className="h-4 w-4" />
              Volver a resultados
            </Button>
            <Button size="sm" variant="secondary" className="hidden lg:inline-flex" onClick={cerrarDetalle}>
              Cerrar detalle
            </Button>
            <p className="sr-only" role="status">{mostrarEsqueleto ? 'Cargando el DTE…' : ''}</p>
            {mostrarEsqueleto ? <DetalleSkeleton /> : (
            <div className="space-y-4" inert={cargandoDetalle} aria-busy={cargandoDetalle}>
              {selectedTarget && entry.document ? (
                <CuentasPorCobrarPanel key={selectedTarget.id} id={selectedTarget.id}
                  puedeGestionarAnticipo={carteraEmpresa}
                  tipo={entry.document.identificacion.tipoDte} cliente={entry.document.receptor.nombre}
                  condicion={selectedTarget.condicionPago} vencimiento={selectedTarget.fechaVencimiento}
                  asignar={() => abrirAsignacion(selectedTarget)} onCambio={actualizar} />
              ) : null}

              {carteraEmpresa && !selectedTarget && selectedId != null && <RespaldosDevolucion documentoId={selectedId} />}

              <DocumentSummary entry={entry} accionReceptor={selectedId && ventasPendientes.includes(selectedId)
                ? <Button size="sm" variant="secondary" onClick={() => void abrirCliente(selectedId)}>Guardar como cliente</Button>
                : undefined} />
              {selectedTarget ? (
                <PaymentTermsCard
                  condicionPago={selectedTarget.condicionPago}
                  fechaEmision={entry.document?.identificacion.fecEmi ?? selectedTarget.fechaEmision}
                  fechaVencimiento={selectedTarget.fechaVencimiento}
                  diasCredito={selectedTarget.diasCredito}
                  onAssign={() => abrirAsignacion(selectedTarget)}
                  onEdit={() => abrirEdicion(selectedTarget)}
                  busy={termsSaving}
                />
              ) : null}
              <Card className="px-4 py-2.5 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-navy">Representación gráfica</p>
                    <p className="mt-0.5 text-xs text-slate">
                      Abre, imprime o descarga el documento en una ventana modal.
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setViewerOpen(true)} disabled={pdf.status === 'loading'}>
                    {pdf.status === 'loading' ? 'Generando…' : 'Ver representación'}
                  </Button>
                </div>
                {pdf.status === 'error' ? (
                  <p className="mt-1.5 text-xs text-danger">{pdf.error}</p>
                ) : null}
              </Card>
            </div>
            )}
          </div>
        ) : null}
      </div>

      {fiscalAbierto && pendienteFiscal && <DatosFiscalesDialog ocupado={fiscalOcupado} error={fiscalError} consultar={consultaFiscal} cerrar={() => { setFiscalAbierto(false); setConsultaFiscal(false) }} confirmar={async (datos: DatosFiscalesCaptura) => {
        const captura = { revisionFiscal: 0, datosFiscales: { codigoGeneracion: datos.codigoGeneracion, numeroControl: datos.numeroControl, selloRecibido: datos.selloRecepcion } }
        setFiscalOcupado(true); setFiscalError('')
        try { await completarDatosFiscales(pendienteFiscal.id, { ...captura, clave: claveFiscal({ id: pendienteFiscal.id, ...captura }) }); setFiscalAbierto(false); setPendienteFiscal(null); setSelectedId(null); setVerListaMovil(true); setFiscalMensaje('Datos fiscales registrados.'); actualizar() }
        catch (e) { setConsultaFiscal(e instanceof ApiError && e.status === 409); setFiscalError(mensajeConflictoDte(e) ?? (e instanceof Error ? e.message : 'No pudimos confirmar los datos. Vuelve a intentar con la misma captura.')) }
        finally { setFiscalOcupado(false) }
      }} />}

      {edicionCliente ? <ClienteDialog key={edicionCliente.id} venta={edicionCliente.venta} documentoId={edicionCliente.id}
        cerrar={() => setEdicionCliente(null)} guardado={() => {
          setVentasPendientes([])
          setRevisionClientes((revision) => revision + 1)
          setEdicionCliente(null)
        }} /> : null}
      {consultaSaldo ? (
        <FormDialog open title="Resumen de la venta" size="lg" onClose={cerrarConsultaSaldo}
          returnFocusTo={saldoTrigger}
          subtitle={`${consultaSaldo.identificador} · ${consultaSaldo.cliente}`}
          footer={<Button variant="secondary" onClick={cerrarConsultaSaldo}>Cerrar</Button>}>
          <CuentasPorCobrarPanel id={Number(consultaSaldo.id)} tipo={consultaSaldo.tipoDte} soloConsulta />
        </FormDialog>
      ) : null}

      <Modal
        open={viewerOpen}
        title="Representación gráfica del DTE"
        subtitle={
          document ? `DTE-${document.identificacion.tipoDte} · ${document.identificacion.numeroControl}` : undefined
        }
        onClose={() => setViewerOpen(false)}
      >
        {pdf.status === 'loading' ? (
          <div className="flex min-h-[320px] items-center justify-center">
            <SpinnerIcon className="h-6 w-6 text-navy" />
          </div>
        ) : pdf.status === 'error' ? (
          <div className="flex min-h-[200px] flex-col items-center justify-center gap-2 px-6 py-10 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger-soft text-danger">
              <AlertIcon className="h-5 w-5" />
            </span>
            <p className="text-[12.5px] text-danger">{pdf.error}</p>
          </div>
        ) : pdf.status === 'ready' && pdf.estandar && pdf.institucional && document ? (
          <Suspense
            fallback={
              <div className="flex min-h-[320px] items-center justify-center">
                <SpinnerIcon className="h-6 w-6 text-navy" />
              </div>
            }
          >
            <div data-sin-color>
              <PdfPreview
                variants={{ estandar: pdf.estandar, institucional: pdf.institucional }}
                fileName={nombreArchivoPdf(document)}
                title="Vista del documento"
                subtitle="Documento guardado en tu cuenta"
              />
            </div>
          </Suspense>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={deleteConfirmText.title}
        message={deleteConfirmText.message}
        loading={confirming}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmarEliminar()}
      />

      {assignTarget ? (
        <PaymentConditionDialog
          key={assignTarget.id}
          open
          mode="assign"
          documentLabel={assignTarget.numeroControl}
          contexto={contextoDe(assignTarget.id)}
          fechaEmision={assignTarget.fechaEmision}
          saving={termsSaving}
          serverError={termsError}
          onCancel={cancelarAsignacion}
          onConfirm={(terms) => void confirmarAsignacion(terms)}
        />
      ) : null}

      {editTarget ? (
        <EditDueDateDialog
          key={editTarget.id}
          open
          documentLabel={editTarget.numeroControl}
          contexto={contextoDe(editTarget.id)}
          fechaEmision={editTarget.fechaEmision}
          fechaVencimientoActual={editTarget.fechaVencimiento}
          saving={termsSaving}
          serverError={termsError}
          onCancel={cancelarEdicion}
          onConfirm={(fecha) => void confirmarEdicion(fecha)}
        />
      ) : null}

      <AlertDialog
        open={termsAlert !== null}
        title={termsAlert?.title ?? ''}
        message={termsAlert?.message ?? ''}
        buttonLabel="Entendido"
        illustration={
          termsAlert?.kind === 'success' ? (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-soft text-teal">
              <CheckIcon className="h-7 w-7" />
            </span>
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-warn-soft text-warn">
              <AlertIcon className="h-7 w-7" />
            </span>
          )
        }
        onClose={() => setTermsAlert(null)}
      />
    </div>
  )
}

function Tip({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-line bg-white px-2.5 py-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-mist text-slate">{icon}</span>
      <span className="text-xs leading-snug text-slate">{label}</span>
    </div>
  )
}
import { RespaldosDevolucion } from '../components/RespaldosDevolucion'
