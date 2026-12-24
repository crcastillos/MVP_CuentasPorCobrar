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
async function api(ruta, data, actor = 'compras-a', method) {
  const r = await fetch(base + '/api/' + ruta, { method: method ?? (data === undefined ? 'GET' : 'POST'),
    headers: { Authorization: 'Bearer ' + token(actor), 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data) })
  const raw = await r.text()
  return { status: r.status, data: raw.startsWith('{') || raw.startsWith('[') ? JSON.parse(raw) : raw }
}
function esperado(respuesta, status) {
  assert.equal(respuesta.status, status, JSON.stringify(respuesta))
  return respuesta.data
}

const empresa = Number(sql("SELECT empresa_id FROM pertenencias_empresa WHERE usuario_id='compras-a'"))
const productoId = Number(sql("SELECT id FROM productos WHERE codigo='HISTORICO'"))
const estanteId = Number(sql("SELECT id FROM estantes WHERE codigo='HIST-E'"))
sql(`
  INSERT INTO "CAT022" (codigo,nombre,created_at,updated_at) VALUES ('36','NIT',now(),now()) ON CONFLICT DO NOTHING;
  INSERT INTO clientes (nombre,tipo_documento,numero_documento,identificacion_normalizada,activo,creado_por,actualizado_por,created_at,updated_at,empresa_id)
  VALUES ('Cliente sintético','36','00000000000011','00000000000011',true,'compras-a','compras-a',now(),now(),${empresa});
  INSERT INTO formas_pago(codigo,nombre,activo,created_at,updated_at)
  VALUES ('01','Efectivo',true,now(),now()) ON CONFLICT(codigo) DO UPDATE SET activo=true;
`)
const formaPagoId = Number(sql("SELECT id FROM formas_pago WHERE codigo='01'"))
const fechaPago = sql("SELECT (now() AT TIME ZONE 'America/El_Salvador')::date")
async function oferta(cantidad, nombre, producto = productoId) {
  const id = Number(sql(`
    INSERT INTO presupuestos(empresa_id,cliente_id,tipo,valido_hasta,comentarios,subtotal,iva,clave_creacion,
      huella_creacion,revision,grupo_version,numero_version,estado,creado_por,actualizado_por,creado_en,actualizado_en)
    SELECT empresa_id,id,'03','${fechaPago}'::date+1,'[]',100,13,gen_random_uuid(),'test',gen_random_uuid(),
      gen_random_uuid(),1,'aprobado','compras-a','compras-a',now(),now() FROM clientes WHERE empresa_id=${empresa} RETURNING id;
  `))
  const linea = Number(sql(`INSERT INTO presupuesto_lineas (empresa_id,presupuesto_id,posicion,producto_id,nombre,
    cantidad,precio_unitario,comentario,subtotal,iva) VALUES (${empresa},${id},1,${producto},'Mercancía',${cantidad},1,'',1,0) RETURNING id;`))
  sql(`INSERT INTO presupuesto_eventos(empresa_id,presupuesto_id,clave,accion,actor_id,fecha)
    VALUES (${empresa},${id},gen_random_uuid(),'aprobar','compras-revisor',now());`)
  esperado(await api(`presupuestos/${id}/anticipo`, { clave: randomUUID(), fechaPago, importe: '10', formaPagoId, referencia: nombre }), 201)
  const estado = esperado(await api(`presupuestos/${id}/adquisicion`), 200)
  assert.equal(estado.puedeVincular, true)
  assert.equal(estado.lineas[0].inventariable, true)
  return { id, linea, estado }
}
function compra(numero, cantidad = 10) {
  const id = Number(sql(`INSERT INTO compras(empresa_id,proveedor_id,origen,tipo,numero_control,fecha_emision,
     moneda,total,confirmado_por,confirmado_en_utc,receptor_confirmado_expresamente)
     SELECT empresa_id,id,'manual','01','${numero}','2025-02-05','USD',21,'compras-a',now(),false FROM proveedores
     WHERE nit='00000079999999' RETURNING id;`))
  const linea = Number(sql(`INSERT INTO compra_lineas(compra_id,numero,descripcion,cantidad,unidad,importe,destino)
    VALUES (${id},1,'Mercancía',${cantidad},'59',21,'inventario') RETURNING id;`))
  sql(`INSERT INTO cuentas_por_pagar(empresa_id,compra_id,estado,revision) VALUES(${empresa},${id},'pago_por_comprobar',0)`)
  return { id, linea }
}
function captura(oferta, doc, cantidad, extra) {
  return { clave: randomUUID(), revisionPresupuesto: oferta.estado.revisionPresupuesto,
    revisionAnticipo: oferta.estado.revisionAnticipo, revisionCompra: 0, presupuestoLineaId: oferta.linea,
    compraLineaId: doc.linea, cantidad, unidadVerificada: '59', ...extra }
}
const vincular = (oferta, cuerpo, actor) => api(`presupuestos/${oferta.id}/adquisicion/vinculos`, cuerpo, actor)
const a = await oferta(6, 'ANT-A')
const b = await oferta(2, 'ANT-B')
const c = await oferta(5, 'ANT-C')
const doc = compra('ERP-0503-005')
const stock = () => sql('SELECT coalesce(sum(cantidad),0) FROM lineas_ingreso_inventario')
const stockInicial = stock()
const cxp = () => sql('SELECT md5(jsonb_agg(to_jsonb(cx) ORDER BY cx.compra_id)::text) FROM cuentas_por_pagar cx')
const cxpInicial = cxp()
const ca = captura(a, doc, '6')
const cb = captura(b, doc, '2')
assert.equal((await vincular(a, ca, 'compras-b')).status, 404)
assert.equal((await vincular(a, ca, 'compras-revisor')).status, 403)
assert.equal((await vincular(a, { ...ca, cantidad: '0.00001' })).status, 400)
const [va, vb] = (await Promise.all([vincular(a, ca), vincular(b, cb)])).map(r => esperado(r, 200))
assert.deepEqual(esperado(await vincular(a, ca), 200), va)
assert.equal((await vincular(c, captura(c, doc, '3'))).status, 400)
assert.equal(stock(), stockInicial)
const comprobado = esperado(await api(`presupuestos/${a.id}/adquisicion`), 200)
assert.equal(comprobado.asignaciones[0].numeroDocumento, 'ERP-0503-005')
assert.equal(comprobado.historial[0].cantidadNueva, '6')
assert.equal(esperado(await api(`presupuestos/${a.id}/anticipo`), 200).puedeEditar, false)
const detalle = esperado(await api(`compras/${doc.id}`), 200)
assert.deepEqual(detalle.lineas[0].general, { cantidad: '2', recibida: '0', pendiente: '2' })
const ingreso = { clave: randomUUID(), compraId: doc.id, fechaRecepcion: fechaPago, lineas: [
  { productoId, estanteId, control: 'LOTE', cantidad: '5', costoUnitario: '0.00000001', lote: 'RX-0503',
    caducidad: '2028-01-01', compraLineaId: doc.linea, unidad: '59', distribucion: [
      { asignacionId: va.asignacionId, cantidad: '3' }, { asignacionId: vb.asignacionId, cantidad: '1' },
      { asignacionId: null, cantidad: '1' },
    ] },
] }
const mala = structuredClone(ingreso)
mala.lineas[0].distribucion[2].cantidad = '2'
assert.equal((await api('inventario/ingresos', mala)).status, 400)
assert.equal(stock(), stockInicial)
const confirmada = esperado(await api('inventario/ingresos', ingreso), 201)
assert.equal(esperado(await api('inventario/ingresos', ingreso), 200).id, confirmada.id)
const distribución = esperado(await api(`inventario/ingresos/${confirmada.id}`), 200).distribucion
assert.equal(distribución.find(x => x.asignacionId === va.asignacionId).referencia, 'P-' + a.id)
assert.equal(distribución.find(x => x.asignacionId === vb.asignacionId).numeroVersion, 1)
assert.equal(distribución.find(x => x.asignacionId === null).referencia, null)
const posterior = esperado(await api(`compras/${doc.id}`), 200)
assert.deepEqual(posterior.lineas[0].asignaciones.map(x => x.recibida).sort(), ['1', '3'])
assert.equal(posterior.lineas[0].general.pendiente, '1')
assert.equal((await vincular(a, captura(a, doc, '2', { asignacionId: va.asignacionId,
  revisionAsignacion: comprobado.asignaciones[0].revisionAsignacion, motivo: 'Prueba de límite' }))).status, 400)
