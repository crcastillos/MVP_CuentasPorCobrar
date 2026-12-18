import { useState, type FormEvent } from 'react'
import {
  importarCatalogo, previsualizarCatalogo, type ArchivoCatalogo, type CatalogoMaestro,
  type FilaCatalogo, type RegistroCatalogo,
} from '../../infrastructure/http/catalogosMaestros'
import { Button } from '../ui/Button'
import { CircleAlert, CircleCheck, CirclePlus, RefreshCw } from 'lucide-react'
import { InsigniaEstado } from '../ui/InsigniaEstado'
import { ErrorState } from '../ui/States'
import { Field } from '../ui/Field'
import { controlFinanciero, mensajeError } from './finanzasUi'
import { SelectInput } from '../ui/SelectInput'
import { Input } from '@/presentation/shadcn/ui/input'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/presentation/shadcn/ui/table'
import { CheckboxInput } from '../ui/CheckboxInput'

const estados = {
  nuevo: { texto: 'Registro nuevo', tono: 'proceso', icono: CirclePlus },
  actualizar: { texto: 'Con cambios', tono: 'proceso', icono: RefreshCw },
  sinCambios: { texto: 'Sin cambios', tono: 'neutro', icono: CircleCheck },
  pendiente: { texto: 'Departamento pendiente', tono: 'atencion', icono: CircleAlert },
} as const

