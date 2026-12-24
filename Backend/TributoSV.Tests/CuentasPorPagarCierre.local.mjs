import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { probarCuentasPorPagarEnEdge } from './CuentasPorPagarBrowser.local.mjs'

const base = 'http://127.0.0.1:55647'
const db = 'postgresql://postgres@127.0.0.1:55565/cxc_cxp_test?sslmode=disable'
assert.equal(process.env.COMPRAS_PRUEBAS_API, base)
assert.equal(process.env.COMPRAS_PRUEBAS_DB, db)
const sql = input => execFileSync(process.env.COMPRAS_PRUEBAS_PSQL, [db, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', '-'],
  { input, encoding: 'utf8' }).trim()
assert.equal(sql("SELECT host(inet_server_addr()) || '|' || current_database();"), '127.0.0.1|cxc_cxp_test')

sql(`
  WITH nuevas AS (
    INSERT INTO compras(empresa_id,proveedor_id,origen,tipo,numero_control,fecha_emision,moneda,total,
      confirmado_por,confirmado_en_utc,receptor_confirmado_expresamente)
    SELECT p.empresa_id,p.id,'manual','Factura','RANGO-CXP-' || lpad(n::text,2,'0'),'2026-03-01','EUR',25,
      'compras-a',now(),false FROM proveedores p CROSS JOIN generate_series(1,26) n
    WHERE p.nit='00000079999999' ORDER BY n
    RETURNING id,empresa_id,numero_control
  )
  INSERT INTO cuentas_por_pagar(empresa_id,compra_id,estado,revision,condicion_documentada,vencimiento)
  SELECT empresa_id,id,'pago_por_comprobar',0,'1',
    CASE WHEN numero_control BETWEEN 'RANGO-CXP-01' AND 'RANGO-CXP-10' THEN DATE '2026-04-01'
         WHEN numero_control BETWEEN 'RANGO-CXP-11' AND 'RANGO-CXP-21' THEN DATE '2026-04-30'
         WHEN numero_control='RANGO-CXP-22' THEN DATE '2026-03-31'
         WHEN numero_control='RANGO-CXP-23' THEN DATE '2026-05-01'
         ELSE NULL END
  FROM nuevas;
`)

const huella = () => sql(`
  SELECT json_build_array(
    (SELECT md5(coalesce(jsonb_agg(to_jsonb(i) ORDER BY i.id)::text,'')) FROM ingresos_inventario i),
    (SELECT md5(coalesce(jsonb_agg(to_jsonb(l) ORDER BY l.id)::text,'')) FROM lineas_ingreso_inventario l),
    (SELECT md5(coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.id)::text,'')) FROM lineas_salida_interna s),
    (SELECT md5(coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.id)::text,'')) FROM cobros_documentos c),
    (SELECT md5(coalesce(jsonb_agg(to_jsonb(p)::text ORDER BY to_jsonb(p)::text)::text,'')) FROM documento_pagos p)
  );`)
const antes = huella()
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
const sinFirma = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({
  sub: 'compras-a', iss: 'compras-api-local', aud: 'compras-api-local', exp: Math.floor(Date.now() / 1000) + 900,
})
const token = sinFirma + '.' + createHmac('sha256', process.env.COMPRAS_PRUEBAS_JWT).update(sinFirma).digest('base64url')
const casos = await Promise.all([[1440, 'RANGO-CXP-25'], [390, 'RANGO-CXP-26']].map(async ([ancho, numero]) => ({
  ancho, numero, compraId: Number(sql(`SELECT id FROM compras WHERE numero_control='${numero}';`)),
})))
const cxp = async id => {
  const respuesta = await fetch(base + '/api/cuentas-por-pagar/' + id, { headers: { Authorization: 'Bearer ' + token } })
  assert.equal(respuesta.status, 200)
  return respuesta.json()
}

await probarCuentasPorPagarEnEdge(base, token, casos, cxp, async (page, listado, carpeta, ancho) => {
  const esperarConsulta = filtro => page.waitForResponse(r => {
    const url = new URL(r.url())
    return url.pathname === '/api/cuentas-por-pagar' && r.ok() && filtro(url.searchParams)
  }).then(r => r.json())
  const buscar = page.getByRole('searchbox', { name: 'Buscar por proveedor o documento' })
  await buscar.fill('RANGO-CXP-')
  await listado.getByText('RANGO-CXP-26', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Página siguiente' }).click()
  await listado.getByText('RANGO-CXP-01', { exact: true }).waitFor()
  await page.getByRole('button', { name: /^Filtros/ }).click()
  const desde = page.getByLabel('Vencimiento desde')
  const hasta = page.getByLabel('Vencimiento hasta')
  await desde.fill('01/04/2026')
  const primera = esperarConsulta(q => q.get('vencimientoDesde') === '2026-04-01' && q.get('vencimientoHasta') === '2026-04-30')
  await hasta.fill('30/04/2026')
  const filtrada = await primera
  assert.deepEqual([filtrada.total, filtrada.pagina, filtrada.items.length], [21, 1, 20])
  assert.ok(filtrada.items.some(f => f.vencimiento === '2026-04-30'))
  await listado.getByText('RANGO-CXP-21', { exact: true }).waitFor()
  assert.equal(await listado.getByText('RANGO-CXP-23', { exact: true }).count(), 0)
  const siguiente = esperarConsulta(q => q.get('pagina') === '2'
    && q.get('vencimientoDesde') === '2026-04-01' && q.get('vencimientoHasta') === '2026-04-30')
  await page.getByRole('button', { name: 'Página siguiente' }).click()
  const segunda = await siguiente
  assert.deepEqual([segunda.pagina, segunda.total, segunda.items.map(f => f.vencimiento)], [2, 21, ['2026-04-01']])
  await listado.getByText('RANGO-CXP-01', { exact: true }).waitFor()
  assert.equal(await buscar.inputValue(), 'RANGO-CXP-')
  await page.screenshot({ path: carpeta + '/vencimiento-' + ancho + '.png' })
  const limpia = esperarConsulta(q => q.get('pagina') === '1' && !q.get('buscar')
    && !q.get('vencimientoDesde') && !q.get('vencimientoHasta'))
  await page.getByRole('button', { name: 'Limpiar filtros' }).click()
  const restablecida = await limpia
  assert.ok(restablecida.total >= 26)
  assert.equal(await buscar.inputValue(), '')
  assert.equal(await desde.inputValue(), '')
  assert.equal(await hasta.inputValue(), '')
  await listado.getByText('RANGO-CXP-26', { exact: true }).waitFor()
  console.log('Edge ' + ancho + ' px: ambos extremos incluidos, 20 + 1 resultados, búsqueda conservada y limpieza vuelve a la primera página.')
})

assert.equal(huella(), antes, 'La revisión financiera modificó inventario, cobros o pagos.')
console.log('PostgreSQL: huella de ingresos, salidas, cobros y pagos idéntica antes y después de ambas revisiones.')