assert.equal(cxp(), cxpInicial)
assert.equal(Number(stock()) - Number(stockInicial), 5)

const historica = compra('HIST-IMPORTANTE-001')
const vc = esperado(await vincular(c, captura(c, historica, '5')), 200)
const conciliaciones = esperado(await api(`inventario/compras/${historica.id}/conciliaciones`), 200)
const candidata = conciliaciones.candidatos[0]
const conciliar = { clave: randomUUID(), accion: 'conciliar', ingresoId: candidata.ingresoId, evidencia: 'Factura y recepción cotejadas',
  asignaciones: [{ ingresoLineaId: candidata.lineas[0].id, compraLineaId: historica.linea, unidad: '59',
    distribucion: [{ asignacionId: vc.asignacionId, cantidad: '5' }, { asignacionId: null, cantidad: '1' }],
  }] }
const antesHistorico = stock()
const conciliada = esperado(await api(`inventario/compras/${historica.id}/conciliaciones`, conciliar), 200)
assert.deepEqual(esperado(await api(`inventario/compras/${historica.id}/conciliaciones`, conciliar), 200), conciliada)
assert.equal(stock(), antesHistorico)
assert.equal(esperado(await api(`compras/${historica.id}`), 200).lineas[0].asignaciones[0].recibida, '5')
const hist = esperado(await api(`inventario/compras/${historica.id}/conciliaciones`), 200).historial[0]
assert.equal(hist.asignaciones[0].distribucion.find(x => x.asignacionId === vc.asignacionId).referencia, 'P-' + c.id)
assert.equal(hist.distribucion.find(x => x.asignacionId === null).numeroVersion, null)
const correccionHistorica = structuredClone(conciliar)
correccionHistorica.clave = randomUUID()
correccionHistorica.accion = 'corregir'
correccionHistorica.motivo = 'Una unidad se atribuyó al inventario general'
correccionHistorica.asignaciones[0].distribucion[0].cantidad = '4'
correccionHistorica.asignaciones[0].distribucion[1].cantidad = '2'
esperado(await api(`inventario/compras/${historica.id}/conciliaciones`, correccionHistorica), 200)
assert.equal(stock(), antesHistorico)
assert.equal(esperado(await api(`compras/${historica.id}`), 200).lineas[0].asignaciones[0].recibida, '4')