export function ImportarCatalogoForm({ catalogo, departamentos, ocupado, setOcupado, cancelar, guardado }: {
  catalogo: CatalogoMaestro
  departamentos: RegistroCatalogo[]
  ocupado: boolean
  setOcupado: (ocupado: boolean) => void
  cancelar: () => void
  guardado: (mensaje: string) => void
}) {
  const [archivo, setArchivo] = useState<ArchivoCatalogo | null>(null)
  const [vista, setVista] = useState<Awaited<ReturnType<typeof previsualizarCatalogo>> | null>(null)
  const [vistaInicial, setVistaInicial] = useState<typeof vista>(null)
  const [seleccion, setSeleccion] = useState<Record<number, string>>({})
  const [error, setError] = useState<string>()
  const [soloPendientes, setSoloPendientes] = useState(false)
  const pendientes = vista?.filas.filter((fila) => fila.estado === 'pendiente') ?? []
  const puedeRevisar = pendientes.length > 0 && pendientes.every((fila) => seleccion[fila.linea])
  const nombres = new Map(departamentos.map((item) => [item.codigo, item.nombre]))

  async function leerArchivo(file?: File) {
    setError(undefined)
    setVista(null)
    setVistaInicial(null)
    setSeleccion({})
    setArchivo(null)
    if (!file) return
    setOcupado(true)
    try {
      if (!file.name.toLowerCase().endsWith('.md') || file.size > 512 * 1024) {
        throw new Error('Selecciona un archivo .md de hasta 512 KB.')
      }
      let contenido: string
      try {
        contenido = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      } catch {
        throw new Error('El archivo debe estar guardado en UTF-8.')
      }
      const fuente = { archivo: file.name, contenido }
      const previa = await previsualizarCatalogo(catalogo.codigo, fuente, {})
      setArchivo(fuente)
      setVistaInicial(previa)
      setVista(previa)
      setSoloPendientes(previa.filas.some((fila) => fila.estado === 'pendiente'))
    } catch (causa) {
      setError(mensajeError(causa))
    } finally {
      setOcupado(false)
    }
  }

  async function revisarOConfirmar(evento: FormEvent) {
    evento.preventDefault()
    if (ocupado || !archivo || !vista || (pendientes.length && !puedeRevisar)) return
    setOcupado(true)
    setError(undefined)
    try {
      if (pendientes.length) {
        const previa = await previsualizarCatalogo(catalogo.codigo, archivo, seleccion)
        setVista(previa)
        setSoloPendientes(false)
      } else {
        const resultado = await importarCatalogo(catalogo.codigo, archivo, seleccion)
        const omitidos = resultado.omitidos ? `, ${resultado.omitidos} rótulos omitidos` : ''
        guardado(`Importación completada. ${resultado.nuevos} nuevos, ${resultado.actualizados} actualizados, ${resultado.sinCambios} sin cambios${omitidos}.`)
      }
    } catch (causa) {
      setError(mensajeError(causa))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <form onSubmit={(e) => void revisarOConfirmar(e)} className="space-y-3">
      <Field label="Archivo Markdown" htmlFor="maestro-archivo" required>
        <Input id="maestro-archivo" className={controlFinanciero} type="file" accept=".md,text/markdown"
          aria-describedby="maestro-archivo-ayuda" disabled={ocupado}
          onChange={(e) => void leerArchivo(e.currentTarget.files?.[0])} />
      </Field>
      <p id="maestro-archivo-ayuda" className="text-xs text-slate">
        Sube un archivo .md en UTF-8 con el encabezado del catálogo y su tabla de códigos y valores. Máximo 512 KB.
      </p>
      {vista ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="status" className="text-sm text-slate">
              {vista.filas.length} filas
              {vista.omitidas ? ` · ${vista.omitidas} rótulos omitidos` : ''}
              {pendientes.length ? ` · ${pendientes.length} con departamento pendiente` : ''}
            </p>
            {pendientes.length > 0 ? (
              <label className="flex items-center gap-2 text-xs text-ink">
                <CheckboxInput checked={soloPendientes} onChange={(e) => setSoloPendientes(e.target.checked)} />
                Solo filas pendientes
              </label>
            ) : null}
          </div>
          <div className="max-h-80 overflow-auto rounded-lg border border-line" tabIndex={0} role="region"
            aria-label="Registros de la vista previa">
            <Table className="w-full text-left text-sm">
              <TableHeader className="sticky top-0 bg-mist text-navy">
                <TableRow>
                  <TableHead scope="col" className="px-3 py-2">Línea</TableHead>
                  <TableHead scope="col" className="px-3 py-2">Código</TableHead>
                  <TableHead scope="col" className="px-3 py-2">Valor</TableHead>
                  {catalogo.territorial ? <TableHead scope="col" className="px-3 py-2">Departamento</TableHead> : null}
                  <TableHead scope="col" className="px-3 py-2">Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-line">
                {(soloPendientes ? pendientes : vista.filas).map((fila: FilaCatalogo) => (
                  <TableRow key={fila.linea}>
                    <TableCell className="px-3 py-2">{fila.linea}</TableCell>
                    <TableCell className="px-3 py-2 font-mono">{fila.codigo}</TableCell>
                    <TableCell className="px-3 py-2">{fila.nombre}</TableCell>
                    {catalogo.territorial ? (
                      <TableCell className="px-3 py-2">
                        {fila.estado === 'pendiente'
                          ? <SelectDepartamento etiqueta={`Departamento de ${fila.nombre}, línea ${fila.linea}`}
                              departamentos={departamentos} valor={seleccion[fila.linea] ?? ''} ocupado={ocupado}
                              cambiar={(valor) => setSeleccion((actual) => ({ ...actual, [fila.linea]: valor }))} />
                          : nombres.get(fila.departamento ?? '') ?? fila.departamento}
                      </TableCell>
                    ) : null}
                    <TableCell className="px-3 py-2">
                      <InsigniaEstado tono={estados[fila.estado].tono} icono={estados[fila.estado].icono}>{estados[fila.estado].texto}</InsigniaEstado>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      ) : null}
      {error ? <ErrorState message={error} /> : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" size="sm" variant="secondary" disabled={ocupado} onClick={cancelar}>Cancelar</Button>
        {vista && !pendientes.length && vistaInicial?.filas.some((fila) => fila.estado === 'pendiente') ? (
          <Button type="button" size="sm" variant="secondary" disabled={ocupado} onClick={() => {
            setVista(vistaInicial)
            setSoloPendientes(true)
            setError(undefined)
          }}>
            Cambiar departamentos
          </Button>
        ) : null}
        <Button type="submit" size="sm" disabled={ocupado || !vista || (pendientes.length > 0 && !puedeRevisar)}>
          {pendientes.length ? 'Actualizar vista previa' : 'Confirmar importación'}
        </Button>
      </div>
    </form>
  )
}

export function SelectDepartamento({ id, etiqueta, departamentos, valor, cambiar, ocupado }: {
  id?: string
  etiqueta?: string
  departamentos: RegistroCatalogo[]
  valor: string
  cambiar: (valor: string) => void
  ocupado: boolean
}) {
  return (
    <SelectInput id={id} aria-label={etiqueta} className={controlFinanciero} required
      value={valor} disabled={ocupado} onChange={(e) => cambiar(e.target.value)}>
      <option value="">Selecciona un departamento</option>
      {departamentos.map((item) => (
        <option value={item.codigo} key={item.codigo}>{item.codigo} · {item.nombre}</option>
      ))}
    </SelectInput>
  )
}
