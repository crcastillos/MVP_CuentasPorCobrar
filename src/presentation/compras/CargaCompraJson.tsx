import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { confirmarCompra, previsualizarCompra, type DestinoCompra, type ResumenCompra, type RevisionCompra } from '../../infrastructure/http/compras'
import { condicionesOperacion } from '../../infrastructure/catalogs'
import { FlujoProveedor } from '../proveedores/ProveedoresPanel'
import { BarraAcciones } from '../ui/BarraAcciones'
import { sinPuntoFinal } from '../ui/formatos'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Field } from '../ui/Field'
import { InfoNote, PageHeader } from '../ui/Layout'
import { SearchIcon } from '../ui/Icons'
import { ErrorState } from '../ui/States'
import { CoincidenciaCompra, DatosCompra, OrigenCompra, SelectorDestino } from './compraUi'
import { fechaCompra, unidadCompra } from './formatCompra'
import { Money } from '../ui/Money'
import { controlClassName } from '../ui/controls'
import { Input } from '@/presentation/shadcn/ui/input'
import { CheckboxInput } from '../ui/CheckboxInput'

type Resultado = { tipo: 'registrada' | 'repetida'; id: number }
export function CargaCompraJson({ volver, verCompra }: { volver: () => void; verCompra: (id: number) => void }) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [revision, setRevision] = useState<RevisionCompra | null>(null)
  const [destinos, setDestinos] = useState<Partial<Record<number, DestinoCompra>>>({})
  const [receptorConfirmado, setReceptorConfirmado] = useState(false)
  const [proveedor, setProveedor] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [incierto, setIncierto] = useState(false)
  const [conflicto, setConflicto] = useState(false)
  const [coincidencia, setCoincidencia] = useState<ApiError>()
  const [evidencia, setEvidencia] = useState('')
  const [error, setError] = useState('')
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [validar, setValidar] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)
  const receptor = useRef<HTMLButtonElement>(null)

  useEffect(() => { titulo.current?.focus() }, [revision, resultado])

  function reiniciar() {
    setDestinos({})
    setRevision(null)
    setReceptorConfirmado(false)
    setResultado(null)
    setError('')
    setConflicto(false)
    setIncierto(false)
    setValidar(false)
    setCoincidencia(undefined)
    setEvidencia('')
  }

  async function revisar() {
    if (!archivo || ocupado) return
    setError('')
    setConflicto(false)
    setOcupado(true)
    try {
      setRevision(await previsualizarCompra(archivo))
    } catch (causa) {
      setError(causa instanceof ApiError && causa.status === 400 ? causa.message
        : causa instanceof ApiError && causa.status === 413 ? 'El archivo supera el tamaño máximo admitido de 6 MB.'
        : 'No pudimos leer el archivo. Selecciona el JSON original.')
    } finally { setOcupado(false) }
  }

  async function guardar() {
    if (ocupado || !revision?.comprobante) return
    if (revision.requiereConfirmarReceptor && !receptorConfirmado) {
      setValidar(true)
      receptor.current?.focus()
      return
    }
    const sinDestino = revision.lineas.find(l => !destinos[l.numero])
    if (sinDestino) {
      setValidar(true)
      document.getElementById('destino-' + sinDestino.numero)?.focus()
      return
    }
    setOcupado(true)
    setGuardando(true)
    setError('')
    setIncierto(false)
    try {
      const { compraId } = await confirmarCompra(revision.comprobante, receptorConfirmado,
        revision.lineas.map(l => ({ numero: l.numero, destino: destinos[l.numero]! })), evidencia.trim() || undefined)
      setResultado({ tipo: 'registrada', id: compraId })
    } catch (causa) {
      if (causa instanceof ApiError && causa.codigo === 'COMPRA_REGISTRADA' && causa.recursoId) {
        setResultado({ tipo: 'repetida', id: causa.recursoId })
      } else if (causa instanceof ApiError && (causa.codigo === 'COMPRA_DATOS_DISTINTOS' || causa.codigo === 'COMPRA_COINCIDENCIA_PROBABLE')) {
        setCoincidencia(causa)
        setConflicto(causa.codigo === 'COMPRA_DATOS_DISTINTOS')
        setError(causa.message)
      } else if (causa instanceof ApiError && causa.status === 400) {
        setError(causa.message)
        if (causa.campo === 'comprobante') {
          setRevision(null)
          setError('La revisión venció. Revisa el archivo de nuevo. Tu clasificación sigue aquí.')
        }
      } else if (causa instanceof ApiError && causa.status === 403) {
        setError('Tu cuenta no puede registrar compras en esta empresa.')
      } else {
        setIncierto(true)
        setError('No pudimos confirmar si se guardó la compra. Vuelve a intentarlo.')
      }
    } finally {
      setGuardando(false)
      setOcupado(false)
    }
  }

  return <section className="space-y-4">
    <PageHeader title={resultado ? 'Resultado de la compra' : revision ? 'Revisar compra' : 'Cargar JSON'}
      badge={<OrigenCompra manual={false} />} titleRef={titulo} />
    <Card className="space-y-4 p-4">
      {revision ? <ResumenJson compra={revision} /> : <Field label="Archivo JSON de compra" htmlFor="archivo-compra">
        <Input id="archivo-compra" type="file" accept=".json,application/json" disabled={ocupado} className="max-w-full"
          onChange={e => { setArchivo(e.target.files?.[0] ?? null); reiniciar() }} />
        {archivo && <p className="text-sm [overflow-wrap:anywhere]">Archivo seleccionado: {archivo.name}</p>}
      </Field>}
      {revision && !resultado && !conflicto && <fieldset className="min-w-0 space-y-4" disabled={ocupado || incierto}>
        <InfoNote>La confirmación registra la compra. La situación financiera se revisa en Cuentas por pagar cuando corresponda. Las existencias se actualizan al confirmar la recepción física en Bodega.</InfoNote>
        {revision.requiereConfirmarReceptor && <div className="space-y-2">
          <p>El documento no identifica a la empresa receptora. Confirma que corresponde a {sinPuntoFinal(revision.empresa)}.</p>
          <label className="flex items-start gap-2">
            <CheckboxInput ref={receptor} checked={receptorConfirmado}
              aria-invalid={validar && !receptorConfirmado}
              aria-describedby={validar && !receptorConfirmado ? 'confirmar-receptor-error' : undefined}
              onChange={e => setReceptorConfirmado(e.target.checked)} />
            Confirmar que corresponde a esta empresa
          </label>
          {validar && !receptorConfirmado && <p id="confirmar-receptor-error" role="alert" className="text-sm text-danger">
            Confirma la empresa receptora antes de continuar.
          </p>}
        </div>}
        {revision.comprobante && <section className="space-y-2" aria-label="Destino de las líneas">
          <h2 className="font-semibold">Destino de las líneas</h2>
          <p className="text-sm text-slate">Elige un destino para cada línea. Confirma la recepción física desde Inventario.</p>
          {revision.lineas.map(l => {
            const importe = l.importeExacto ?? l.importe
            return <Card key={l.numero} className="space-y-2 p-3">
              <p className="wrap-anywhere text-sm"><strong>Línea {l.numero}</strong> · {l.descripcion}</p>
              <p className="text-sm text-slate wrap-anywhere">Cantidad {l.cantidad}{l.unidad && ' · ' + unidadCompra(l.unidad)}
                {importe != null && <> · <Money value={importe} moneda={revision.datos.moneda} /></>}
              </p>
              <Field label={'Destino de la línea ' + l.numero} htmlFor={'destino-' + l.numero} className="sm:max-w-xs"
                error={validar && !destinos[l.numero] ? 'Elige el destino de esta línea.' : undefined} errorId={'destino-' + l.numero + '-error'}>
                <SelectorDestino id={'destino-' + l.numero} valor={destinos[l.numero] ?? ''}
                  error={validar && !destinos[l.numero] ? 'Elige el destino de esta línea.' : undefined} cambiar={destino => {
                    setDestinos(actual => ({ ...actual, [l.numero]: destino || undefined }))
                  }} />
              </Field>
            </Card>
          })}
        </section>}
        {coincidencia?.codigo === 'COMPRA_COINCIDENCIA_PROBABLE' && <Field label="Respaldo que distingue la factura"
          htmlFor="json-compra-evidencia" hint="Describe la referencia documentada que distingue ambas compras.">
          <Input id="json-compra-evidencia" className={controlClassName + ' w-full'} maxLength={500} value={evidencia}
            onChange={e => setEvidencia(e.target.value)} />
        </Field>}
        {!revision.proveedor && <p>Registra al proveedor para continuar con la compra.</p>}
      </fieldset>}
      <div role="status" aria-atomic="true">
        {guardando ? 'Guardando compra…' : resultado && (
          <InfoNote tone={resultado.tipo === 'registrada' ? 'success' : 'info'}>
            {resultado.tipo === 'registrada' ? 'Compra registrada.' : 'Esta compra ya está registrada.'}
          </InfoNote>
        )}
      </div>
      {error && <ErrorState message={error} />}
      {coincidencia?.compra && <CoincidenciaCompra compra={coincidencia.compra} />}
    </Card>
    <BarraAcciones fija={Boolean(revision && !resultado)} className="justify-end">
        <Button variant="secondary" disabled={ocupado} onClick={volver}>Volver al listado</Button>
        {!resultado && coincidencia?.recursoId && <Button variant="secondary" onClick={() => verCompra(coincidencia.recursoId!)}>
          Ver compra existente
        </Button>}
        {resultado ? <>
          <Button variant="secondary" onClick={() => { setArchivo(null); reiniciar() }}>Cargar otro archivo</Button>
          <Button onClick={() => verCompra(resultado.id)}>Ver compra</Button>
        </> : revision ? <>
          {conflicto ? <Button onClick={() => { setRevision(null); setError(''); setConflicto(false) }}>Revisar documento</Button>
            : revision.comprobante ? <Button disabled={ocupado || (coincidencia?.codigo === 'COMPRA_COINCIDENCIA_PROBABLE' && !evidencia.trim())}
              onClick={() => void guardar()}>{incierto ? 'Volver a intentar' : 'Confirmar compra'}</Button>
            : <Button disabled={ocupado} onClick={() => setProveedor(true)}>Registrar proveedor</Button>}
        </> : <Button icon={SearchIcon} disabled={!archivo || ocupado} onClick={() => void revisar()}>
        {ocupado ? 'Revisando…' : 'Revisar compra'}
        </Button>}
    </BarraAcciones>
    {proveedor && archivo && <FlujoProveedor modo="json" archivoInicial={archivo} cerrar={() => setProveedor(false)}
      guardado={() => { setProveedor(false); void revisar() }} />}
  </section>
}

export function ResumenJson({ compra }: { compra: ResumenCompra }) {
  const { datos } = compra
  return <DatosCompra total={datos.totalExacto ?? datos.total} moneda={datos.moneda} campos={[
      ['Empresa receptora', compra.empresa], ['Proveedor', compra.proveedor ?? 'Por registrar'],
      ['Documento', `DTE-${compra.tipo} v${compra.version}`], ['Número de control', datos.numeroControl],
      ['Código de generación', datos.codigoGeneracion?.toUpperCase()],
      ['Fecha de emisión', fechaCompra(datos.fechaEmision)],
      ['Condición documentada', condicionesOperacion.find(c => c.codigo === datos.condicionDocumentada)?.nombre ?? 'No indicada'],
      ['Ambiente', datos.ambiente === '00' ? 'Pruebas' : 'Producción'],
    ]} />
}
