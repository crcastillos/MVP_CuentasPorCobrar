import type { DatosEventoAnticipo, EventoAnticipo } from '../../infrastructure/http/presupuestos'
import { Badge } from '../ui/Card'
import { Money } from '../ui/Money'
import { Plegable } from '../ui/Plegable'

const fecha = (valor: string) => valor.split('-').reverse().join('/')
const instante = new Intl.DateTimeFormat('es-SV', { timeZone: 'America/El_Salvador', dateStyle: 'medium', timeStyle: 'short' })
const campos: { clave: keyof DatosEventoAnticipo; etiqueta: string }[] = [
  { clave: 'fechaPago', etiqueta: 'Fecha de pago' }, { clave: 'importe', etiqueta: 'Importe' },
  { clave: 'formaPago', etiqueta: 'Forma de pago' }, { clave: 'banco', etiqueta: 'Banco' },
  { clave: 'referencia', etiqueta: 'Referencia' }, { clave: 'cuentaOrigen', etiqueta: 'Cuenta de origen' },
  { clave: 'otroMedio', etiqueta: 'Medio de pago' },
  { clave: 'comentarioReferenciaCompartida', etiqueta: 'Comentario de referencia compartida' },
]

function valor(datos: DatosEventoAnticipo, clave: keyof DatosEventoAnticipo) {
  const dato = datos[clave]
  if (dato == null || dato === '') return 'Sin dato'
  if (clave === 'importe') return <Money value={String(dato)} />
  if (clave === 'fechaPago') return fecha(String(dato))
  return String(dato)
}

export function HistorialAnticipo({ eventos, pendiente, total }: { eventos: EventoAnticipo[]; pendiente: string; total: string }) {
  return <ol className="ml-1.5 space-y-5 border-l-2 border-line pl-4" aria-label="Historial de anticipos">
    {eventos.map((evento, indice) => {
      const cambios = evento.antes ? campos.filter(c => evento.antes?.[c.clave] !== evento.despues[c.clave]) : []
      return <li key={evento.id} className="relative space-y-1.5 text-sm wrap-anywhere">
        <span aria-hidden="true" className={`absolute top-1 -left-[23px] size-3 rounded-full border-2 border-white ${evento.tipo === 'registrado' ? 'bg-success' : 'bg-sky-deep'}`} />
        <p className="font-semibold text-navy">Versión {evento.numeroVersion} · {evento.tipo === 'registrado' ? 'Registró anticipo' : 'Editó anticipo'}</p>
        <p className="text-xs text-slate">{evento.autor} · <time dateTime={evento.fechaUtc}>{instante.format(new Date(evento.fechaUtc))}</time></p>
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="sky" className="px-2 py-0">Abono <Money value={evento.despues.importe} /></Badge>
          {indice === 0 && <Badge tone="warn" className="px-2 py-0">Saldo actual <Money value={pendiente} /></Badge>}
        </div>
        {indice === 0 && <p className="text-slate">Total del presupuesto: <Money value={total} /></p>}
        <p className="text-slate">Pago {fecha(evento.despues.fechaPago)} · {evento.despues.formaPago}{evento.despues.banco && ` · ${evento.despues.banco}`} · Referencia {evento.despues.referencia}</p>
        {evento.despues.cuentaOrigen && <p className="text-slate">Cuenta de origen: {evento.despues.cuentaOrigen}</p>}
        {evento.despues.otroMedio && <p className="text-slate">Medio de pago: {evento.despues.otroMedio}</p>}
        {evento.motivo && <p><strong>Motivo de edición:</strong> <span className="whitespace-pre-wrap">{evento.motivo}</span></p>}
        {evento.despues.comentarioReferenciaCompartida && <p><strong>Comentario de referencia compartida:</strong> <span className="whitespace-pre-wrap">{evento.despues.comentarioReferenciaCompartida}</span></p>}
        {evento.antes && cambios.length > 0 && <Plegable titulo="Ver cambios" tituloClassName="text-sm text-teal-deep">
          <dl className="space-y-2 rounded-lg bg-surface-muted p-3">
            {cambios.map(c => <div key={c.clave}>
              <dt className="font-semibold">{c.etiqueta}</dt>
              <dd>Antes: {valor(evento.antes!, c.clave)} · Ahora: {valor(evento.despues, c.clave)}</dd>
            </div>)}
          </dl>
        </Plegable>}
      </li>
    })}
  </ol>
}