const paraCorregir = compra('ERP-0503-CORRECCION', 3)
const d = await oferta(3, 'ANT-D')
const edicion = esperado(await vincular(d, captura(d, paraCorregir, '3')), 200)
const revisionAsignacion = esperado(await api(`presupuestos/${d.id}/adquisicion`), 200).asignaciones[0].revisionAsignacion
const corregir = captura(d, paraCorregir, '2', { asignacionId: edicion.asignacionId, revisionAsignacion, motivo: 'Una unidad quedó general' })
assert.deepEqual(esperado(await vincular(d, corregir), 200), edicion)
assert.equal((await vincular(d, { ...corregir, clave: randomUUID(), cantidad: '1' })).status, 409)
assert.deepEqual(esperado(await vincular(d, corregir), 200), edicion)
const auditada = esperado(await api(`presupuestos/${d.id}/adquisicion`), 200)
assert.deepEqual(auditada.historial.map(x => [x.cantidadAnterior, x.cantidadNueva]), [['3','2'], ['0','3']])

const concurrente = compra('ERP-0503-CONCURRENTE', 3)
const e = await oferta(3, 'ANT-E')
const f = await oferta(3, 'ANT-F')
sql(`
  INSERT INTO "CAT011" (codigo,nombre,created_at,updated_at) VALUES ('2','Servicios',now(),now()) ON CONFLICT DO NOTHING;
  INSERT INTO productos (empresa_id,nombre,tipo_item_codigo,codigo,tipo_control_inventario)
  VALUES (${empresa},'Servicio de prueba','2','SERV-0503','SERVICIO');
  INSERT INTO presupuesto_lineas (empresa_id,presupuesto_id,posicion,producto_id,nombre,cantidad,precio_unitario,comentario,subtotal,iva)
  SELECT ${empresa},${e.id},2,id,nombre,1,1,'',1,0 FROM productos WHERE codigo='SERV-0503';
  INSERT INTO presupuesto_lineas (empresa_id,presupuesto_id,posicion,comentario,subtotal,iva)
  VALUES (${empresa},${e.id},3,'Nota informativa',0,0);
`)
const lineasMixtas = esperado(await api(`presupuestos/${e.id}/adquisicion`), 200).lineas
assert.deepEqual(lineasMixtas.map(x => x.inventariable), [true, false, false])
assert.match(lineasMixtas[1].motivoNoVinculable, /servicio/i)
assert.match(lineasMixtas[2].motivoNoVinculable, /comentario/i)
assert.equal((await vincular(e, captura(e, concurrente, '1', { presupuestoLineaId: lineasMixtas[1].id }))).status, 400)
const carreras = await Promise.all([vincular(e, captura(e, concurrente, '3')), vincular(f, captura(f, concurrente, '3'))])
assert.deepEqual(carreras.map(x => x.status).sort(), [200, 400])

