import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { conEdgeComprasLocal } from './CuentasPorPagarBrowser.local.mjs'

const base = 'http://127.0.0.1:55647'
const db = 'postgresql://postgres@127.0.0.1:55565/cxc_cxp_test?sslmode=disable'
assert.equal(process.env.COMPRAS_PRUEBAS_API, base)
assert.equal(process.env.COMPRAS_PRUEBAS_DB, db)
const sql = input => execFileSync(process.env.COMPRAS_PRUEBAS_PSQL, [db, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', '-'],
  { input, encoding: 'utf8' }).trim()
assert.equal(sql("SELECT host(inet_server_addr()) || '|' || current_database();"), '127.0.0.1|cxc_cxp_test')
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
function token(sub) {
  const parte = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({
    sub, iss: 'compras-api-local', aud: 'compras-api-local', exp: Math.floor(Date.now() / 1000) + 900,
  })
  return parte + '.' + createHmac('sha256', process.env.COMPRAS_PRUEBAS_JWT).update(parte).digest('base64url')
}
async function api(ruta, { actor = 'compras-a', cuerpo, status = 200, metodo } = {}) {
  const respuesta = await fetch(base + '/api/' + ruta, { method: metodo ?? (cuerpo ? 'POST' : 'GET'),
    headers: { Authorization: 'Bearer ' + token(actor), 'Content-Type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined })
  const texto = await respuesta.text()
  const esperados = Array.isArray(status) ? status : [status]
  assert.ok(esperados.includes(respuesta.status), ruta + ': ' + respuesta.status + ' ' + texto)
  return { status: respuesta.status, data: texto.startsWith('{') ? JSON.parse(texto) : texto }
}
const ruta = 'cuentas-por-pagar'
const pagos = ruta + '/pagos'
const fechaPago = sql("SELECT (now() AT TIME ZONE 'America/El_Salvador')::date")
const formaPagoId = Number(sql(`INSERT INTO formas_pago(codigo,nombre,activo,created_at,updated_at)
  VALUES ('05','Transferencia',true,now(),now()) ON CONFLICT(codigo) DO UPDATE SET activo=true RETURNING id;`))
const efectivoId = Number(sql(`INSERT INTO formas_pago(codigo,nombre,activo,created_at,updated_at)
  VALUES ('01','Efectivo',true,now(),now()) ON CONFLICT(codigo) DO UPDATE SET activo=true RETURNING id;`))
const banco = Number(sql(`INSERT INTO instituciones_bancarias(nombre,nombre_normalizado,activo,created_at,updated_at,creado_por,actualizado_por)
  VALUES ('Banco prueba','BANCO PRUEBA',true,now(),now(),'compras-a','compras-a') RETURNING id;`))

function compra(numero, total, estado = 'pendiente_confirmado', moneda = 'USD') {
  const id = Number(sql(`INSERT INTO compras(empresa_id,proveedor_id,origen,tipo,numero_control,fecha_emision,
    moneda,total,confirmado_por,confirmado_en_utc,receptor_confirmado_expresamente)
    SELECT empresa_id,id,'manual','01','${numero}','2025-02-01','${moneda}',${total},'compras-a',now(),false FROM proveedores
    WHERE nit='00000079999999' RETURNING id;`))
  if (estado) sql(`INSERT INTO cuentas_por_pagar(empresa_id,compra_id,estado,revision,condicion_documentada)
    SELECT empresa_id,id,'${estado}',0,'1' FROM compras WHERE id=${id};`)
  return id
}
const a = compra('PAGO-FACTURA-01', 100)
const b = compra('PAGO-FACTURA-02', 100)
const h = compra('PAGO-FACTURA-HIST', 25, null)
const eur = compra('PAGO-FACTURA-EUR', 50, 'pendiente_confirmado', 'EUR')
const efectivo = compra('PAGO-EFECTIVO', 16)
const preservado = () => sql(`SELECT (SELECT md5(jsonb_agg(to_jsonb(x) ORDER BY id)::text) FROM compras x),
  (SELECT md5(jsonb_agg(to_jsonb(x) ORDER BY id)::text) FROM lineas_ingreso_inventario x),
  (SELECT count(*) FROM cobros_documentos), (SELECT count(*) FROM anticipos_presupuesto);`)
const antes = preservado()
const ficha = async id => (await api(ruta+'/'+id)).data
const aplicacion = async (compraId, importe) => {
  const { revision, revisionCompra } = await ficha(compraId)
  return { compraId, importe, revision, revisionCompra }
}
const basePago = { compraId:a, fechaPago, formaPagoId, institucionBancariaId:banco,
  cuentaOrigen:'00041', referencia:'BAN-0001', identificadorMovimiento:'MOV-01',
  moneda:'USD', importe:'150.00' }
const inicial = { ...basePago, clave: randomUUID(), aplicaciones:[await aplicacion(a,'100.00'), await aplicacion(b,'30.00')] }
await api(pagos, { cuerpo: inicial, actor:'compras-revisor', status:403 })
await api(pagos, { cuerpo: inicial, actor:'compras-b', status:404 })
await api(pagos, { cuerpo: { ...inicial, importe:'150.001' }, status:400 })
await api(pagos, { cuerpo: { ...inicial, aplicaciones:[await aplicacion(a,'99'), await aplicacion(eur,'1')] }, status:400 })
const concurrentes = await Promise.all([api(pagos,{ cuerpo:inicial,status:[200,201] }), api(pagos,{ cuerpo:inicial,status:[200,201] })])
assert.deepEqual(concurrentes.map(x=>x.status).sort(), [200,201])
const pago = concurrentes[0].data
assert.equal(concurrentes[1].data.id, pago.id)
assert.equal(pago.porAplicar,'20.00')
assert.equal(pago.evidencia,null)
assert.equal(pago.historial[0].accion,'registrado')
assert.equal((await ficha(a)).estado,'pagada')
assert.equal((await ficha(a)).saldoConfirmado,'0.00')
assert.equal((await ficha(b)).estado,'pago_parcial')
assert.equal((await ficha(b)).saldoConfirmado,'70.00')
assert.equal((await api(ruta+'?estado=pagada')).data.items[0].compraId,a)
assert.equal((await api(ruta+'?estado=pago_parcial')).data.items[0].compraId,b)
assert.equal((await api(ruta+'/'+a+'/pagos')).data.items[0].id,pago.id)
const modificar = { ...basePago, clave:randomUUID(), revision:pago.revision, evidencia:'   ',
  aplicaciones:[await aplicacion(a,'100.00'),await aplicacion(b,'40.00')], motivo:'Aplicación del remanente' }
const cambio = (await api(pagos+'/'+pago.id,{ cuerpo:modificar,metodo:'PUT' })).data
assert.equal(cambio.porAplicar,'10.00')
assert.equal(cambio.evidencia,null)
assert.equal(cambio.historial[0].antes.aplicado,'130.00')
assert.equal(cambio.historial[0].despues.aplicado,'140.00')
await api(pagos+'/'+pago.id,{ cuerpo:{ ...modificar,clave:randomUUID() },metodo:'PUT',status:409 })
const segunda = { ...basePago, compraId:h, clave:randomUUID(), importe:'5.00', evidencia:'',
  identificadorMovimiento:null, comentarioReferenciaCompartida:'Pago distinto', aplicaciones:[await aplicacion(h,'5')] }
const ambiguo = (await api(pagos,{ cuerpo:segunda,status:409 })).data
assert.ok(ambiguo.coincidencias.some(x=>x.pagoId===pago.id))
const confirmada = { ...segunda, identificadorMovimiento:'MOV-02', comprobanteReferenciaCompartida:ambiguo.comprobanteReferenciaCompartida }
const historico = (await api(pagos,{ cuerpo:confirmada,status:201 })).data
assert.equal((await ficha(h)).saldoConfirmado,null)
assert.equal((await ficha(h)).pagadoRegistrado,'5.00')
assert.equal((await ficha(h)).estado,'por_conciliar')
assert.equal(historico.evidencia,null)
const { revision, revisionCompra } = await ficha(h)
await api('compras/'+h+'/situacion-financiera',{ metodo:'PUT',status:400,
  cuerpo:{ clave:randomUUID(),revision,revisionCompra,estado:'pendiente_confirmado',motivo:'Revisión histórica sin respaldo' } })
const corregidaHistorica = (await api(pagos+'/'+historico.id,{ metodo:'PUT',cuerpo:{
  ...confirmada, clave:randomUUID(), revision:historico.revision, evidencia:'  ',
  comprobanteReferenciaCompartida:null, motivo:'Corrección de comentario',
  comentario:'Texto operativo', aplicaciones:[await aplicacion(h,'5')],
} })).data
assert.equal(corregidaHistorica.evidencia,null)
assert.equal(corregidaHistorica.comentarioReferenciaCompartida,'Pago distinto')
await api(pagos,{ cuerpo:{ ...confirmada,clave:randomUUID(),referencia:'OTRA-REFERENCIA',
  aplicaciones:[await aplicacion(h,'5')] },status:409 })
const anulado = (await api(pagos+'/'+pago.id+'/anulacion',{ cuerpo:{ clave:randomUUID(),revision:cambio.revision,motivo:'Registro de prueba anulado' } })).data
assert.equal(anulado.estado,'anulado')
assert.equal(anulado.historial[0].accion,'anulado')
assert.equal((await ficha(a)).saldoConfirmado,'100.00')
assert.equal((await ficha(b)).saldoConfirmado,'100.00')
assert.equal((await api(pagos+'/opciones?compraId='+h)).data.formas.some(x=>x.id===formaPagoId),true)
assert.equal((await api(pagos+'/'+historico.id)).data.porAplicar,'0.00')
for (const importe of ['5.00', '6.00']) {
  const pagoSinBanco = (await api(pagos,{ status:201, cuerpo:{ clave:randomUUID(),compraId:efectivo,
    fechaPago,formaPagoId:efectivoId,moneda:'USD',importe,aplicaciones:[await aplicacion(efectivo,importe)] } })).data
  assert.equal(pagoSinBanco.evidencia,null)
}
assert.equal((await ficha(efectivo)).saldoConfirmado,'5.00')
assert.equal(preservado(),antes)
console.log('Pagos proveedor API: parcial/total, dos facturas, remanente, duplicados, moneda, histórico, revisión, anulación, concurrencia e inventario preservado.')

if (process.env.CXP_PRUEBAS_NAVEGADOR === '1') {
  const carpeta = 'node_modules/.cache/evidencia-erp-05-04-respaldo-opcional'
  mkdirSync(carpeta, { recursive: true })
  await conEdgeComprasLocal(base, token('compras-a'), async (browser, origen) => {
    for (const ancho of [1440, 390]) {
      const numero = 'PAGO-EDGE-' + ancho
      const id = compra(numero, 20)
      const otraFactura = compra(numero + '-B', 20)
      const page = await browser.newPage({ viewport: { width: ancho, height: 900 }, serviceWorkers: 'block' })
      page.setDefaultTimeout(10000)
      await page.route('**/*', route => new URL(route.request().url()).origin === origen ? route.continue() : route.abort())
      await page.goto(origen)
      await page.getByRole('navigation', { name: 'Módulos del menú principal' }).getByRole('button', { name: /^(Abrir )?Compras$/ }).click()
      await page.getByRole('navigation', { name: 'Accesos de Compras' }).getByRole('button', { name: /^(Abrir )?Cuentas por pagar$/ }).click()
      await page.getByRole('searchbox', { name: 'Buscar por proveedor o documento' }).fill(numero)
      const lista = page.getByRole(ancho >= 768 ? 'table' : 'list', { name: 'Cuentas por pagar' })
      const fila = lista.getByRole(ancho >= 768 ? 'row' : 'listitem')
        .filter({ has: page.getByText(numero, { exact: true }) })
      await fila.getByRole('button', { name: 'Proveedor sintético local' }).click()
      await page.getByRole('button', { name: 'Registrar pago' }).click()
      const dialogo = page.getByRole('dialog')
      await dialogo.getByLabel(/Importe del pago/).fill('25.00')
      await dialogo.locator('#pago-hora').fill('00:00')
      await dialogo.getByRole('combobox', { name: 'Medio de pago' }).click()
      await dialogo.getByRole('option', { name: /\(05\)/ }).click()
      await dialogo.getByRole('combobox', { name: 'Banco' }).click()
      await dialogo.getByRole('option', { name: 'Banco prueba' }).click()
      await dialogo.getByLabel('Cuenta de origen').fill('00041')
      await dialogo.locator('#pago-referencia').fill(numero)
      assert.equal(await dialogo.locator('#pago-evidencia').inputValue(), '')
      await dialogo.getByLabel('Identificador del movimiento').fill('MOV-' + ancho)
      await dialogo.locator('#pago-aplicacion-' + id).fill('10.00')
      await dialogo.locator('#pago-aplicacion-' + otraFactura).fill('5.00')
      await dialogo.getByRole('button', { name: 'Revisar pago' }).click()
      await dialogo.getByRole('button', { name: 'Confirmar pago' }).click()
      await page.getByRole('button', { name: 'Ver pago' }).waitFor()
      assert.equal((await ficha(id)).saldoConfirmado,'10.00')
      assert.equal((await ficha(otraFactura)).saldoConfirmado,'15.00')
      const registradoEnEdge = (await api(ruta+'/'+id+'/pagos')).data.items[0]
      assert.equal(registradoEnEdge.evidencia, null)
      assert.equal(registradoEnEdge.aplicaciones.length, 2)
      assert.match(registradoEnEdge.fechaHora, /T00:00:00-06:00$/)
      await page.screenshot({ path: carpeta + '/pago-parcial-' + ancho + '.png' })
      await page.getByRole('button', { name: 'Ver pago' }).click()
      await dialogo.getByRole('button', { name: 'Corregir pago' }).click()
      await dialogo.locator('#pago-aplicacion-' + id).fill('20.00')
      await dialogo.getByLabel('Motivo de corrección').fill('Se aplica el importe restante.')
      await dialogo.getByRole('button', { name: 'Revisar pago' }).click()
      await dialogo.getByRole('button', { name: 'Guardar corrección' }).click()
      await dialogo.waitFor({ state: 'hidden' })
      assert.equal((await ficha(id)).estado,'pagada')
      await page.getByRole('button', { name: 'Ver pago' }).click()
      await dialogo.getByRole('button', { name: 'Anular pago' }).click()
      await dialogo.getByLabel('Motivo de anulación').fill('Anulación verificada con datos sintéticos.')
      await dialogo.getByRole('button', { name: 'Confirmar anulación' }).click()
      await dialogo.waitFor({ state: 'hidden' })
      assert.equal((await ficha(id)).saldoConfirmado,'20.00')
      assert.equal((await ficha(otraFactura)).saldoConfirmado,'20.00')
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await page.close()
      console.log('Edge ' + ancho + ' px: registro parcial, corrección a pago total y anulación por CxP.')
    }
  }, 'node_modules/.cache/erp-05-04-dist')
}
