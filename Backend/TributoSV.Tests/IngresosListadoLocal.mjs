import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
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
async function api(ruta, { actor = 'compras-a', cuerpo, status = 200 } = {}) {
  const respuesta = await fetch(base + '/api/' + ruta, { method: cuerpo ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token(actor), 'Content-Type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined })
  const texto = await respuesta.text()
  assert.equal(respuesta.status, status, texto)
  return texto.startsWith('{') ? JSON.parse(texto) : texto
}

const pais = await api('proveedores', { status: 201, cuerpo: {
  paisCodigo: 'MX', nombreLegal: 'Proveedor internacional sintético', identificacionExtranjera: 'MX-ING-001',
} })
const mesLocal = "(date_trunc('month', now() AT TIME ZONE 'America/El_Salvador'))::date"
const primero = sql('SELECT ' + mesLocal)
const ultimo = sql(`SELECT (${mesLocal} + interval '1 month - 1 day')::date`)
const previo = sql('SELECT ' + mesLocal + ' - 1')
const posterior = sql(`SELECT (${mesLocal} + interval '1 month')::date`)
const empresaA = Number(sql("SELECT empresa_id FROM pertenencias_empresa WHERE usuario_id='compras-a'"))
const empresaB = Number(sql("SELECT empresa_id FROM pertenencias_empresa WHERE usuario_id='compras-b'"))
const compraId = Number(sql(`INSERT INTO compras(empresa_id, proveedor_id, origen, tipo, numero_control, fecha_emision,
    moneda, total, confirmado_por, confirmado_en_utc, receptor_confirmado_expresamente)
  VALUES (${empresaA}, ${pais.id}, 'manual', 'Factura comercial', 'INV-00051', '${previo}', 'MXN', 5, 'compras-a', now(), false)
  RETURNING id;`))
sql(`
  INSERT INTO compra_lineas (compra_id,numero,descripcion,cantidad,unidad,importe,destino)
  VALUES (${compraId},1,'Unidad de prueba',2,'59',5,'inventario');
  INSERT INTO ingresos_inventario (empresa_id, clave, huella, fecha_recepcion, confirmado_por, confirmado_en_utc,
    proveedor_id,tipo_documento_respaldo,numero_documento_respaldo)
  SELECT ${empresaA}, gen_random_uuid(), repeat('0',64), '${primero}', 'compras-a', now(),
    (SELECT id FROM proveedores WHERE nit='00000079999999'), 'Remisión', 'LISTA-00' || n
  FROM generate_series(1,12) n ORDER BY n;

  INSERT INTO ingresos_inventario (empresa_id, clave, huella, fecha_recepcion, confirmado_por, confirmado_en_utc,
    compra_id,tipo_documento_respaldo,numero_documento_respaldo)
  VALUES (${empresaA},gen_random_uuid(),repeat('0',64),'${ultimo}','compras-a',now(),${compraId},NULL,NULL),
    (${empresaA},gen_random_uuid(),repeat('0',64),'${previo}','compras-a',now(),NULL,'Remisión','LISTA-ANTERIOR'),
    (${empresaA},gen_random_uuid(),repeat('0',64),'${posterior}','compras-a',now(),NULL,'Remisión','LISTA-POSTERIOR'),
    (${empresaB},gen_random_uuid(),repeat('0',64),'${primero}','compras-b',now(),NULL,'Remisión','LISTA-AJENA');
`)

const huella = () => sql(`SELECT md5((SELECT jsonb_agg(to_jsonb(i) ORDER BY i.id)::text FROM ingresos_inventario i) ||
  (SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id)::text FROM lineas_ingreso_inventario l))`)
const inicial = huella()
const mes = await api('inventario/ingresos')
assert.equal(mes.total, 13)
assert.equal(mes.pagina, 1)
assert.equal(mes.tamano, 20)
assert.deepEqual(mes.items[0], { id: mes.items[0].id, fechaRecepcion: ultimo, proveedorNombre: 'Proveedor internacional sintético',
  tipoDocumento: 'Factura comercial', numeroDocumento: 'INV-00051', compraId, cantidadLineas: 0 })
assert.equal(mes.items.at(-1).fechaRecepcion, primero)
const pagina = await api('inventario/ingresos?buscar=lista-&pagina=2&tamano=10')
assert.equal(pagina.total, 12)
assert.equal(pagina.pagina, 2)
assert.deepEqual(pagina.items.map(x => x.numeroDocumento), ['LISTA-002', 'LISTA-001'])
assert.equal((await api('inventario/ingresos?buscar=00051')).total, 1)
assert.equal((await api('inventario/ingresos?buscar=INTERNACIONAL')).total, 1)
assert.equal((await api('inventario/ingresos?buscar=%25')).total, 0)
const anterior = await api(`inventario/ingresos?fechaDesde=${previo}&fechaHasta=${previo}`)
assert.deepEqual(anterior.items.map(x => x.numeroDocumento), ['LISTA-ANTERIOR'])
const abierto = await api(`inventario/ingresos?fechaDesde=${ultimo}`)
assert.deepEqual(abierto.items.map(x => x.numeroDocumento), ['LISTA-POSTERIOR','INV-00051'])
const historico = await api('inventario/ingresos?fechaDesde=2025-02-05&fechaHasta=2025-02-05&buscar=HIST-IMPORTANTE')
assert.equal(historico.items[0].cantidadLineas, 1)
assert.equal(historico.items[0].compraId, null)
assert.equal(historico.items[0].proveedorNombre, 'Proveedor sintético local')
assert.equal((await api('inventario/ingresos/' + historico.items[0].id)).numeroDocumentoRespaldo, 'HIST-IMPORTANTE-001')
const ajena = await api('inventario/ingresos', { actor: 'compras-b' })
assert.deepEqual(ajena.items.map(x => x.numeroDocumento), ['LISTA-AJENA'])
await api('inventario/ingresos/' + ajena.items[0].id, { status: 404 })
await api('inventario/ingresos', { actor: 'compras-revisor', status: 403 })
await api('inventario/ingresos', { actor: 'compras-sin-empresa', status: 403 })
await api(`inventario/ingresos?fechaDesde=${ultimo}&fechaHasta=${previo}`, { status: 400 })
await api('inventario/ingresos?fechaDesde=2026-2-01', { status: 400 })
assert.equal(huella(), inicial)
console.log('Ingresos API/PostgreSQL: mes civil, extremos inclusivos, búsqueda global y paginación, internacional/histórico, dos empresas, permisos y lectura sin cambios.')

if (process.env.CXP_PRUEBAS_NAVEGADOR === '1') {
  const evidencia = 'node_modules/.cache/evidencia-listado-ingresos'
  mkdirSync(evidencia, { recursive: true })
  await conEdgeComprasLocal(base, token('compras-a'), async (browser, origen) => {
    for (const ancho of [1440, 390]) {
      const page = await browser.newPage({ viewport: { width: ancho, height: 900 }, serviceWorkers: 'block' })
      page.setDefaultTimeout(10000)
      await page.route('**/*', route => new URL(route.request().url()).origin === origen ? route.continue() : route.abort())
      let consultasFormulario = 0
      page.on('request', r => { if (new URL(r.url()).pathname === '/api/inventario/opciones') consultasFormulario++ })
      const menu = page.getByRole('navigation', { name: 'Módulos del menú principal' })
      await page.goto(origen)
      await menu.getByRole('button', { name: /^(Abrir )?Bodega$/ }).click()
      await page.getByRole('navigation', { name: 'Accesos de Bodega' }).getByRole('button', { name: /^(Abrir )?Ingresos$/ }).click()
      const lista = page.getByRole(ancho >= 768 ? 'table' : 'list', { name: 'Ingresos registrados' })
      const buscador = page.getByRole('searchbox', { name: 'Buscar ingreso' })
      await lista.getByText('INV-00051', { exact: true }).waitFor()
      const formulario = page.getByRole('heading', { name: 'Datos de la recepción' })
      assert.equal(await formulario.isVisible(), false)
      assert.equal(consultasFormulario, 0)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await page.screenshot({ path: evidencia + '/listado-' + ancho + '.png' })
      await buscador.fill('lista-')
      await page.getByRole('combobox', { name: /Por página/ }).click()
      await page.getByRole('option', { name: '10', exact: true }).click()
      await page.getByRole('button', { name: 'Página siguiente' }).click()
      await lista.getByText('LISTA-001', { exact: true }).waitFor()
      const fila = lista.getByRole(ancho >= 768 ? 'row' : 'listitem').filter({ hasText: 'LISTA-001' })
      await fila.getByRole('button', { name: 'Ver ingreso' }).click()
      const dialogo = page.getByRole('dialog')
      await dialogo.getByText('Documento de respaldo: Remisión · LISTA-001', { exact: true }).waitFor()
      await dialogo.getByRole('button', { name: 'Cerrar' }).click()
      await lista.getByText('LISTA-001', { exact: true }).waitFor()
      await page.getByRole('button', { name: /^Filtros/ }).click()
      const formato = previo.split('-').reverse().join('/')
      await page.getByLabel('Fecha de recepción desde').fill(formato)
      await page.getByLabel('Fecha de recepción hasta').fill(formato)
      await lista.getByText('LISTA-ANTERIOR', { exact: true }).waitFor()
      await page.getByRole('button', { name: 'Limpiar filtros' }).click()
      await lista.getByText('INV-00051', { exact: true }).waitFor()
      await page.getByRole('button', { name: 'Registrar ingreso', exact: true }).click()
      await formulario.waitFor()
      assert.ok(consultasFormulario > 0)
      await page.getByRole('button', { name: 'Volver a ingresos' }).click()
      await lista.getByText('INV-00051', { exact: true }).waitFor()

      await page.goto(origen)
      await menu.getByRole('button', { name: /^(Abrir )?Compras$/ }).click()
      await page.getByRole('navigation', { name: 'Accesos de Compras' })
        .getByRole('button', { name: /^(Abrir )?Registro de compras$/ }).click()
      await page.getByRole('searchbox', { name: 'Buscar compra' }).fill('INV-00051')
      await page.getByRole('button', { name: 'Ver compra INV-00051' }).click()
      await page.getByRole('button', { name: 'Registrar recepción' }).click()
      await formulario.waitFor()
      await page.getByRole('combobox', { name: 'Compra de referencia (opcional)' }).getByText(/INV-00051/).waitFor()
      assert.equal(await lista.isVisible(), false)
      await page.close()
      console.log('Edge ' + ancho + ' px: listado inicial, filtros, paginación, detalle, formulario explícito y recepción directa desde Compra.')
    }
  }, 'node_modules/.cache/listado-ingresos-dist')
  assert.equal(huella(), inicial)
}