sql(`UPDATE presupuestos SET valido_hasta='${fechaPago}'::date-1 WHERE id=${a.id}`)
assert.equal(esperado(await api(`presupuestos/${a.id}/adquisicion`), 200).puedeVincular, false)
const segundo = structuredClone(ingreso)
segundo.clave = randomUUID()
segundo.lineas[0].lote = 'RX-0503-SEGUNDO'
esperado(await api('inventario/ingresos', segundo), 201)
assert.equal(esperado(await api(`compras/${doc.id}`), 200).lineas[0].pendiente, 0)

const serieProducto = Number(sql(`INSERT INTO productos (empresa_id,nombre,tipo_item_codigo,codigo,tipo_control_inventario)
  VALUES (${empresa},'Serie sintética','1','SERIE-0503','SERIE') RETURNING id;`))
const porSerie = await oferta(2, 'ANT-SERIE', serieProducto)
const compraSerie = compra('ERP-0503-SERIES', 3)
const vinculoSerie = esperado(await vincular(porSerie, captura(porSerie, compraSerie, '2')), 200)
const ingresoSerie = { clave: randomUUID(), compraId: compraSerie.id, fechaRecepcion: fechaPago, lineas: [
  { productoId: serieProducto, estanteId, control: 'SERIE', cantidad: '3', costoUnitario: '1', compraLineaId: compraSerie.linea,
    unidad: '59', series: ['001', '002', '003'], distribucion: [
      { asignacionId: vinculoSerie.asignacionId, cantidad: '2', series: ['001', '003'] },
      { asignacionId: null, cantidad: '1', series: ['002'] },
    ] },
] }
const serieDuplicada = structuredClone(ingresoSerie)
serieDuplicada.lineas[0].distribucion[1].series = ['003']
assert.equal((await api('inventario/ingresos', serieDuplicada)).status, 400)
const recibidaSerie = esperado(await api('inventario/ingresos', ingresoSerie), 201)
const destinosSeries = esperado(await api(`inventario/ingresos/${recibidaSerie.id}`), 200).distribucion
assert.deepEqual(destinosSeries.filter(x => x.asignacionId !== null).flatMap(x => x.series).sort(), ['001', '003'])
assert.deepEqual(destinosSeries.find(x => x.asignacionId === null).series, ['002'])
if (process.env.CXP_PRUEBAS_NAVEGADOR === '1') {
  const evidencia = 'node_modules/.cache/evidencia-erp-05-03'
  mkdirSync(evidencia, { recursive: true })
  await conEdgeComprasLocal(base, token('compras-a'), async (browser, origen) => {
    for (const ancho of [1440, 390]) {
      const page = await browser.newPage({ viewport: { width: ancho, height: 900 }, serviceWorkers: 'block' })
      page.setDefaultTimeout(10000)
      await page.route('**/*', route => new URL(route.request().url()).origin === origen ? route.continue() : route.abort())
      await page.goto(origen)
      await page.getByRole('navigation', { name: 'Módulos del menú principal' }).getByRole('button', { name: /^(Abrir )?Ventas$/ }).click()
      await page.getByRole('navigation', { name: 'Accesos de Ventas' }).getByRole('button', { name: /^(Abrir )?Presupuestos$/ }).click()
      if (ancho >= 768) await page.getByRole('button', { name: new RegExp('Ver presupuesto P-' + d.id + '\\b') }).click()
      else await page.getByRole('list', { name: 'Presupuestos' }).getByRole('button', { name: new RegExp('P-' + d.id + '\\b') }).click()
      await page.getByRole('heading', { name: 'Compra bajo pedido' }).waitFor()
      await page.getByText('Proveedor sintético local · ERP-0503-CORRECCION', { exact: true }).waitFor()
      const vigente = esperado(await api(`presupuestos/${d.id}/adquisicion`), 200).asignaciones[0]
      await page.getByRole('button', { name: 'Corregir asignación' }).click()
      const dialogo = page.getByRole('dialog')
      const nuevaCantidad = ancho === 1440 ? '3' : '2'
      await dialogo.getByLabel('Cantidad a vincular').fill(nuevaCantidad)
      await dialogo.getByLabel('Motivo de la corrección').fill('Verificación de la revisión desde Edge')
      const confirmaProducto = dialogo.getByRole('checkbox', { name: /Confirmo que el producto y la unidad/ })
      if (!(await confirmaProducto.isChecked())) await confirmaProducto.check()
      await dialogo.getByRole('button', { name: 'Revisar corrección' }).click()
      const guardado = page.waitForResponse(r => r.request().method() === 'POST' &&
        new URL(r.url()).pathname === `/api/presupuestos/${d.id}/adquisicion/vinculos`)
      await dialogo.getByRole('button', { name: 'Guardar corrección' }).click()
      const respuestaCorreccion = await guardado
      assert.equal(respuestaCorreccion.request().postDataJSON().revisionAsignacion, vigente.revisionAsignacion)
      assert.equal(respuestaCorreccion.status(), 200)
      await page.getByRole('status').filter({ hasText: 'Las existencias no cambiaron.' }).waitFor()
      const corregida = esperado(await api(`presupuestos/${d.id}/adquisicion`), 200).asignaciones[0]
      assert.equal(corregida.cantidad, nuevaCantidad)
      assert.ok(corregida.revisionAsignacion > vigente.revisionAsignacion)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await page.screenshot({ path: evidencia + '/presupuesto-' + ancho + '.png' })
      await page.goto(origen)
      await page.getByRole('navigation', { name: 'Módulos del menú principal' }).getByRole('button', { name: /^(Abrir )?Bodega$/ }).click()
      await page.getByRole('navigation', { name: 'Accesos de Bodega' }).getByRole('button', { name: /^(Abrir )?Ingresos$/ }).click()
      await page.getByRole('combobox', { name: 'Compra de referencia (opcional)' }).click()
      await page.getByRole('option', { name: /ERP-0503-CORRECCION/ }).click()
      await page.getByRole('combobox', { name: 'Línea de la compra' }).click()
      await page.getByRole('option', { name: /Línea 1 · Mercancía/ }).click()
      await page.getByRole('group', { name: 'Destino de esta recepción' }).waitFor()
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await page.screenshot({ path: evidencia + '/distribucion-' + ancho + '.png' })
      await page.getByRole('combobox', { name: 'Producto', exact: true }).click()
      await page.getByRole('option', { name: /HISTORICO/ }).click()
      await page.getByRole('combobox', { name: 'Estante' }).click()
      await page.getByRole('option', { name: /HIST-E/ }).click()
      await page.getByLabel('Cantidad', { exact: true }).fill('1')
      await page.getByLabel('Unidad física recibida').fill('59')
      await page.getByLabel('Costo unitario en dólares').fill('1.12345678')
      await page.getByLabel('Código de lote').fill('EDGE-' + ancho)
      await page.locator('input[id$="caducidad"]').fill('2028-01-01')
      await page.getByRole('group', { name: 'Destino de esta recepción' }).getByLabel(new RegExp('P-' + d.id + '\\b')).fill('1')
      await page.getByRole('button', { name: 'Confirmar ingreso' }).click()
      await page.getByText('Ingreso registrado.', { exact: true }).waitFor()
      assert.equal(esperado(await api(`compras/${paraCorregir.id}`), 200).lineas[0].asignaciones[0].recibida, ancho === 1440 ? '1' : '2')
      await page.close()
      console.log('Edge ' + ancho + ' px: Ventas → Presupuestos y Bodega → Ingresos con API real.')
    }
  }, 'node_modules/.cache/erp-05-03-dist')
}
console.log('ERP-05-03: asignación 6/2/2, empresa y revisor, capacidad, anticipo, auditoría, recepción 3/1/1, rollback, CxP e histórico.')
