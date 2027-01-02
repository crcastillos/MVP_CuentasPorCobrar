import { useCallback, useRef, useState } from 'react'
import { detalleOperacion, detallePendiente, historialConteos, invertirOperacion, lecturaEstante, registrarConteo, type OperacionDetalle } from '../../infrastructure/http/conteos'
import { opcionesIngreso } from '../../infrastructure/http/inventario'
import { ApiError } from '../../infrastructure/http/client'
import { useLecturaFinanciera } from '../receivables/finanzasUi'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { Combobox } from '../ui/Combobox'
import { DateInput } from '../ui/DateInput'
import { PageHeader } from '../ui/Layout'
import { ListadoRegistros } from '../ui/ListadoRegistros'
import { Pagination } from '../documents/components/Pagination'
import { ErrorState, LoadingState } from '../ui/States'
import { FormDialog } from '../ui/FormDialog'
import { Input } from '@/presentation/shadcn/ui/input'
import { Textarea } from '@/presentation/shadcn/ui/textarea'
import { ConteoCaptura, type ConteoCapturaDatos } from './ConteoCaptura'
import { PendientesConteo } from './PendientesConteo'

const mes = () => {
  const hoy = new Intl.DateTimeFormat('en-CA',{timeZone:'America/El_Salvador',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
  const parte=(t:string)=>hoy.find(p=>p.type===t)?.value ?? ''
  const inicio=`${parte('year')}-${parte('month')}-01`
  const ultimo=new Date(Date.UTC(Number(parte('year')),Number(parte('month')),0)).getUTCDate()
  return [inicio,`${parte('year')}-${parte('month')}-${ultimo}`]
}
export function ConteosPanel() {
  const [vista,setVista]=useState<'historial'|'pendientes'|'conteo'>('historial')
  const [rango,setRango]=useState(mes), [tipo,setTipo]=useState(''), [pagina,setPagina]=useState(1), [tamano,setTamano]=useState(20)
  const [id,setId]=useState<number>(), [estante,setEstante]=useState('')
  const [fEstante,setFEstante]=useState(''), [producto,setProducto]=useState('')
  const leer=useCallback((s:AbortSignal)=>historialConteos(pagina,tamano,{desde:rango[0],hasta:rango[1],tipo,estanteId:fEstante,productoId:producto},s),[pagina,tamano,rango,tipo,fEstante,producto])
  const lista=useLecturaFinanciera(vista==='historial'?leer:null)
  const opciones=useLecturaFinanciera(opcionesIngreso)
  const leerDetalle=useCallback((s:AbortSignal)=>detalleOperacion(id!,s),[id])
  const detalle=useLecturaFinanciera(id!==undefined?leerDetalle:null)
  function cambiar(v:typeof vista){setVista(v);setId(undefined);setPagina(1)}
  if(id!==undefined) return <section className="space-y-4"><Button variant="secondary" onClick={()=>{setId(undefined);lista.recargar()}}>Volver al historial</Button>
    {detalle.error?<ErrorState message="No pudimos consultar la operación." onRetry={detalle.recargar}/>:!detalle.data?<LoadingState label="Consultando operación…"/>:<OperacionVista dato={detalle.data} actualizado={()=>{setId(undefined);lista.recargar()}}/>}</section>
  if(vista==='pendientes') return <><Button variant="secondary" onClick={()=>cambiar('historial')}>Volver al historial</Button><PendientesConteo/></>
  if(vista==='conteo') return <section className="space-y-4"><Button variant="secondary" onClick={()=>cambiar('historial')}>Volver al historial</Button>
    <PageHeader title="Registrar conteo" description="Selecciona el estante que verificaste físicamente." />
    {opciones.error?<ErrorState message="No pudimos consultar los estantes." onRetry={opciones.recargar}/>:!opciones.data?<LoadingState label="Consultando estantes…"/>:<Field label="Estante" htmlFor="conteo-estante"><Combobox id="conteo-estante" etiqueta="Estante" placeholder="Buscar estante" valor={opciones.data.estantes.filter(e=>String(e.id)===estante).map(e=>({id:String(e.id),text:`${e.bodega} · ${e.codigo} ${e.nombre ?? ''}`}))[0]??null} buscar={async t=>({results:opciones.data!.estantes.map(e=>({id:String(e.id),text:`${e.bodega} · ${e.codigo} ${e.nombre ?? ''}`})).filter(e=>e.text.toLowerCase().includes(t.toLowerCase()))})} alCambiar={e=>setEstante(e?.id??'')}/></Field>}
    {estante && opciones.data && <ConteoEstante key={estante} id={Number(estante)} productos={opciones.data.productos} cerrar={()=>cambiar('historial')} guardado={n=>{setVista('historial');setId(n)}}/>}</section>
  return <section className="space-y-4"><PageHeader title="Conteos y ajustes" description="Consulta operaciones y resuelve mercancía pendiente."
    actions={<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={()=>cambiar('pendientes')}>Pendientes de baja o recuperación</Button><Button onClick={()=>cambiar('conteo')}>Registrar conteo</Button></div>}/>
    <div className="grid gap-3 sm:grid-cols-3"><Field label="Desde" htmlFor="conteo-desde"><DateInput id="conteo-desde" value={rango[0]} onChange={e=>{setRango([e.target.value,rango[1]]);setPagina(1)}}/></Field>
      <Field label="Hasta" htmlFor="conteo-hasta"><DateInput id="conteo-hasta" value={rango[1]} onChange={e=>{setRango([rango[0],e.target.value]);setPagina(1)}}/></Field>
      <Field label="Tipo" htmlFor="conteo-tipo"><select id="conteo-tipo" value={tipo} onChange={e=>{setTipo(e.target.value);setPagina(1)}}><option value="">Todos</option><option value="conteo">Conteo</option><option value="baja">Baja</option><option value="recuperacion">Recuperación</option><option value="inverso">Corrección</option></select></Field>
      <Field label="Estante (ID)" htmlFor="hist-estante"><Input id="hist-estante" inputMode="numeric" value={fEstante} onChange={e=>{setFEstante(e.target.value.replace(/\D/g,''));setPagina(1)}}/></Field>
      <Field label="Producto (ID)" htmlFor="hist-producto"><Input id="hist-producto" inputMode="numeric" value={producto} onChange={e=>{setProducto(e.target.value.replace(/\D/g,''));setPagina(1)}}/></Field></div>
    <div className="flex gap-2"><Button variant="secondary" onClick={()=>{setRango(mes());setTipo('');setFEstante('');setProducto('');setPagina(1)}}>Restablecer mes actual</Button><Button variant="secondary" onClick={lista.recargar}>Actualizar</Button></div>
    {lista.error?<ErrorState message="No pudimos consultar el historial." onRetry={lista.recargar}/>:!lista.data?<LoadingState label="Consultando historial…"/>:<>
      <ListadoRegistros etiqueta="Historial de inventario" total={lista.data.total} filas={lista.data.items.map(x=>({id:x.id,codigo:`Operación ${x.id}`,titulo:x.tipo,datos:<><p>{x.fecha}</p><p>{x.responsable}</p></>,estado:x.motivo,acciones:<Button variant="secondary" onClick={()=>setId(x.id)}>Ver detalle</Button>}))}/>
      <Pagination page={lista.data.pagina} pageSize={lista.data.tamano} total={lista.data.total} onPageChange={setPagina} onPageSizeChange={n=>{setTamano(n);setPagina(1)}}/></>}
  </section>
}
function ConteoEstante({id,productos,guardado,cerrar}:{id:number;productos:import('../../infrastructure/http/inventario').ProductoIngreso[];guardado:(id:number)=>void;cerrar:()=>void}) {
  const leer=useCallback((s:AbortSignal)=>lecturaEstante(id,s),[id]); const consulta=useLecturaFinanciera(leer)
  const [error,setError]=useState(''),[ocupado,setOcupado]=useState(false),[conflicto,setConflicto]=useState(false)
  const intento=useRef<{huella:string;clave:string}|null>(null)
  async function guardar(datos:ConteoCapturaDatos){if(ocupado||conflicto||consulta.consultando)return;const huella=JSON.stringify(datos);if(intento.current?.huella!==huella)intento.current={huella,clave:crypto.randomUUID()};setOcupado(true)
    try{const r=await registrarConteo({...datos,clave:intento.current.clave});guardado(r.id)}catch(e){if(e instanceof ApiError&&e.status===409){setConflicto(true);setError('El inventario cambió durante el conteo. Revisa las líneas antes de confirmar.')}else setError(e instanceof Error?e.message:'No pudimos confirmar. Reintenta con los mismos datos.')}finally{setOcupado(false)}}
  if(consulta.error)return <ErrorState message="No pudimos consultar el estante." onRetry={consulta.recargar}/>
  if(!consulta.data)return <LoadingState label="Consultando existencias…"/>
  return <>{error&&<p role="alert" className="text-danger">{error}</p>}{conflicto&&<Button variant="secondary" onClick={()=>{consulta.recargar();setConflicto(false)}}>Actualizar inventario</Button>}
    <ConteoCaptura lectura={consulta.data} productos={productos} cerrar={cerrar} confirmar={d=>void guardar(d)} bloqueado={ocupado||conflicto||consulta.consultando||!!consulta.error}/></>
}
export function OperacionVista({dato,actualizado}:{dato:OperacionDetalle;actualizado:()=>void}) {
  const [abierto,setAbierto]=useState(false),[motivo,setMotivo]=useState(''),[responsable,setResponsable]=useState(''),[evidencia,setEvidencia]=useState(''),[fisico,setFisico]=useState(false),[error,setError]=useState(''),[ocupado,setOcupado]=useState(false)
  const intento=useRef<{huella:string;clave:string}|null>(null)
  const leerRevision=useCallback((s:AbortSignal)=>dato.tipo==='conteo' ? lecturaEstante(dato.estanteId,s).then(x=>x.revision) : detallePendiente(dato.lineas[0].ingresoLineaId,s).then(x=>x.revision),[dato])
  const revision=useLecturaFinanciera(abierto && dato.lineas.length ? leerRevision : null)
  async function invertir(){if(!fisico||!motivo.trim()||!responsable.trim()||!evidencia.trim())return setError('Completa la verificación y los datos de corrección.')
    if(!revision.data)return setError('Actualiza la posición antes de corregir.')
    const huella=JSON.stringify({motivo,responsable,evidencia,revision:revision.data});if(intento.current?.huella!==huella)intento.current={huella,clave:crypto.randomUUID()};setOcupado(true)
    try{await invertirOperacion(dato.id,{clave:intento.current.clave,revision:revision.data,motivo,responsable,evidencia,verificacionFisica:true});actualizado()}catch(e){setError(e instanceof Error?e.message:'No pudimos confirmar la corrección.')}finally{setOcupado(false)}}
  return <section className="space-y-3"><PageHeader title={`Operación ${dato.id} · ${dato.tipo}`} description={`${dato.fecha} · ${dato.responsable}`}/><p>Motivo: {dato.motivo}</p>
    {dato.conteos.map(c=><p key={c.productoId}>Producto {c.productoId} · {c.unidad} · Referencia {c.fisicoReferencia} · Contado {c.contado??'Sin contar'} · Diferencia {c.diferencia??'Sin verificar'} · {c.estado==='por_conciliar'?'Por conciliar':c.estado}</p>)}
    {dato.lineas.map((l,i)=><p key={i}>{l.codigo} · {l.nombre} · {l.cantidad} {l.unidad} · {l.serie ? `Serie ${l.serie}` : l.lote ? `Lote ${l.lote}` : `Ingreso ${l.ingresoId}`} · Costo {l.costoUnitario}</p>)}
    {!dato.inversaDeId&&dato.tipo!=='inverso'&&dato.lineas.length>0&&<Button variant="secondary" onClick={()=>setAbierto(true)}>Corregir operación</Button>}
    {abierto&&<FormDialog open title="Corregir operación" onClose={()=>setAbierto(false)} saving={ocupado}><div className="space-y-3">
      <Field label="Motivo" htmlFor="inverso-m"><Textarea id="inverso-m" value={motivo} onChange={e=>setMotivo(e.target.value)}/></Field>
      <Field label="Responsable" htmlFor="inverso-r"><Input id="inverso-r" value={responsable} onChange={e=>setResponsable(e.target.value)}/></Field>
      <Field label="Evidencia" htmlFor="inverso-e"><Input id="inverso-e" value={evidencia} onChange={e=>setEvidencia(e.target.value)}/></Field>
      <label><input type="checkbox" checked={fisico} onChange={e=>setFisico(e.target.checked)}/> Confirmo la verificación física.</label>
      {revision.error&&<ErrorState message="No pudimos verificar la posición actual." onRetry={revision.recargar}/>}
      {error&&<p role="alert">{error}</p>}<Button disabled={ocupado||revision.consultando||!revision.data||!!revision.error} onClick={()=>void invertir()}>Confirmar corrección</Button></div></FormDialog>}
  </section>
}
