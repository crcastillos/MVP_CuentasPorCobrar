import { useState } from 'react'
import { ApiError } from '../../infrastructure/http/client'
import { confirmarCompra, consultarCompra, previsualizarCompra, type ResumenCompra, type RevisionCompra } from '../../infrastructure/http/compras'
import { FlujoProveedor } from '../proveedores/ProveedoresPanel'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Field } from '../ui/Field'
import { PageHeader } from '../ui/Layout'

type Resultado = { tipo: 'registrada' | 'repetida'; id: number }
const formatoTotal = new Intl.NumberFormat('es-SV', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function ComprasPanel() {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [revision, setRevision] = useState<RevisionCompra | null>(null)
  const [receptorConfirmado, setReceptorConfirmado] = useState(false)
  const [proveedor, setProveedor] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [incierto, setIncierto] = useState(false)
  const [conflicto, setConflicto] = useState(false)
  const [error, setError] = useState('')
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [compra, setCompra] = useState<ResumenCompra | null>(null)

  function reiniciar() {
    setRevision(null)
    setReceptorConfirmado(false)
    setResultado(null)
    setCompra(null)
    setError('')
    setConflicto(false)
    setIncierto(false)
  }

  async function revisar() {
    if (!archivo || ocupado) return
    reiniciar()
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
    if (ocupado || !revision?.comprobante || (revision.requiereConfirmarReceptor && !receptorConfirmado)) return
    setOcupado(true)
    setGuardando(true)
    setError('')
    setIncierto(false)
    try {
      const { compraId } = await confirmarCompra(revision.comprobante, receptorConfirmado)
      setResultado({ tipo: 'registrada', id: compraId })
    } catch (causa) {
      if (causa instanceof ApiError && causa.codigo === 'COMPRA_REGISTRADA' && causa.recursoId) {
        setResultado({ tipo: 'repetida', id: causa.recursoId })
      } else if (causa instanceof ApiError && causa.codigo === 'COMPRA_DATOS_DISTINTOS') {
        setConflicto(true)
        setError(causa.message)
      } else if (causa instanceof ApiError && causa.status === 400) {
        setError(causa.message)
        if (causa.campo === 'comprobante') setRevision(null)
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

  async function verCompra(id: number) {
    setOcupado(true)
    setError('')
    try { setCompra(await consultarCompra(id)) }
    catch { setError('No pudimos abrir la compra. Vuelve a intentarlo.') }
    finally { setOcupado(false) }
  }

  return <section className="space-y-4">
    <PageHeader title="Registro de compras" />
    <Card className="space-y-4 p-4">
      {compra ? <Resumen compra={compra} /> : revision ? <Resumen compra={revision} /> : <Field label="Archivo JSON de compra" htmlFor="archivo-compra">
        <input id="archivo-compra" type="file" accept=".json,application/json" disabled={ocupado} className="max-w-full"
          onChange={e => { setArchivo(e.target.files?.[0] ?? null); reiniciar() }} />
        {archivo && <p className="text-sm [overflow-wrap:anywhere]">Archivo seleccionado: {archivo.name}</p>}
      </Field>}
      {revision && !resultado && !conflicto && <>
        {revision.requiereConfirmarReceptor && <div className="space-y-2">
          <p>El documento no identifica a la empresa receptora. Confirma que corresponde a {revision.empresa}.</p>
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={receptorConfirmado} disabled={ocupado} onChange={e => setReceptorConfirmado(e.target.checked)} />
            Confirmar que corresponde a esta empresa
          </label>
        </div>}
        {!revision.proveedor && <p>Registra al proveedor para continuar con la compra.</p>}
      </>}
      <div role="status" aria-atomic="true">
        {guardando ? 'Guardando compra…' : resultado?.tipo === 'registrada' ? 'Compra registrada.'
          : resultado?.tipo === 'repetida' ? 'Esta compra ya está registrada.' : ''}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {resultado ? <>
          {!compra && <Button onClick={() => void verCompra(resultado.id)} disabled={ocupado}>Ver compra</Button>}
          <Button variant="secondary" onClick={() => { setArchivo(null); reiniciar() }}>Cargar otro archivo</Button>
        </> : revision ? <>
          {conflicto ? <Button onClick={reiniciar}>Revisar documento</Button>
            : revision.comprobante ? <Button disabled={ocupado || (revision.requiereConfirmarReceptor && !receptorConfirmado)}
              onClick={() => void guardar()}>{incierto ? 'Volver a intentar' : 'Confirmar compra'}</Button>
            : <Button disabled={ocupado} onClick={() => setProveedor(true)}>Registrar proveedor</Button>}
          <Button variant="secondary" disabled={ocupado} onClick={() => { setArchivo(null); reiniciar() }}>Cancelar</Button>
        </> : <Button disabled={!archivo || ocupado} onClick={() => void revisar()}>
        {ocupado ? 'Revisando…' : error && !revision && archivo && error.includes('Vuelve a cargar') ? 'Volver a cargar' : 'Previsualizar'}
        </Button>}
      </div>
    </Card>
    {proveedor && archivo && <FlujoProveedor modo="json" archivoInicial={archivo} cerrar={() => setProveedor(false)}
      guardado={() => { setProveedor(false); void revisar() }} />}
  </section>
}

function Resumen({ compra }: { compra: ResumenCompra }) {
  const { datos } = compra
  return <dl className="grid gap-3 text-sm [overflow-wrap:anywhere] sm:grid-cols-2">
    {[
      ['Empresa receptora', compra.empresa], ['Proveedor', compra.proveedor ?? 'Por registrar'],
      ['Documento', `DTE-${compra.tipo} v${compra.version}`], ['Número de control', datos.numeroControl],
      ['Código de generación', datos.codigoGeneracion.toUpperCase()],
      ['Fecha de emisión', datos.fechaEmision.split('-').reverse().join('/')],
      ['Ambiente', datos.ambiente === '00' ? 'Pruebas' : 'Producción'],
      ['Total', `${datos.moneda} ${formatoTotal.format(datos.total)}`],
    ].map(([etiqueta, valor]) => <div key={etiqueta}>
      <dt className="font-semibold">{etiqueta}</dt><dd>{valor}</dd>
    </div>)}
  </dl>
}
