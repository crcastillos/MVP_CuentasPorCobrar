import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { conEdgeComprasLocal } from './CuentasPorPagarBrowser.local.mjs'

const base = 'http://127.0.0.1:55647'
const db = 'postgresql://postgres@127.0.0.1:55565/cxc_cxp_test?sslmode=disable'
assert.equal(process.env.COMPRAS_PRUEBAS_API, base)
assert.equal(process.env.COMPRAS_PRUEBAS_DB, db)
const sql = input => execFileSync(process.env.COMPRAS_PRUEBAS_PSQL,
  [db, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', '-'], { input, encoding: 'utf8' }).trim()
assert.equal(sql("SELECT host(inet_server_addr()) || '|' || current_database()"), '127.0.0.1|cxc_cxp_test')
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
function token(sub) {
  const claims = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({
    sub, iss: 'compras-api-local', aud: 'compras-api-local', exp: Math.floor(Date.now() / 1000) + 900,
  })
  return claims + '.' + createHmac('sha256', process.env.COMPRAS_PRUEBAS_JWT).update(claims).digest('base64url')
}
async function api(path, method = 'GET', data, actor = 'compras-a') {
  const r = await fetch(base + '/api/' + path, { method,
    headers: { Authorization: 'Bearer ' + token(actor), 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data) })
  return { status: r.status, data: await r.json().catch(() => null) }
}
function expect(r, status) {
  assert.equal(r.status, status, JSON.stringify(r))
  return r.data
}
const empresa = Number(sql("SELECT empresa_id FROM pertenencias_empresa WHERE usuario_id='compras-a'"))
const producto = Number(sql("SELECT id FROM productos WHERE codigo='HISTORICO'"))
const origen = Number(sql("SELECT id FROM lineas_ingreso_inventario WHERE lote='LOTE HISTÓRICO'"))
const hoy = sql("SELECT (now() AT TIME ZONE 'America/El_Salvador')::date")
assert.equal(sql(`SELECT count(*) FROM ventas_presupuesto WHERE empresa_id<>${empresa} AND NOT seguimiento_despacho`), '2')
sql(`
  INSERT INTO "CAT022"(codigo,nombre,created_at,updated_at) VALUES ('36','NIT',now(),now()) ON CONFLICT DO NOTHING;
  UPDATE empresas SET tipo_persona='2', identificador_fiscal='NIT', nrc_normalizado='123456',
    actividad='62010', departamento='06', municipio='23', distrito='03',
    complemento='Calle de ejemplo y número 1', telefono='22223333', correo_fiscal='a@example.com' WHERE id=${empresa};
  INSERT INTO clientes(nombre,tipo_documento,numero_documento,identificacion_normalizada,nrc,nrc_normalizado,
    actividad,departamento,municipio,distrito,complemento,telefono,correo,activo,creado_por,actualizado_por,created_at,updated_at,empresa_id)
  VALUES ('Cliente sintético','36','00000000000011','00000000000011','123457','123457',
    '62010','06','23','03','Calle de ejemplo y número 2','22223434','b@example.com',
    true,'compras-a','compras-a',now(),now(),${empresa});
  UPDATE lineas_ingreso_inventario SET unidad='59', caducidad='${hoy}'::date-1 WHERE id=${origen};
`)
function presupuesto(tipo, num, productoId = producto, origenId = origen, cantidad = 1) {
  const id = Number(sql(`INSERT INTO presupuestos(empresa_id,cliente_id,tipo,valido_hasta,comentarios,subtotal,iva,
    clave_creacion,huella_creacion,revision,grupo_version,numero_version,estado,creado_por,actualizado_por,creado_en,actualizado_en)
    SELECT empresa_id,id,'${tipo}','${hoy}'::date+2,'[]',10*${cantidad},1.3*${cantidad},gen_random_uuid(),'test',gen_random_uuid(),
      gen_random_uuid(),1,'aprobado','compras-a','compras-a',now(),now() FROM clientes WHERE empresa_id=${empresa} RETURNING id;`))
  const lineaId = Number(sql(`INSERT INTO presupuesto_lineas(empresa_id,presupuesto_id,posicion,producto_id,codigo,nombre,tipo_item_codigo,
    cantidad,precio_unitario,comentario,subtotal,iva,unidad_codigo) VALUES(${empresa},${id},1,${productoId},'HISTORICO','Pieza de prueba','1',
    ${cantidad},10,'',10*${cantidad},1.30*${cantidad},'59') RETURNING id;`))
  sql(`INSERT INTO presupuesto_lineas(empresa_id,presupuesto_id,posicion,comentario,subtotal,iva)
    VALUES(${empresa},${id},2,'Comentario informativo a cero dólares',0,0);`)
  const revision = sql(`SELECT revision FROM presupuestos WHERE id=${id}`)
  return { id, lineaId, ruta: `presupuestos/${id}/facturacion`, captura: { clave: randomUUID(), revision, modo: 'pendiente',
    fechaEmision: hoy, horaEmision: '10:11:12', condicionOperacion: 1, vencimiento: null,
    descargos: [{ lineaId, ingresoLineaId: origenId, cantidad: String(cantidad) }] },
  fiscal: { codigoGeneracion: randomUUID().toUpperCase(), numeroControl: `DTE-${tipo}-M001P001-${String(num).padStart(15, '0')}`,
    selloRecibido: 'SINTETICO' + num } }
}

const unidadFiscalLegada = sql(`SELECT p.unidad_codigo,
  string_agg(l.unidad_codigo, ',' ORDER BY d.total_letras),
  string_agg(coalesce(d.json_original,v.contenido_pendiente)->>'evidencia', ',' ORDER BY d.total_letras),
  count(*) FILTER (WHERE d.estado='PendienteFiscal' AND d.json_original IS NULL),
  count(*) FILTER (WHERE d.hash_sha256=repeat('a',64))
  FROM ventas_presupuesto v JOIN documentos d ON d.id=v.documento_id
  JOIN presupuesto_lineas l ON l.presupuesto_id=v.presupuesto_id
  JOIN productos p ON p.id=l.producto_id WHERE p.codigo='UNIDAD-FISCAL-LEGADA' GROUP BY p.unidad_codigo`)
assert.equal(unidadFiscalLegada, '1|1,1|emitido,pendiente|1|1')
const legacy = expect(await api(`productos/${producto}`), 200)
assert.equal(legacy.unidadCodigo, '59')
assert.equal(legacy.unidadEditable, false)
assert.equal(sql("SELECT unidad_codigo IS NULL AND unidad_bloqueada FROM productos WHERE codigo='UNIDAD-CONFLICTO'"), 't')
assert.equal(sql("SELECT string_agg(unidad,',' ORDER BY unidad) FROM lineas_ingreso_inventario WHERE lote LIKE 'CONFLICTO-%'"), '1,59')
assert(!expect(await api('productos/unidades'), 200).some(u => u.codigo === '100'))
const ficha = (codigo, unidadCodigo) => ({ codigo, nombre: 'Producto de prueba', tipoItemCodigo: '1', tipoControlInventario: 'LOTE', unidadCodigo })
expect(await api('productos', 'POST', ficha('INVALIDO', '100')), 400)
const nuevo = expect(await api('productos', 'POST', ficha('FIJAR-BORRADOR', '1')), 201)
assert.equal(nuevo.unidadEditable, true)
assert.equal(expect(await api('productos', 'POST', ficha('FIJAR-BORRADOR', '59'), 'compras-b'), 201).unidadEditable, true)
expect(await api(`productos/${nuevo.id}`, 'GET', undefined, 'compras-b'), 404)
const clienteId = Number(sql(`SELECT id FROM clientes WHERE empresa_id=${empresa}`))
const capturaBorrador = productoId => ({ claveCreacion: randomUUID(), tipo: '01', clienteId, validoHasta: hoy,
  comentarios: [], lineas: [{ productoId, cantidad: '1', precioUnitario: '10', comentario: '' }] })
const rutaBorrador = `presupuestos/${expect(await api('presupuestos', 'POST', capturaBorrador(nuevo.id)), 201).id}`
const estructura = expect(await api(rutaBorrador), 200)
assert.equal(estructura.lineas[0].unidadCodigo, '1')
expect(await api(rutaBorrador, 'PUT', { ...capturaBorrador(producto),
  claveCreacion: estructura.claveCreacion, revision: estructura.revision }), 200)
assert.equal(sql(`SELECT count(*) FROM presupuesto_lineas WHERE producto_id=${nuevo.id}`), '0')
assert.equal(expect(await api(`productos/${nuevo.id}`, 'PUT', ficha('FIJAR-BORRADOR', '59')), 409).codigo, 'UNIDAD_PRODUCTO_FIJA')
assert.throws(() => sql(`UPDATE productos SET unidad_codigo='59', unidad_bloqueada=false WHERE id=${nuevo.id}`),
  /producto ya se usó/)
const carrera = expect(await api('productos', 'POST', ficha('CARRERA-UNIDAD', '1')), 201)
const [editar, usar] = await Promise.all([
  api(`productos/${carrera.id}`, 'PUT', ficha('CARRERA-UNIDAD', '59')),
  api('presupuestos', 'POST', capturaBorrador(carrera.id)),
])
const enCarrera = expect(await api(`presupuestos/${expect(usar, 201).id}`), 200).lineas[0]
assert.equal(enCarrera.unidadCodigo, editar.status === 200 ? '59' : '1')
assert([200,409].includes(editar.status))
assert.equal(expect(await api(`productos/${carrera.id}`), 200).unidadEditable, false)
console.log('API/BD: catálogo, legado 59 y discrepancia, aislamiento, borrador retirado y carrera.')
const a = presupuesto('01', 1)
const rutaIndice = 'presupuestos/facturacion'
const indice = async (query = '') => expect(await api(rutaIndice + query), 200)
expect(await api(rutaIndice, 'GET', undefined, 'compras-revisor'), 403)
expect(await api(rutaIndice + '?tipo=05'), 400)
assert.equal(expect(await api(rutaIndice, 'GET', undefined, 'compras-b'), 200).total, 0)
const bloqueadas = await indice()
assert.equal(bloqueadas.total, 1, 'El presupuesto sin existencias elegibles se muestra')
assert.equal(bloqueadas.items[0].puedeFacturar, false)
assert.match(bloqueadas.items[0].motivo, /^Falta 1 unidad de /)

expect(await api(a.ruta, 'GET', undefined, 'compras-b'), 404)
expect(await api(a.ruta, 'GET', undefined, 'compras-revisor'), 403)
assert.equal(expect(await api(a.ruta), 200).lineas[0].origenes.length, 0)
expect(await api(a.ruta, 'POST', a.captura), 409)
assert.equal(sql(`SELECT count(*) FROM ventas_presupuesto WHERE empresa_id=${empresa}`), '0')
sql(`UPDATE lineas_ingreso_inventario SET caducidad='${hoy}'::date+20 WHERE id=${origen}`)
assert.equal(expect(await api(a.ruta), 200).lineas[0].origenes[0].disponible, '6')
const porReferencia = await indice(`?buscar=P-${a.id}&tipo=01`)
assert.equal(porReferencia.total, 1)
assert.equal(porReferencia.items[0].id, a.id)
assert.equal(porReferencia.items[0].total, '11.30')
assert.equal(porReferencia.items[0].puedeFacturar, true)
assert.equal(porReferencia.items[0].motivo, null)
assert.equal((await indice('?tipo=03')).total, 0)

const respuestas = await Promise.all([api(a.ruta, 'POST', a.captura), api(a.ruta, 'POST', a.captura)])
assert.deepEqual(respuestas.map(x => x.status).sort(), [200, 201], JSON.stringify(respuestas))
const venta = respuestas[0].data
assert.deepEqual(respuestas[1].data, venta)
assert.equal(venta.estadoFiscal, 'pendiente')
assert.equal((await indice()).total, 0, 'Venta pendiente fuera del índice')
const documento = `dte/${venta.documentoId}`
assert.equal(expect(await api(documento), 200).estado, 'PendienteFiscal')
const rutaDespacho = resultado => 'inventario/despachos/' + sql(`SELECT id FROM ventas_presupuesto WHERE documento_id=${resultado.documentoId}`)
const despachoPendiente = expect(await api(rutaDespacho(venta)), 200)
assert.equal(despachoPendiente.estadoFiscal, 'pendiente')
assert.equal(despachoPendiente.puedeDespachar, false)
expect(await api(rutaDespacho(venta), 'POST', { clave: randomUUID(), revision: 0,
  lineas: [{ descargoId: despachoPendiente.lineas[0].origenes[0].descargoId, cantidad: '1' }] }), 409)
expect(await api(documento + '/json'), 409)
expect(await api(documento + '/json', 'GET', undefined, 'compras-b'), 404)
assert.equal(expect(await api('dte?soloVentas=true&estadoCobro=PENDIENTE'), 200).items[0].saldoPendiente, 11.3)
assert.equal(sql('SELECT count(*) FROM descargos_venta'), '1')
const cierre = { clave: randomUUID(), revisionFiscal: 0, datosFiscales: a.fiscal }
expect(await api(documento + '/datos-fiscales', 'PUT', cierre, 'compras-b'), 404)
const completada = expect(await api(documento + '/datos-fiscales', 'PUT', cierre), 200)
assert.equal(completada.documentoId, venta.documentoId)
assert.deepEqual(expect(await api(documento + '/datos-fiscales', 'PUT', cierre), 200), completada)
const f = expect(await api(documento + '/json'), 200)
assert.equal(f.identificacion.version, 2)
assert.equal(f.cuerpoDocumento.length, 1)
assert.match(f.resumen.observaciones, /Comentario informativo/)
assert.equal(f.selloRecibido, undefined)
assert.equal(expect(await api(documento), 200).selloRecibido, a.fiscal.selloRecibido)
assert.equal(sql('SELECT count(*) FROM descargos_venta'), '1')
expect(await api('dte', 'POST', { documento: f, condicionPago: 'CONTADO' }), 409)
const b = presupuesto('03', 2)
const ccf = expect(await api(b.ruta, 'POST', { ...b.captura, modo: 'completo', datosFiscales: b.fiscal }), 201)
const c = expect(await api(`dte/${ccf.documentoId}/json`), 200)
const alterado = structuredClone(c)
alterado.identificacion.codigoGeneracion = randomUUID().toUpperCase()
expect(await api('dte', 'POST', { documento: alterado, condicionPago: 'CONTADO' }), 409)
assert.equal(c.identificacion.version, 4)
assert.equal(c.resumen.tributos[0].valor, 1.3)
assert.equal(sql(`SELECT count(*) FROM ventas_presupuesto WHERE empresa_id=${empresa}`), '2')
assert.equal(sql('SELECT count(*) FROM descargos_venta'), '2')
assert.equal(sql('SELECT count(*) FROM cobros_documentos'), '0')
const kardex = expect(await api(`inventario/kardex?productoId=${producto}`), 200)
assert.equal(kardex.movimientos.filter(x => x.tipoMovimiento === 'descargo_venta').length, 2)
assert.equal(Number(kardex.saldoCierre), 4)
console.log('API: Factura pendiente y completada, CCF completo, aislamiento, lote vencido, reintentos, CxC y Kardex.')

const serialProducto = Number(sql(`INSERT INTO productos (empresa_id,nombre,tipo_item_codigo,codigo,tipo_control_inventario,unidad_codigo)
  VALUES (${empresa},'Pieza con serie de prueba','1','PRUEBA-SERIE','SERIE','59') RETURNING id`))
const serialOrigen = Number(sql(`INSERT INTO lineas_ingreso_inventario
  (empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,unidad,serie)
  SELECT empresa_id,ingreso_id,${serialProducto},bodega_id,estante_id,'SERIE',1,0.00000001,'59','000007'
  FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
const candidatas = [5, 6].map(n => presupuesto('01', n, serialProducto, serialOrigen))
for (const candidata of candidatas) {
  const fuentes = expect(await api(candidata.ruta), 200).lineas[0].origenes
  assert.equal(fuentes[0].serie, '000007')
}
const resultados = await Promise.all(candidatas.map(x => api(x.ruta, 'POST', x.captura)))
assert.deepEqual(resultados.map(r => r.status).sort(), [201, 409], JSON.stringify(resultados))
const serieKardex = expect(await api(`inventario/kardex?productoId=${serialProducto}`), 200).movimientos
assert.equal(serieKardex.filter(x => x.tipoMovimiento === 'descargo_venta').length, 1)
assert.equal(serieKardex.find(x => x.tipoMovimiento === 'descargo_venta').serie, '000007')
assert.equal(Number(serieKardex.find(x => x.tipoMovimiento === 'descargo_venta').costoUnitario), 0.00000001)
console.log('API: dos ventas simultáneas por la misma serie guardan un solo descargo y conservan su costo exacto.')


const bajoPedido = presupuesto('03', 7, producto, origen, 2)
const formaPagoId = Number(sql(`INSERT INTO formas_pago(codigo,nombre,activo,created_at,updated_at)
  VALUES ('01','Efectivo',true,now(),now()) ON CONFLICT(codigo) DO UPDATE SET activo=true RETURNING id`))
sql(`INSERT INTO presupuesto_eventos(empresa_id,presupuesto_id,clave,accion,actor_id,fecha)
  VALUES (${empresa},${bajoPedido.id},gen_random_uuid(),'aprobar','compras-revisor',now())`)
const prefijo = `presupuestos/${bajoPedido.id}`
expect(await api(prefijo + '/anticipo', 'POST', {
  clave: randomUUID(), fechaPago: hoy, importe: '2.00', formaPagoId, referencia: 'ANT-FACTURAR',
}), 201)
const compraId = Number(sql(`INSERT INTO compras(empresa_id,proveedor_id,origen,tipo,numero_control,fecha_emision,
  moneda,total,confirmado_por,confirmado_en_utc,receptor_confirmado_expresamente)
  SELECT empresa_id,id,'manual','01','PEDIDO-ERP06','${hoy}','USD',9,'compras-a',now(),false
    FROM proveedores WHERE nit='00000079999999' RETURNING id`))
const compraLineaId = Number(sql(`INSERT INTO compra_lineas(compra_id,numero,descripcion,cantidad,unidad,importe,destino)
  VALUES(${compraId},1,'Pieza de prueba',2,'59',9,'inventario') RETURNING id`))
sql(`INSERT INTO cuentas_por_pagar(empresa_id,compra_id,estado,revision) VALUES(${empresa},${compraId},'pago_por_comprobar',0)`)
const adquisicion = expect(await api(prefijo + '/adquisicion'), 200)
const asignacion = expect(await api(prefijo + '/adquisicion/vinculos', 'POST', {
  clave: randomUUID(), revisionPresupuesto: adquisicion.revisionPresupuesto, revisionAnticipo: adquisicion.revisionAnticipo,
  revisionCompra: 0, presupuestoLineaId: bajoPedido.lineaId, compraLineaId, cantidad: '1', unidadVerificada: '59',
}), 200)
expect(await api(bajoPedido.ruta, 'POST', bajoPedido.captura), 409)
const sinRecepcion = (await indice(`?buscar=P-${bajoPedido.id}`)).items[0]
assert.equal(sinRecepcion.puedeFacturar, false)
assert.match(sinRecepcion.motivo, /^Faltan existencias de .* asignadas a este presupuesto\. Revisa la recepción\.$/)

const estanteId = Number(sql("SELECT id FROM estantes WHERE codigo='HIST-E'"))
const fechaFutura = sql(`SELECT '${hoy}'::date + 30`)
const ingresoBajoPedido = {
  clave: randomUUID(), compraId, fechaRecepcion: hoy, lineas: [{
    productoId: producto, estanteId, control: 'LOTE', cantidad: '2', costoUnitario: '8.12345678', lote: 'PEDIDO-ERP06',
    caducidad: fechaFutura, compraLineaId, unidad: '59',
    distribucion: [{ asignacionId: asignacion.asignacionId, cantidad: '1' }, { asignacionId: null, cantidad: '1' }],
  }],
}
expect(await api('inventario/ingresos', 'POST', { ...ingresoBajoPedido,
  lineas: ingresoBajoPedido.lineas.map(l => ({ ...l, unidad: '1' })) }), 400)
expect(await api('inventario/ingresos', 'POST', { ...ingresoBajoPedido,
  lineas: ingresoBajoPedido.lineas.map(({ unidad, ...linea }) => linea) }), 201)
const recibido = Number(sql("SELECT id FROM lineas_ingreso_inventario WHERE lote='PEDIDO-ERP06'"))
const opciones = expect(await api(bajoPedido.ruta), 200).lineas[0]
assert.equal(opciones.cantidadBajoPedido, '1')
assert.equal(opciones.origenes.find(x => x.ingresoLineaId === origen).disponibleBajoPedido, '0')
const recibidoAtribuido = opciones.origenes.find(x => x.ingresoLineaId === recibido)
assert.equal(recibidoAtribuido.disponibleBajoPedido, '1')
assert.equal(recibidoAtribuido.disponible, '2')
assert.equal((await indice(`?buscar=P-${bajoPedido.id}`)).items[0].puedeFacturar, true)
expect(await api(bajoPedido.ruta, 'POST', bajoPedido.captura), 409)
const revisarBajoPedidoFacturado = async () => {
  assert.equal(expect(await api(prefijo + '/adquisicion'), 200).puedeVincular, false)
  const anticipo = expect(await api(prefijo + '/anticipo'), 200)
  assert.equal(anticipo.anticipo.importe, '2.00')
  assert.equal(anticipo.puedeEditar, false)
  assert.equal(anticipo.compraBajoPedidoHabilitada, false)
  assert.equal(sql(`SELECT revision FROM cuentas_por_pagar WHERE compra_id=${compraId}`), '0')
  assert.equal(sql('SELECT count(*) FROM cobros_documentos'), '0')
}
if (process.env.CXP_PRUEBAS_NAVEGADOR !== '1') {
  const seleccion = bajoPedido.captura.descargos[0]
  const vinculada = expect(await api(bajoPedido.ruta, 'POST', {
    ...bajoPedido.captura, descargos: [{ ...seleccion, cantidad: '1' }, { ...seleccion, ingresoLineaId: recibido, cantidad: '1' }],
  }), 201)
  assert.equal(vinculada.estadoFiscal, 'pendiente')
  await revisarBajoPedidoFacturado()
  console.log('API: bajo pedido exige recepción atribuida y conserva historial de anticipo, CxP y abonos.')
} else {
  const carpeta = 'node_modules/.cache/evidencia-erp-06-01'
  mkdirSync(carpeta, { recursive: true })
  const sinStock = presupuesto('01', 24, producto, origen, 999)
  const casos = [
    { ancho: 1440, ...presupuesto('01', 3) },
    { ancho: 390, ...bajoPedido },
  ]
  await conEdgeComprasLocal(base, token('compras-a'), async (browser, inicio) => {
    for (const { ancho, id, fiscal, ruta } of casos) {
      const page = await browser.newPage({ viewport: { width: ancho, height: 900 }, serviceWorkers: 'block' })
      page.setDefaultTimeout(12000)
      await page.route('**/*', route => new URL(route.request().url()).origin === inicio ? route.continue() : route.abort())
      await page.goto(inicio)
      const menu = () => page.getByRole('navigation', { name: 'Módulos del menú principal' })
      await menu().getByRole('button', { name: 'Abrir Inventario', exact: true }).click()
      await page.getByRole('navigation', { name: 'Accesos de Bodega' })
        .getByRole('button', { name: /^(Abrir )?Productos$/ }).click()
      await page.getByRole('button', { name: 'Crear producto' }).click()
      const alta = page.getByRole('dialog', { name: 'Nuevo producto' })
      await alta.getByLabel(/^Código del producto/).fill(`UI-UNIDAD-${ancho}`)
      await alta.getByLabel(/^Nombre/).fill('Producto con unidad de prueba')
      await alta.getByRole('combobox', { name: 'Unidad de medida', exact: true }).click()
      await alta.getByPlaceholder(/Buscar unidad de medida/).fill('metro')
      await page.getByRole('option', { name: '(1) Metro', exact: true }).click()
      await alta.locator('button[id$="clasificacion"]').click()
      await page.getByRole('option', { name: /^\(1\)/ }).click()
      await alta.getByRole('button', { name: 'Guardar producto' }).click()
      await page.getByText('Producto guardado.', { exact: true }).waitFor()
      assert.equal(expect(await api(`productos?buscar=UI-UNIDAD-${ancho}`), 200)[0].unidadCodigo, '1')
      await page.goto(inicio)
      await menu().getByRole('button', { name: /^(Abrir )?Facturación$/ }).click()
      const buscar = page.getByRole('searchbox', { name: 'Buscar presupuesto' })
      const registro = numero => page.getByRole(ancho >= 768 ? 'table' : 'list', { name: 'Presupuestos para facturar' })
        .getByRole(ancho >= 768 ? 'row' : 'listitem').filter({ hasText: new RegExp('P-' + numero + '\\b') })
      await buscar.fill(`P-${sinStock.id}`)
      await registro(sinStock.id).getByText(/^Faltan .* unidades de HISTORICO\.$/).waitFor()
      assert.equal(await registro(sinStock.id).getByRole('button', { name: /^Facturar P-/ }).isDisabled(), true)
      assert.equal(await page.getByRole('dialog', { name: 'Generar documento' }).count(), 0)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await page.screenshot({ path: carpeta + `/facturacion-pendiente-${ancho}.png` })
      if (ancho === 390) {
        const cantidadOriginal = sql(`SELECT cantidad FROM lineas_ingreso_inventario WHERE id=${origen}`)
        try {
          sql(`UPDATE lineas_ingreso_inventario SET cantidad=cantidad+999 WHERE id=${origen}`)
          await page.getByRole('button', { name: 'Actualizar', exact: true }).click()
          await registro(sinStock.id).getByText('Listo para facturar', { exact: true }).waitFor()
          assert.equal(await registro(sinStock.id).getByRole('button', { name: `Facturar P-${sinStock.id}`, exact: true }).isEnabled(), true)
          await page.screenshot({ path: carpeta + '/facturacion-disponible-390.png' })
        } finally {
          sql(`UPDATE lineas_ingreso_inventario SET cantidad=${cantidadOriginal} WHERE id=${origen}`)
        }
        await buscar.fill(`P-${id}`)
        await registro(id).getByRole('button', { name: `Facturar P-${id}`, exact: true }).click()
      } else {
        await page.goto(inicio)
        await menu().getByRole('button', { name: /^(Abrir )?Ventas$/ }).click()
        await page.getByRole('navigation', { name: 'Accesos de Ventas' })
          .getByRole('button', { name: /^(Abrir )?Presupuestos$/ }).click()
        const lista = page.getByRole(ancho >= 768 ? 'table' : 'list', { name: 'Presupuestos' })
        await lista.getByRole(ancho >= 768 ? 'row' : 'listitem').filter({ hasText: new RegExp('P-' + id + '\\b') })
          .getByRole('button').first().click()
        await page.getByRole('button', { name: 'Generar documento' }).click()
      }
      const modal = page.getByRole('dialog', { name: 'Generar documento' })
      assert.equal(await modal.getByRole('combobox', { name: /Unidad de medida/ }).count(), 0)
      await modal.getByText('Unidad: (59) Unidad', { exact: true }).waitFor()
      await modal.getByRole('button', { name: 'Sugerir existencias PEPS' }).click()
      if (id === bajoPedido.id) {
        const lineaId = bajoPedido.lineaId
        await modal.getByText(/Bajo pedido: 1/).waitFor()
        assert.equal(await modal.locator(`#factura-origen-${lineaId}-${origen}`).inputValue(), '1')
        assert.equal(await modal.locator(`#factura-origen-${lineaId}-${recibido}`).inputValue(), '1')
      }
      await modal.getByRole('button', { name: 'Revisar venta' }).click()
      await modal.getByRole('heading', { name: 'Revisa la venta' }).waitFor()
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await page.screenshot({ path: carpeta + '/revision-' + ancho + '.png' })
      await modal.getByRole('button', { name: 'Confirmar venta' }).click()
      await page.getByText('Venta registrada. Los datos fiscales están pendientes.', { exact: true }).waitFor()
      assert.equal((await indice(`?buscar=P-${id}`)).total, 0)
      if (ancho === 390) await page.getByText('No encontramos presupuestos para facturar.', { exact: true }).waitFor()
      const ventaReal = expect(await api(ruta), 200).venta
      await page.goto(inicio)
      await menu().getByRole('button', { name: /^DTE registrados$/ }).first().click()
      await page.getByRole('button', { name: `Ver detalle de Venta ${ventaReal.documentoId}`, exact: true }).click()
      await page.getByText('Datos fiscales pendientes. Completa los datos para descargar o imprimir el DTE.').waitFor()
      assert.equal(await page.getByRole('button', { name: 'Imprimir', exact: true }).count(), 0)
      await page.screenshot({ path: carpeta + '/pendiente-' + ancho + '.png' })
      await page.getByRole('button', { name: 'Completar datos fiscales' }).click()
      const datos = page.getByRole('dialog', { name: 'Ingresar datos fiscales' })
      await datos.getByLabel('Código de generación').fill(fiscal.codigoGeneracion)
      await datos.getByLabel('Número de control').fill(fiscal.numeroControl)
      await datos.getByLabel('Sello de recepción').fill(fiscal.selloRecibido)
      await datos.getByRole('button', { name: 'Guardar datos fiscales' }).click()
      await page.getByText('Datos fiscales registrados.', { exact: true }).waitFor()
      await page.getByRole('button', { name: `Ver detalle de ${fiscal.numeroControl}`, exact: true }).click()
      await page.getByRole('button', { name: 'Ver representación' }).click()
      await page.getByRole('button', { name: 'Imprimir', exact: true }).waitFor()
      const descargado = page.waitForEvent('download')
      await page.getByRole('button', { name: 'Descargar PDF estándar', exact: true }).click()
      const archivo = carpeta + '/dte-' + ancho + '.pdf'
      await (await descargado).saveAs(archivo)
      assert.equal(readFileSync(archivo).subarray(0, 5).toString(), '%PDF-')
      await page.screenshot({ path: carpeta + '/fiscal-' + ancho + '.png' })
      await page.goto(inicio)
      await menu().getByRole('button', { name: 'Abrir Inventario', exact: true }).click()
      await page.getByRole('navigation', { name: 'Accesos de Bodega' })
        .getByRole('button', { name: /^(Abrir )?Kardex$/ }).click()
      await page.locator('#kardex-producto').click()
      await page.getByRole('option', { name: /^HISTORICO/ }).click()
      await page.getByRole('button', { name: 'Consultar Kardex' }).click()
      await page.getByText('Salida por venta', { exact: true }).filter({ visible: true }).first().waitFor()
      await page.screenshot({ path: carpeta + '/kardex-' + ancho + '.png' })
      await page.close()
      console.log(`Edge ${ancho}px: venta por ${ancho === 390 ? 'Facturación' : 'Presupuestos'}, cartera, PDF y Kardex.`)
    }
  }, 'node_modules/.cache/facturacion-real-dist')
  assert.equal(sql('SELECT count(*) FROM descargos_venta'), '6')
  await revisarBajoPedidoFacturado()
}


sql(`INSERT INTO "CAT011"(codigo,nombre,created_at,updated_at) VALUES ('2','Servicio',now(),now()) ON CONFLICT DO NOTHING`)
const servicio = expect(await api('productos', 'POST', {
  ...ficha('SERVICIO-METRO', '1'), nombre: 'Servicio por metro', tipoItemCodigo: '2', tipoControlInventario: 'SERVICIO',
}), 201)
const servicioBorrador = expect(await api('presupuestos', 'POST', capturaBorrador(servicio.id)), 201)
sql(`UPDATE presupuestos SET estado='aprobado' WHERE id=${servicioBorrador.id}`)
const servicioRuta = `presupuestos/${servicioBorrador.id}/facturacion`
const candidatoServicio = expect(await api(servicioRuta), 200)
assert.equal(candidatoServicio.lineas[0].unidadCodigo, '1')
assert.equal(candidatoServicio.lineas[0].requiereDescargo, false)
const descargosAntes = sql('SELECT count(*) FROM descargos_venta')
const cServicio = { ...a.captura, clave: randomUUID(), revision: candidatoServicio.revision, modo: 'completo',
  descargos: [], datosFiscales: { ...a.fiscal, codigoGeneracion: randomUUID().toUpperCase(),
    numeroControl: 'DTE-01-M001P001-000000000000008', selloRecibido: 'SERVICIO8' } }
const guardadoServicio = expect(await api(servicioRuta, 'POST', cServicio), 201)
assert.equal(expect(await api(`dte/${guardadoServicio.documentoId}/json`), 200).cuerpoDocumento[0].uniMedida, 1)
assert.equal(sql('SELECT count(*) FROM descargos_venta'), descargosAntes)
console.log('API: servicio con código distinto de 59 llega al DTE sin movimiento de existencias.')

const estadosIndice = [presupuesto('01', 18), presupuesto('01', 19), presupuesto('01', 20), presupuesto('01', 21)]
sql(`UPDATE presupuestos SET estado='borrador' WHERE id=${estadosIndice[0].id};
UPDATE presupuestos SET valido_hasta='${hoy}'::date-1 WHERE id=${estadosIndice[1].id};
UPDATE presupuestos SET estado='rechazado' WHERE id=${estadosIndice[2].id};
UPDATE presupuestos SET cliente_id=(SELECT cliente_id FROM presupuestos WHERE id=${a.id}),
  grupo_version=(SELECT grupo_version FROM presupuestos WHERE id=${a.id}), numero_version=2 WHERE id=${estadosIndice[3].id}`)
for (const x of [estadosIndice[0], estadosIndice[2], estadosIndice[3], a])
  assert.equal((await indice(`?buscar=P-${x.id}`)).total, 0)
const vencido = (await indice(`?buscar=P-${estadosIndice[1].id}`)).items[0]
assert.equal(vencido.puedeFacturar, false)
assert.equal(vencido.motivo, 'El presupuesto venció. Revisa su vigencia.')
expect(await api(estadosIndice[1].ruta, 'POST', estadosIndice[1].captura), 409)
const buscables = Array.from({ length: 12 }, (_, i) => presupuesto('01', 30 + i))
sql(`UPDATE presupuestos SET nombre_cliente_revisado='Cliente de prueba índice'
WHERE id IN (${buscables.map(p => p.id).join(',')})`)
const filtro = '?buscar=cliente%20de%20prueba%20%C3%ADndice&tamano=10&tipo=01'
const pagina1 = await indice(filtro)
const pagina2 = await indice(filtro + '&pagina=2')
assert.equal(pagina1.total, 12)
assert.equal(pagina1.items.length, 10)
assert.equal(pagina2.items.length, 2)
assert.equal(new Set([...pagina1.items, ...pagina2.items].map(x => x.id)).size, 12)
assert.deepEqual((await indice(filtro + '&pagina=99')).items, pagina2.items)
console.log('API: índice con filtro antes de paginar, permisos, lote vencido, compra sin recibir y venta ya registrada.')

// ERP-06-03: escritura de entrega sin un segundo descargo.
const despachos = 'inventario/despachos'
const origenEntrega = Number(sql(`INSERT INTO lineas_ingreso_inventario
  (empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,unidad,lote,caducidad)
  SELECT empresa_id,ingreso_id,producto_id,bodega_id,estante_id,'LOTE',16,0.12345678,'59','DESPACHO-06-03','${hoy}'::date+15
  FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
const crearVentaEntrega = async num => {
  const p = presupuesto('01', num, producto, origenEntrega, 5)
  const v = expect(await api(p.ruta, 'POST', { ...p.captura, modo: 'completo', datosFiscales: p.fiscal }), 201)
  return { p, v, ruta: rutaDespacho(v) }
}
const entrega = await crearVentaEntrega(61)
const estadoEntrega = () => api(entrega.ruta).then(r => expect(r, 200))
const inicial = await estadoEntrega()
assert.equal(inicial.lineas.length, 1, 'Comentario excluido')
assert.equal(inicial.lineas[0].pendiente, '5')
assert.equal(inicial.estadoEntrega, 'pendiente')
const descargoId = inicial.lineas[0].origenes[0].descargoId
const capturaEntrega = (revision, cantidad) => ({ clave: randomUUID(), revision, lineas: [{ descargoId, cantidad }] })
expect(await api(entrega.ruta, 'GET', undefined, 'compras-b'), 404)
expect(await api(entrega.ruta, 'POST', capturaEntrega(0, '2'), 'compras-b'), 404)
assert.equal(expect(await api(despachos + `?buscar=P-${entrega.p.id}`, 'GET', undefined, 'compras-b'), 200).total, 0)
sql(`INSERT INTO "AspNetUsers" (id,email,email_confirmed,phone_number_confirmed,two_factor_enabled,lockout_enabled,access_failed_count,administracion_empresas_innovasal)
VALUES ('despacho-admin','admin@example.test',true,false,false,false,0,true),
       ('despacho-legado','legado@example.test',true,false,false,false,0,null)`)
for (const cuenta of ['compras-revisor', 'despacho-admin', 'despacho-legado']) {
  expect(await api(despachos, 'GET', undefined, cuenta), 403)
  expect(await api(entrega.ruta, 'POST', capturaEntrega(0, '2'), cuenta), 403)
}
const urlsSinCambios = ['inventario/existencias?productoId=' + producto, 'inventario/kardex?productoId=' + producto,
  `dte/${entrega.v.documentoId}/json`, 'dte?soloVentas=true']
const leerSinCambios = () => Promise.all(urlsSinCambios.map(async x => expect(await api(x), 200)))
const antesDes = await leerSinCambios()
const incompleta = capturaEntrega(0, '2')
incompleta.lineas.push({ descargoId: descargoId + 100000000, cantidad: '1' })
expect(await api(entrega.ruta, 'POST', incompleta), 400)
expect(await api(entrega.ruta, 'POST', capturaEntrega(0, '2.00001')), 400)
assert.equal((await estadoEntrega()).revision, 0)
sql(`UPDATE lineas_ingreso_inventario SET caducidad='${hoy}'::date-1 WHERE id=${origenEntrega}`)
assert.equal((await estadoEntrega()).puedeDespachar, false)
expect(await api(entrega.ruta, 'POST', capturaEntrega(0, '2')), 409)
sql(`UPDATE lineas_ingreso_inventario SET caducidad='${hoy}'::date+15 WHERE id=${origenEntrega}`)
const primero = capturaEntrega(0, '2')
const carreraEntrega = await Promise.all([api(entrega.ruta, 'POST', primero), api(entrega.ruta, 'POST', capturaEntrega(0, '2'))])
assert.deepEqual(carreraEntrega.map(r => r.status).sort(), [201, 409], JSON.stringify(carreraEntrega))
const ganador = carreraEntrega[0].status === 201 ? primero : null
if (ganador) {
  assert.equal(expect(await api(entrega.ruta, 'POST', ganador), 200).despachoId, carreraEntrega[0].data.despachoId)
  expect(await api(entrega.ruta, 'POST', { ...ganador, lineas: [{ descargoId, cantidad: '3' }] }), 409)
}
assert.equal((await estadoEntrega()).lineas[0].pendiente, '3')
expect(await api(entrega.ruta, 'POST', capturaEntrega(1, '4')), 409)
const resto = capturaEntrega(1, '3')
const doble = await Promise.all([api(entrega.ruta, 'POST', resto), api(entrega.ruta, 'POST', resto)])
assert.deepEqual(doble.map(r => r.status).sort(), [200, 201], JSON.stringify(doble))
assert.equal(doble[0].data.despachoId, doble[1].data.despachoId)
const finalEntrega = await estadoEntrega()
assert.equal(finalEntrega.lineas[0].pendiente, '0')
assert.equal(finalEntrega.estadoEntrega, 'completo')
assert.equal(finalEntrega.historial.length, 2)
assert.deepEqual(await leerSinCambios(), antesDes)
assert.equal(expect(await api(despachos + `?buscar=P-${entrega.p.id}&estado=completo&pagina=99&tamano=10`), 200).items[0].ventaId, inicial.ventaId)
assert.equal(expect(await api(despachos + `?buscar=P-${entrega.p.id}&estado=pendiente`), 200).total, 0)
expect(await api(rutaDespacho(guardadoServicio)), 404)
const serieVenta = resultados.find(x => x.status === 201).data
const seriePres = candidatas[resultados.findIndex(x => x.status === 201)]
expect(await api(`dte/${serieVenta.documentoId}/datos-fiscales`, 'PUT',
  { clave: randomUUID(), revisionFiscal: 0, datosFiscales: seriePres.fiscal }), 200)
const serieRuta = rutaDespacho(serieVenta)
const serieDetalle = expect(await api(serieRuta), 200)
const serial = { descargoId: serieDetalle.lineas[0].origenes[0].descargoId, cantidad: '1' }
assert.equal(serieDetalle.lineas[0].origenes[0].serie, '000007')
expect(await api(serieRuta, 'POST', { clave: randomUUID(), revision: 0, lineas: [{ ...serial, cantidad: '0.5' }] }), 400)
expect(await api(serieRuta, 'POST', { clave: randomUUID(), revision: 0, lineas: [serial] }), 201)
expect(await api(serieRuta, 'POST', { clave: randomUUID(), revision: 1, lineas: [serial] }), 409)
const anteriorRuta = rutaDespacho(venta)
sql(`UPDATE ventas_presupuesto SET seguimiento_despacho=false WHERE documento_id=${venta.documentoId}`)
const anteriorDetalle = expect(await api(anteriorRuta), 200)
assert.equal(anteriorDetalle.estadoEntrega, 'sin_verificar')
assert.equal(anteriorDetalle.lineas[0].pendiente, null)
assert.deepEqual(anteriorDetalle.historial, [])
expect(await api(anteriorRuta, 'POST', { clave: randomUUID(), revision: 0,
  lineas: [{ descargoId: anteriorDetalle.lineas[0].origenes[0].descargoId, cantidad: '1' }] }), 409)
console.log('API ERP-06-03: 5 → 3 → 0, fiscal, lote, serie, histórico, permisos, rollback y concurrencia. Existencias, Kardex, DTE y CxC intactos.')

if (process.env.DEVOLUCIONES_PRUEBA === '1') {
  const devoluciones = 'inventario/devoluciones'
  const retornoOrigen = Number(sql(`INSERT INTO lineas_ingreso_inventario
    (empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,unidad,lote,caducidad)
    SELECT empresa_id,ingreso_id,producto_id,bodega_id,estante_id,'LOTE',5,0.12345678,'59','RETORNO-TEST','${hoy}'::date+15
    FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
  const pedido = presupuesto('01', 81, producto, retornoOrigen, 5)
  pedido.fiscal.selloRecibido = 'S'.repeat(40)
  const factura = expect(await api(pedido.ruta, 'POST', { ...pedido.captura, modo: 'completo', datosFiscales: pedido.fiscal }), 201)
  const rutaEntrega = rutaDespacho(factura)
  let ficha = expect(await api(rutaEntrega), 200)
  const descargo = ficha.lineas[0].origenes[0].descargoId
  const r1 = expect(await api(rutaEntrega, 'POST', { clave: randomUUID(), revision: 0, lineas: [{ descargoId: descargo, cantidad:'2' }] }), 201)
  const r2 = expect(await api(rutaEntrega, 'POST', { clave: randomUUID(), revision: 1, lineas: [{ descargoId: descargo, cantidad:'3' }] }), 201)
  const ventaId = ficha.ventaId
  const ventaRet = () => api(`${devoluciones}/ventas/${ventaId}`).then(r => expect(r, 200))
  const financieroAntes = expect(await api(`dte/${factura.documentoId}/cobros/resumen`),200)
  const jsonAntes = expect(await api(`dte/${factura.documentoId}/json`),200)
  const asignacionesAntes = sql("SELECT md5(coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.id)::text,'')) FROM asignaciones_bajo_pedido a")
  ficha = await ventaRet()
  assert.equal(ficha.lineas.length, 2)
  const estanteId = ficha.estantes[0].id
  const capturar = (despachoId, cantidad, condicion, revision) => ({ clave: randomUUID(), ventaId, revision, propiedadAcreditada:true, tipoPropiedad:'propia',
    referenciaPropiedad:'Aceptación de devolución de cliente', lineas:[{ despachoId, descargoId:descargo, cantidad, condicion, estanteId, motivo:'Devolución de prueba' }] })
  const d1 = capturar(r1.despachoId,'2','apta',ficha.revision)
  expect(await api(devoluciones,'POST',{...d1,propiedadAcreditada:false}),400)
  expect(await api(devoluciones,'POST',{...d1,tipoPropiedad:'garantia'}),400)
  expect(await api(devoluciones,'POST',{...d1,tipoPropiedad:'custodia'}),400)
  const invalida = { ...d1, clave:randomUUID(), lineas:[...d1.lineas,{ ...d1.lineas[0], descargoId:descargo+999999 }] }
  expect(await api(devoluciones,'POST',invalida),400)
  assert.equal((await ventaRet()).lineas[0].devuelta,'0')
  const pruebaRepetida = await Promise.all([api(devoluciones,'POST',d1),api(devoluciones,'POST',d1)])
  assert.deepEqual(pruebaRepetida.map(x=>x.status).sort(),[200,201], JSON.stringify(pruebaRepetida))
  assert.equal(pruebaRepetida[0].data.id,pruebaRepetida[1].data.id)
  expect(await api(devoluciones,'POST',{...d1,clave:randomUUID()}),409)
  ficha = await ventaRet()
  assert.equal(ficha.lineas.length,1)
  assert.equal(ficha.lineas[0].disponible,'3')
  const d2 = capturar(r2.despachoId,'3','danada',ficha.revision)
  const bodegaId = Number(sql(`SELECT bodega_id FROM estantes WHERE id=${estanteId}`))
  const estanteDanado = Number(sql(`INSERT INTO estantes(bodega_id,codigo,nombre) VALUES(${bodegaId},'DEV-DAÑO','Disposición') RETURNING id`))
  d2.lineas[0].estanteId = estanteDanado
  expect(await api(devoluciones,'POST',capturar(r2.despachoId,'4','danada',ficha.revision)),409)
  const competidora = { ...d2, clave:randomUUID() }
  const carrera = await Promise.all([api(devoluciones,'POST',d2),api(devoluciones,'POST',competidora)])
  assert.deepEqual(carrera.map(x=>x.status).sort(),[201,409],JSON.stringify(carrera))
  assert.deepEqual(expect(await api(`dte/${factura.documentoId}/cobros/resumen`),200),financieroAntes)
  assert.deepEqual(expect(await api(`dte/${factura.documentoId}/json`),200),jsonAntes)
  assert.equal(sql("SELECT md5(coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.id)::text,'')) FROM asignaciones_bajo_pedido a"),asignacionesAntes)
  const guardadaApta = expect(await api(`${devoluciones}/${pruebaRepetida[0].data.id}`),200)
  const respaldoRuta = `${devoluciones}/${guardadaApta.id}/respaldo-fiscal`
  const esquemaRetorno = JSON.parse(readFileSync('Backend/TributoSV.Api/Proveedores/Esquemas/fe-eret-v1.json', 'utf8'))
  function ejemploEsquema(s) {
    if (Object.hasOwn(s, 'const')) return s.const
    if (s.enum) return s.enum[0]
    const tipo = Array.isArray(s.type) ? (s.type.includes('null') ? 'null' : s.type[0]) : s.type
    if (tipo === 'null') return null
    if (tipo === 'object') return Object.fromEntries((s.required ?? []).map(k => [k, ejemploEsquema(s.properties[k])]))
    if (tipo === 'array') return Array.from({ length: s.minItems ?? 1 }, () => ejemploEsquema(s.items))
    if (tipo === 'integer' || tipo === 'number') return Math.max(s.minimum ?? 0, (s.exclusiveMinimum ?? -1) + 1)
    if (tipo === 'boolean') return true
    return s.format === 'date' ? hoy : 'X'.repeat(Math.max(s.minLength ?? 0, 1))
  }
  const retornoFiscal = ejemploEsquema(esquemaRetorno)
  const original = JSON.parse(sql(`SELECT json_original::text FROM documentos WHERE id=${factura.documentoId}`))
  Object.assign(retornoFiscal.identificacion, { ambiente: original.identificacion.ambiente, codigoGeneracion: randomUUID().toUpperCase(),
    fecEmi: hoy, horEmi: '10:11:12' })
  retornoFiscal.documentoRelacionado = [{ tipoDocumento: '01', codigoGeneracion: original.identificacion.codigoGeneracion, fechaEmision: hoy }]
  Object.assign(retornoFiscal.cuerpoDocumento[0], { codigoGeneracion: original.identificacion.codigoGeneracion,
    codigo: original.cuerpoDocumento[0].codigo, descripcion: original.cuerpoDocumento[0].descripcion,
    uniMedida: original.cuerpoDocumento[0].uniMedida, cantidad: 2 })
  const fuenteSinEvidencia = { contenidoJson: JSON.stringify(retornoFiscal), documentoId: null, selloRecibido: null, verificacion: null }
  const borradorRespaldo = expect(await api(respaldoRuta + '/previsualizar', 'POST', fuenteSinEvidencia), 200)
  assert.equal(borradorRespaldo.estadoVerificacion, 'por_verificar')
  assert.equal(borradorRespaldo.puedeConfirmar, false)
  expect(await api(respaldoRuta + '/previsualizar', 'POST', fuenteSinEvidencia, 'compras-b'), 404)
  expect(await api(respaldoRuta + '/previsualizar', 'POST', fuenteSinEvidencia, 'compras-revisor'), 403)
  const evidenciaRespaldo = { ...fuenteSinEvidencia, selloRecibido: 'SELLO-RETORNO-SINTETICO',
    verificacion: { tipo: 'consulta_manual', referencia: 'Consulta sintética de evento', fecha: hoy, resultado: 'recibido' } }
  const revisionFiscal = expect(await api(respaldoRuta + '/previsualizar', 'POST', evidenciaRespaldo), 200)
  assert.equal(revisionFiscal.puedeConfirmar, true)
  const coberturaFiscal = [{ devolucionId: guardadaApta.id, lineaDevolucionId: guardadaApta.lineas[0].id,
    numeroItemFiscal: retornoFiscal.cuerpoDocumento[0].numItem, cantidad: '1' }]
  const confirmarFiscal = { ...evidenciaRespaldo, revision: revisionFiscal.revision, clave: randomUUID(), coberturas: coberturaFiscal }
  const kardexAntesFiscal = expect(await api(`inventario/kardex?productoId=${producto}`), 200)
  const confirmacionesFiscales = await Promise.all([api(respaldoRuta, 'POST', confirmarFiscal), api(respaldoRuta, 'POST', confirmarFiscal)])
  assert.deepEqual(confirmacionesFiscales.map(x => x.status), [200, 200], JSON.stringify(confirmacionesFiscales))
  assert.equal(confirmacionesFiscales[0].data.id, confirmacionesFiscales[1].data.id)
  assert.deepEqual(expect(await api(`inventario/kardex?productoId=${producto}`), 200), kardexAntesFiscal)
  assert.deepEqual(expect(await api(`dte/${factura.documentoId}/cobros/resumen`), 200), financieroAntes)
  const resumenFiscal = expect(await api(`${devoluciones}/${guardadaApta.id}`), 200)
  assert.equal(resumenFiscal.respaldos.length, 1)
  assert.equal(resumenFiscal.respaldos[0].coberturas[0].cantidad, '1')
  const consultarFiscal = expect(await api(`dte/${factura.documentoId}/respaldos-devolucion`), 200)
  assert.equal(consultarFiscal.respaldos[0].id, confirmacionesFiscales[0].data.id)
  const corregirRevision = expect(await api(respaldoRuta + '/previsualizar', 'POST', evidenciaRespaldo), 200)
  const correccionFiscal = { revision: corregirRevision.revision, clave: randomUUID(), motivo: 'Ajuste sintético',
    coberturas: [{ ...coberturaFiscal[0], cantidad: '2' }] }
  expect(await api(respaldoRuta + '/' + confirmacionesFiscales[0].data.id, 'PUT', correccionFiscal), 200)
  assert.equal(expect(await api(`${devoluciones}/${guardadaApta.id}`), 200).respaldos[0].coberturas[0].cantidad, '2')
  expect(await api(respaldoRuta + '/' + confirmacionesFiscales[0].data.id, 'PUT', { ...correccionFiscal, clave: randomUUID(),
    coberturas: [{ ...coberturaFiscal[0], cantidad: '3' }] }), 409)
  const devDanadaId = carrera.find(x => x.status === 201).data.id
  const devDanada = expect(await api(`${devoluciones}/${devDanadaId}`), 200)
  const rutaDanada = `${devoluciones}/${devDanadaId}/respaldo-fiscal`
  const fiscalCompetidor = structuredClone(retornoFiscal)
  fiscalCompetidor.identificacion.codigoGeneracion = randomUUID().toUpperCase()
  fiscalCompetidor.cuerpoDocumento[0].cantidad = 3
  const fuenteCompetidora = { ...evidenciaRespaldo, contenidoJson: JSON.stringify(fiscalCompetidor) }
  const revisionCompetidora = expect(await api(rutaDanada + '/previsualizar', 'POST', fuenteCompetidora), 200)
  const propuestaCompetidora = { ...fuenteCompetidora, revision: revisionCompetidora.revision,
    coberturas: [{ devolucionId: devDanadaId, lineaDevolucionId: devDanada.lineas[0].id,
      numeroItemFiscal: fiscalCompetidor.cuerpoDocumento[0].numItem, cantidad: '2' }] }
  const competenciaFiscal = await Promise.all([
    api(rutaDanada, 'POST', { ...propuestaCompetidora, clave: randomUUID() }),
    api(rutaDanada, 'POST', { ...propuestaCompetidora, clave: randomUUID() }),
  ])
  assert.deepEqual(competenciaFiscal.map(x => x.status).sort(), [200, 409], JSON.stringify(competenciaFiscal))
  const esquemaInvalidacion = JSON.parse(readFileSync('Backend/TributoSV.Api/Proveedores/Esquemas/invalidacion-schema-v3.json', 'utf8'))
  const eventoInvalidacion = ejemploEsquema(esquemaInvalidacion)
  Object.assign(eventoInvalidacion.identificacion, { ambiente: original.identificacion.ambiente,
    codigoGeneracion: randomUUID().toUpperCase(), fecEmi: hoy, horEmi: '10:11:12' })
  Object.assign(eventoInvalidacion.documento, { tipoDte: '01', codigoGeneracion: original.identificacion.codigoGeneracion,
    numeroControl: original.identificacion.numeroControl, selloRecibido: pedido.fiscal.selloRecibido, fecEmi: hoy })
  eventoInvalidacion.motivo.tipoAnulacion = 3
  const evidenciaEvento = { documentoId: null, contenidoJson: JSON.stringify(eventoInvalidacion),
    selloRecibido: 'SELLO-EVENTO-SINTETICO', verificacion: { tipo: 'constancia', referencia: 'Constancia sintética de invalidación',
      fecha: hoy, resultado: 'recibido' } }
  const revisionEvento = expect(await api(respaldoRuta + '/previsualizar', 'POST', evidenciaEvento), 200)
  const eventoGuardado = expect(await api(respaldoRuta, 'POST', { ...evidenciaEvento, revision: revisionEvento.revision,
    clave: randomUUID(), coberturas: [] }), 200)
  assert.equal(eventoGuardado.tipo, 'invalidacion')
  assert.equal(eventoGuardado.coberturas[0].lineaDevolucionId, null)
  assert.deepEqual(expect(await api(`inventario/kardex?productoId=${producto}`), 200), kardexAntesFiscal)
  assert.deepEqual(expect(await api(`dte/${factura.documentoId}/cobros/resumen`), 200), financieroAntes)
  console.log('ERP-06-04: invalidación v3 documentada, sin cambios en CxC ni Kardex.')
  const origenCcf = Number(sql(`INSERT INTO lineas_ingreso_inventario
    (empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,unidad,lote,caducidad)
    SELECT empresa_id,ingreso_id,producto_id,bodega_id,estante_id,'LOTE',2,0.12345678,'59','NOTA-CREDITO-TEST','${hoy}'::date+15
    FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
  const pedidoCcf = presupuesto('03', 83, producto, origenCcf, 2)
  const facturaCcf = expect(await api(pedidoCcf.ruta, 'POST', { ...pedidoCcf.captura, modo: 'completo',
    datosFiscales: pedidoCcf.fiscal }), 201)
  const entregaCcfRuta = rutaDespacho(facturaCcf)
  const entregaCcf = expect(await api(entregaCcfRuta), 200)
  const descargoCcf = entregaCcf.lineas[0].origenes[0].descargoId
  const despachoCcf = expect(await api(entregaCcfRuta, 'POST', { clave: randomUUID(), revision: 0,
    lineas: [{ descargoId: descargoCcf, cantidad: '2' }] }), 201)
  const fichaCcf = expect(await api(`${devoluciones}/ventas/${entregaCcf.ventaId}`), 200)
  const devCcfId = expect(await api(devoluciones, 'POST', { clave: randomUUID(), ventaId: entregaCcf.ventaId,
    revision: fichaCcf.revision, propiedadAcreditada: true, tipoPropiedad: 'propia', referenciaPropiedad: 'Aceptación sintética',
    lineas: [{ despachoId: despachoCcf.despachoId, descargoId: descargoCcf, cantidad: '1', condicion: 'apta',
      estanteId, motivo: 'Devolución sintética' }] }), 201).id
  const detalleCcf = expect(await api(`${devoluciones}/${devCcfId}`), 200)
  const originalCcf = JSON.parse(sql(`SELECT json_original::text FROM documentos WHERE id=${facturaCcf.documentoId}`))
  const esquemaNc = JSON.parse(readFileSync('Backend/TributoSV.Api/Proveedores/Esquemas/fe-nc-v4.json', 'utf8'))
  const notaFiscal = ejemploEsquema(esquemaNc)
  Object.assign(notaFiscal.identificacion, { ambiente: originalCcf.identificacion.ambiente,
    codigoGeneracion: randomUUID().toUpperCase(), numeroControl: 'DTE-05-M001P001-000000000000083',
    fecEmi: hoy, horEmi: '10:11:12', tipoMoneda: 'USD' })
  for (const seccion of ['emisor', 'receptor'])
    for (const campo of Object.keys(notaFiscal[seccion]))
      if (Object.hasOwn(originalCcf[seccion], campo)) notaFiscal[seccion][campo] = originalCcf[seccion][campo]
  notaFiscal.documentoRelacionado = [{ tipoDocumento: '03', tipoGeneracion: 2,
    numeroDocumento: originalCcf.identificacion.codigoGeneracion, fechaEmision: hoy }]
  Object.assign(notaFiscal.cuerpoDocumento[0], { numeroDocumento: originalCcf.identificacion.codigoGeneracion,
    codigo: originalCcf.cuerpoDocumento[0].codigo, descripcion: 'Descripción alternativa legítima',
    uniMedida: originalCcf.cuerpoDocumento[0].uniMedida, cantidad: 1 })
  notaFiscal.resumen.totalLetras = 'CERO DOLARES'
  const notaRegistrada = expect(await api('dte', 'POST', { documento: notaFiscal, condicionPago: 'CONTADO' }), 201)
  const fuenteNc = { documentoId: notaRegistrada.id, contenidoJson: null, selloRecibido: 'SELLO-NC-SINTETICO',
    verificacion: { tipo: 'constancia', referencia: 'Constancia sintética NC', fecha: hoy, resultado: 'recibido' } }
  const rutaNc = `${devoluciones}/${devCcfId}/respaldo-fiscal`
  const revisionNc = expect(await api(rutaNc + '/previsualizar', 'POST', fuenteNc), 200)
  const saldoCcfAntes = expect(await api(`dte/${facturaCcf.documentoId}/cobros/resumen`), 200)
  const kardexCcfAntes = expect(await api(`inventario/kardex?productoId=${producto}`), 200)
  const resultadoNc = expect(await api(rutaNc, 'POST', { ...fuenteNc, revision: revisionNc.revision, clave: randomUUID(),
    coberturas: [{ devolucionId: devCcfId, lineaDevolucionId: detalleCcf.lineas[0].id,
      numeroItemFiscal: notaFiscal.cuerpoDocumento[0].numItem, cantidad: '1' }] }), 200)
  assert.equal(resultadoNc.tipo, 'nota_credito')
  assert.equal(resultadoNc.estadoNota, 'sin_aplicar')
  assert.deepEqual(expect(await api(`dte/${facturaCcf.documentoId}/cobros/resumen`), 200), saldoCcfAntes)
  assert.deepEqual(expect(await api(`inventario/kardex?productoId=${producto}`), 200), kardexCcfAntes)
  console.log('ERP-06-04: NC v4 sobre CCF, evidencia y descripción alternativa, sin cambios en CxC ni Kardex.')
  const ventasMultiples = []
  for (const numero of [91, 92]) {
    const origenMultiple = Number(sql(`INSERT INTO lineas_ingreso_inventario
      (empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,unidad,lote,caducidad)
      SELECT empresa_id,ingreso_id,producto_id,bodega_id,estante_id,'LOTE',2,0.12345678,'59','MULTIDTE-${numero}','${hoy}'::date+15
      FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
    const pedidoMultiple = presupuesto('01', numero, producto, origenMultiple, 2)
    const fiscalMultiple = expect(await api(pedidoMultiple.ruta, 'POST', { ...pedidoMultiple.captura, modo: 'completo',
      datosFiscales: pedidoMultiple.fiscal }), 201)
    const despachoRuta = rutaDespacho(fiscalMultiple)
    const infoDespacho = expect(await api(despachoRuta), 200)
    const descargoMultiple = infoDespacho.lineas[0].origenes[0].descargoId
    const despacho = expect(await api(despachoRuta, 'POST', { clave: randomUUID(), revision: 0,
      lineas: [{ descargoId: descargoMultiple, cantidad: '2' }] }), 201)
    const infoDevolucion = expect(await api(`${devoluciones}/ventas/${infoDespacho.ventaId}`), 200)
    const devolucionId = expect(await api(devoluciones, 'POST', { clave: randomUUID(), ventaId: infoDespacho.ventaId,
      revision: infoDevolucion.revision, propiedadAcreditada: true, tipoPropiedad: 'propia', referenciaPropiedad: 'Aceptación sintética',
      lineas: [{ despachoId: despacho.despachoId, descargoId: descargoMultiple, cantidad: '1', condicion: 'apta',
        estanteId, motivo: 'Devolución sintética' }] }), 201).id
    ventasMultiples.push({ fiscal: fiscalMultiple, despachoRuta, devolucion: expect(await api(`${devoluciones}/${devolucionId}`), 200),
      dte: JSON.parse(sql(`SELECT json_original::text FROM documentos WHERE id=${fiscalMultiple.documentoId}`)) })
  }
  const multi = structuredClone(retornoFiscal)
  multi.identificacion.codigoGeneracion = randomUUID().toUpperCase()
  multi.documentoRelacionado = ventasMultiples.map(v => ({ tipoDocumento: '01',
    codigoGeneracion: v.dte.identificacion.codigoGeneracion, fechaEmision: hoy }))
  multi.cuerpoDocumento = ventasMultiples.map((v, indice) => ({ ...structuredClone(retornoFiscal.cuerpoDocumento[0]),
    numItem: indice + 1, codigoGeneracion: v.dte.identificacion.codigoGeneracion, cantidad: 1,
    codigo: v.dte.cuerpoDocumento[0].codigo, uniMedida: v.dte.cuerpoDocumento[0].uniMedida }))
  assert.equal(multi.cuerpoDocumento[0].codigo, multi.cuerpoDocumento[1].codigo)
  const primeraMulti = ventasMultiples[0]
  const rutaMulti = `${devoluciones}/${primeraMulti.devolucion.id}/respaldo-fiscal`
  const capturaMulti = { ...evidenciaRespaldo, contenidoJson: JSON.stringify(multi) }
  const revisionMulti = expect(await api(rutaMulti + '/previsualizar', 'POST', capturaMulti), 200)
  const coberturasMulti = ventasMultiples.map((v, indice) => ({ devolucionId: v.devolucion.id,
    lineaDevolucionId: v.devolucion.lineas[0].id, numeroItemFiscal: indice + 1, cantidad: '1' }))
  const antesMulti = { kardex: expect(await api(`inventario/kardex?productoId=${producto}`), 200),
    documentos: ventasMultiples.map(v => sql(`SELECT md5(json_original::text) FROM documentos WHERE id=${v.fiscal.documentoId}`)),
    cobros: await Promise.all(ventasMultiples.map(async v => expect(await api(`dte/${v.fiscal.documentoId}/cobros/resumen`), 200))),
    entregas: await Promise.all(ventasMultiples.map(async v => expect(await api(v.despachoRuta), 200))) }
  const multiIntercambiado = coberturasMulti.map((x, indice) => ({ ...x, numeroItemFiscal: 2 - indice }))
  expect(await api(rutaMulti, 'POST', { ...capturaMulti, revision: revisionMulti.revision,
    clave: randomUUID(), coberturas: multiIntercambiado }), 400)
  const confirmarMulti = { ...capturaMulti, revision: revisionMulti.revision, clave: randomUUID(), coberturas: coberturasMulti }
  const resultadoMulti = expect(await api(rutaMulti, 'POST', confirmarMulti), 200)
  assert.equal(resultadoMulti.coberturas.length, 2)
  assert.equal(expect(await api(rutaMulti, 'POST', confirmarMulti), 200).id, resultadoMulti.id)
  assert.deepEqual(expect(await api(`inventario/kardex?productoId=${producto}`), 200), antesMulti.kardex)
  for (let indice = 0; indice < ventasMultiples.length; indice++) {
    const v = ventasMultiples[indice]
    assert.equal(sql(`SELECT md5(json_original::text) FROM documentos WHERE id=${v.fiscal.documentoId}`), antesMulti.documentos[indice])
    assert.deepEqual(expect(await api(`dte/${v.fiscal.documentoId}/cobros/resumen`), 200), antesMulti.cobros[indice])
    assert.deepEqual(expect(await api(v.despachoRuta), 200), antesMulti.entregas[indice])
    assert.equal(expect(await api(`${devoluciones}/${v.devolucion.id}`), 200).respaldos[0].coberturas[0].cantidad, '1')
  }
  console.log('ERP-06-04: retorno multi-DTE y mismo SKU, referencias intercambiadas rechazadas, reintento y efectos intactos.')
  console.log('ERP-06-04: evidencia, retorno parcial, idempotencia, corrección, límite físico, DTE y Kardex.')
  assert.throws(() => sql(`UPDATE lineas_ingreso_inventario SET pendiente_disposicion=true WHERE id=${origen}`))
  assert.equal(guardadaApta.lineas[0].cantidad,'2')
  assert.equal(guardadaApta.lineas[0].fechaDisponible,hoy)
  assert.equal(guardadaApta.lineas[0].costoUnitario,'0.12345678')
  assert.equal(guardadaApta.lineas[0].fechaIngresoOriginal, sql(`SELECT i.fecha_recepcion FROM ingresos_inventario i
    JOIN lineas_ingreso_inventario l ON l.ingreso_id=i.id WHERE l.id=${retornoOrigen}`))
  const pendientes = expect(await api(devoluciones + '/pendientes?condicion=danada&buscar=RETORNO-TEST'),200)
  assert.equal(pendientes.items.length,1)
  assert.equal(pendientes.items[0].cantidad,'3')
  assert.equal(pendientes.items[0].costoUnitario,'0.12345678')
  const stocks = expect(await api(`inventario/existencias?productoId=${producto}&estanteId=${estanteDanado}`),200)
  assert(stocks.some(x => x.pendienteDisposicion === '3'))
  assert(stocks.some(x => Number(x.fisico) === 3 && Number(x.cantidad) === 0))
  expect(await api(`bodegas/${bodegaId}/estantes/${estanteDanado}/estado`,'PUT',{activo:false}),409)
  const origenes = expect(await api('inventario/salidas-internas/origenes'),200)
  assert(origenes.some(x => x.lote === 'RETORNO-TEST' && Number(x.disponible) === 2), JSON.stringify(origenes))
  assert.equal(origenes.find(x => x.id === guardadaApta.lineas[0].ingresoLineaId).fechaRecepcion,hoy)
  assert(!origenes.some(x => x.id === pendientes.items[0].ingresoLineaId))
  const usoApto = { clave:randomUUID(), equipo:'Equipo de prueba', ordenTrabajo:'OT-SINTETICA',
    motivo:'Consumo de prueba', responsable:'Operador sintético', lineas:[{ ingresoLineaId:guardadaApta.lineas[0].ingresoLineaId, cantidad:'1' }] }
  expect(await api('inventario/salidas-internas','POST',{...usoApto,clave:randomUUID(),
    lineas:[{ ingresoLineaId:pendientes.items[0].ingresoLineaId,cantidad:'1' }]}),409)
  expect(await api('inventario/salidas-internas','POST',usoApto),201)
  expect(await api('inventario/salidas-internas','POST',usoApto),200)
  const origenPeps = Number(sql(`INSERT INTO lineas_ingreso_inventario
    (empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,unidad,lote,caducidad)
    SELECT empresa_id,ingreso_id,producto_id,bodega_id,estante_id,'LOTE',1,0.33333333,'59','PEPS-ANTERIOR','${hoy}'::date+15
    FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
  const probarPeps = presupuesto('01',86,producto,origenPeps)
  const peps = expect(await api(probarPeps.ruta),200).lineas[0].origenes
  const posicionesPeps = peps.map(x=>x.ingresoLineaId)
  assert(posicionesPeps.indexOf(origenPeps)>=0 && posicionesPeps.indexOf(guardadaApta.lineas[0].ingresoLineaId)>
    posicionesPeps.indexOf(origenPeps), 'El retorno usa su fecha de disponibilidad para PEPS')
  expect(await api(`${devoluciones}/ventas/${ventaId}`,'GET',undefined,'compras-b'),404)
  expect(await api(devoluciones,'POST',d2,'compras-revisor'),403)
  const despues = expect(await api(`inventario/kardex?productoId=${producto}`),200)
  assert.equal(despues.movimientos.filter(x=>x.tipoMovimiento==='devolucion_cliente' && x.lote==='RETORNO-TEST').length,2)
  const devueltasKardex = despues.movimientos.filter(x=>x.tipoMovimiento==='devolucion_cliente' && x.lote==='RETORNO-TEST')
  assert(devueltasKardex.some(x=>x.condicion==='danada' && Number(x.pendienteDisposicion)>=3))
  expect(await api(devoluciones,'POST',capturar(r1.despachoId,'1','apta',(await ventaRet()).revision)),409)
  const serialHistorial = expect(await api(serieRuta),200)
  const entregaSerie = serialHistorial.historial[0]
  const ventaSerie = await api(`${devoluciones}/ventas/${serialHistorial.ventaId}`).then(r => expect(r,200))
  const devolucionSerie = { clave:randomUUID(), ventaId:serialHistorial.ventaId, revision:ventaSerie.revision,
    propiedadAcreditada:true, tipoPropiedad:'propia', referenciaPropiedad:'Devolución aceptada',
    lineas:[{ despachoId:entregaSerie.id, descargoId:serial.descargoId, cantidad:'1', condicion:'apta', estanteId, motivo:'Devolución' }] }
  const primeroSerie = expect(await api(devoluciones,'POST',devolucionSerie),201)
  const detalleSerie = expect(await api(`${devoluciones}/${primeroSerie.id}`),200)
  assert.equal(detalleSerie.lineas[0].serie,'000007')
  const nuevoOrigenSerie = detalleSerie.lineas[0].ingresoLineaId
  const nuevaSerie = presupuesto('01',82,serialProducto,nuevoOrigenSerie)
  const nuevaVenta = expect(await api(nuevaSerie.ruta,'POST',{...nuevaSerie.captura,modo:'completo',datosFiscales:nuevaSerie.fiscal}),201)
  const nuevaEntregaRuta = rutaDespacho(nuevaVenta)
  const nuevaFicha = expect(await api(nuevaEntregaRuta),200)
  const nuevoDescargo = nuevaFicha.lineas[0].origenes[0].descargoId
  const nuevaEntrega = expect(await api(nuevaEntregaRuta,'POST',{clave:randomUUID(),revision:0,
    lineas:[{descargoId:nuevoDescargo,cantidad:'1'}]}),201)
  const nuevaFichaRetorno = expect(await api(`${devoluciones}/ventas/${nuevaFicha.ventaId}`),200)
  const segundaSerie = { ...devolucionSerie,clave:randomUUID(),ventaId:nuevaFicha.ventaId,revision:nuevaFichaRetorno.revision,
    lineas:[{...devolucionSerie.lineas[0],despachoId:nuevaEntrega.despachoId,descargoId:nuevoDescargo,condicion:'danada'}] }
  const segundaSerieId = expect(await api(devoluciones,'POST',segundaSerie),201).id
  const pendienteSerie = expect(await api(`${devoluciones}/${segundaSerieId}`),200)
  assert.equal(pendienteSerie.lineas[0].estado,'pendiente_disposicion')
  assert.equal(pendienteSerie.lineas[0].fechaDisponible,null)
  expect(await api(devoluciones,'POST',{...segundaSerie,clave:randomUUID()}),409)
  const manualSerie = { clave:randomUUID(), fechaRecepcion:hoy, compraId:null, proveedorId:null,
    lineas:[{productoId:serialProducto,estanteId,cantidad:'1',costoUnitario:'1',control:'SERIE',series:['000007']}] }
  expect(await api('inventario/ingresos','POST',manualSerie),409)
  assert.equal(sql(`SELECT count(*) FROM lineas_ingreso_inventario l WHERE l.empresa_id=${empresa} AND l.producto_id=${serialProducto}
    AND l.serie='000007' AND l.cantidad > coalesce((SELECT sum(s.cantidad) FROM lineas_salida_interna s WHERE s.ingreso_linea_id=l.id),0)
    + coalesce((SELECT sum(d.cantidad) FROM descargos_venta d WHERE d.ingreso_linea_id=l.id),0)`),'1')
  const serieSinDisponible = presupuesto('01',84,serialProducto,nuevoOrigenSerie)
  const serieBloqueada = expect(await api(`presupuestos/facturacion?buscar=P-${serieSinDisponible.id}`),200).items[0]
  assert.equal(serieBloqueada.puedeFacturar,false)
  expect(await api(serieSinDisponible.ruta,'POST',serieSinDisponible.captura),409)
  const origenVencido = Number(sql(`INSERT INTO lineas_ingreso_inventario
    (empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,unidad,lote,caducidad)
    SELECT empresa_id,ingreso_id,producto_id,bodega_id,estante_id,'LOTE',1,0.98765432,'59','RETORNO-VENCIDO','${hoy}'::date+1
    FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
  const ventaVencida = presupuesto('01',85,producto,origenVencido)
  const fiscalVencido = expect(await api(ventaVencida.ruta,'POST',{...ventaVencida.captura,modo:'completo',datosFiscales:ventaVencida.fiscal}),201)
  const despVencidoRuta = rutaDespacho(fiscalVencido)
  const fVencida = expect(await api(despVencidoRuta),200)
  const descVencido = fVencida.lineas[0].origenes[0].descargoId
  const entregaVencida = expect(await api(despVencidoRuta,'POST',{clave:randomUUID(),revision:0,
    lineas:[{descargoId:descVencido,cantidad:'1'}]}),201)
  sql(`UPDATE lineas_ingreso_inventario SET caducidad='${hoy}'::date-1 WHERE id=${origenVencido}`)
  const captVencida = {clave:randomUUID(),ventaId:fVencida.ventaId,revision:(await api(`${devoluciones}/ventas/${fVencida.ventaId}`)).data.revision,
    propiedadAcreditada:true,tipoPropiedad:'propia',referenciaPropiedad:'Devolución aceptada',lineas:[{
      despachoId:entregaVencida.despachoId,descargoId:descVencido,cantidad:'1',condicion:'apta',estanteId:estanteDanado,motivo:'Vencimiento'}]}
  expect(await api(devoluciones,'POST',captVencida),400)
  captVencida.lineas[0].condicion='vencida'
  const idVencido = expect(await api(devoluciones,'POST',captVencida),201).id
  const vencidoGuardado = expect(await api(`${devoluciones}/${idVencido}`),200)
  assert.equal(vencidoGuardado.lineas[0].fechaDisponible,null)
  assert.equal(vencidoGuardado.lineas[0].costoUnitario,'0.98765432')
  assert.equal(expect(await api(devoluciones+'/pendientes?condicion=vencida&buscar=RETORNO-VENCIDO'),200).total,1)
  const noFacturarVencido = presupuesto('01',87,producto,vencidoGuardado.lineas[0].ingresoLineaId)
  expect(await api(noFacturarVencido.ruta,'POST',noFacturarVencido.captura),409)
  for (const cuenta of ['compras-revisor','despacho-admin','despacho-legado']) {
    expect(await api(devoluciones,'GET',undefined,cuenta),403)
    expect(await api(devoluciones,'POST',d2,cuenta),403)
  }
  console.log('API ERP-03-08: entregas 2+3, reintento, física pendiente, costo, Kardex y aislamiento.')

  if (process.env.CXP_PRUEBAS_NAVEGADOR === '1') {
    const carpeta = 'node_modules/.cache/evidencia-erp-03-08'
    mkdirSync(carpeta, {recursive:true})
    const casos = []
    for (const ancho of [1440,390]) {
      const idOrigen = Number(sql(`INSERT INTO lineas_ingreso_inventario
        (empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,unidad,lote,caducidad)
        SELECT empresa_id,ingreso_id,producto_id,bodega_id,estante_id,'LOTE',2,0.12345678,'59','DEV-UI-${ancho}','${hoy}'::date+15
        FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
      const p = presupuesto('01',ancho === 1440 ? 90 : 91,producto,idOrigen,2)
      const v = expect(await api(p.ruta,'POST',{...p.captura,modo:'completo',datosFiscales:p.fiscal}),201)
      const ruta = rutaDespacho(v)
      const detalle = expect(await api(ruta),200)
      expect(await api(ruta,'POST',{clave:randomUUID(),revision:0,
        lineas:[{descargoId:detalle.lineas[0].origenes[0].descargoId,cantidad:'2'}]}),201)
      casos.push({ancho,p})
    }
    await conEdgeComprasLocal(base,token('compras-a'),async (browser,inicio)=>{
      for (const {ancho,p} of casos) {
        const page = await browser.newPage({viewport:{width:ancho,height:900},serviceWorkers:'block'})
        page.setDefaultTimeout(12000)
        await page.route('**/*', route => new URL(route.request().url()).origin === inicio ? route.continue() : route.abort())
        await page.goto(inicio)
        await page.getByRole('navigation',{name:'Módulos del menú principal'}).getByRole('button',{name:'Abrir Inventario'}).click()
        await page.getByRole('navigation',{name:'Accesos de Bodega'}).getByRole('button',{name:/^(Abrir )?Devoluciones$/}).click()
        await page.getByRole('button',{name:'Registrar devolución',exact:true}).click()
        await page.getByRole('searchbox',{name:'Buscar'}).fill(`P-${p.id}`)
        const fila = page.getByRole(ancho>=768?'row':'listitem').filter({has:page.getByText(`P-${p.id}`,{exact:true})})
        await fila.getByRole('button',{name:'Seleccionar venta'}).click()
        await page.getByLabel('Referencia de propiedad').fill('Devolución aceptada de prueba')
        await page.getByRole('checkbox',{name:'La mercancía es propia y su propiedad está acreditada.'}).check()
        await page.getByLabel('Cantidad a devolver').fill('1')
        if (ancho === 390) await page.getByLabel('Condición').selectOption('danada')
        await page.getByRole('combobox',{name:'Estante destino'}).click()
        await page.getByRole('option').filter({visible:true}).first().click()
        await page.getByLabel('Motivo',{exact:true}).fill('Devolución sintética')
        await page.getByRole('button',{name:'Revisar devolución'}).click()
        await page.getByRole('heading',{name:'Revisar devolución'}).waitFor()
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
        await page.getByRole('button',{name:'Confirmar devolución'}).click()
        await page.getByText('Devolución registrada.',{exact:true}).waitFor()
        await page.getByText(ancho===390 ? 'Pendiente de disposición' : 'Disponible',{exact:true}).first().waitFor()
        await page.screenshot({path:`${carpeta}/devolucion-${ancho}.png`})
        const comprobante = expect(await api(`${devoluciones}?buscar=P-${p.id}`),200).items[0]
        const detalleGuardado = expect(await api(`${devoluciones}/${comprobante.id}`),200)
        const cantidadEstante = detalleGuardado.lineas[0].ingresoLineaId
        const posicion = expect(await api(`${devoluciones}/${comprobante.id}`),200).lineas[0]
        const registros = expect(await api(`inventario/existencias?productoId=${producto}`),200)
        const saldo = registros.find(x => x.estante === posicion.estante && x.bodega === posicion.bodega)
        assert(saldo && cantidadEstante > 0)
        await page.goto(inicio)
        await page.getByRole('navigation',{name:'Módulos del menú principal'}).getByRole('button',{name:'Abrir Inventario'}).click()
        await page.getByRole('navigation',{name:'Accesos de Bodega'}).getByRole('button',{name:/^(Abrir )?Existencias$/}).click()
        await page.getByPlaceholder('Producto, código, bodega o estante').fill('HISTORICO')
        const stockFila = page.getByRole(ancho>=768?'row':'listitem').filter({hasText:'HISTORICO'}).filter({hasText:posicion.bodega}).first()
        await stockFila.getByText('Físico', {exact:false}).waitFor()
        const texto = await stockFila.innerText()
        assert(texto.includes(`Físico ${saldo.fisico}`) && texto.includes(`Disponible ${saldo.cantidad}`) &&
          texto.includes(`Pendiente de disposición ${saldo.pendienteDisposicion}`), texto)
        await page.screenshot({path:`${carpeta}/existencias-${ancho}.png`})
        await page.close()
        console.log(`Edge ${ancho}px: registrar devolución ${ancho===390?'dañada':'apta'} y consultar resultado.`)
      }
    },'node_modules/.cache/facturacion-real-dist')
  }

}


if (process.env.CXP_PRUEBAS_NAVEGADOR === '1') {
  const carpeta = 'node_modules/.cache/evidencia-erp-06-03'
  mkdirSync(carpeta, { recursive: true })
  const casos = [{ ancho: 1440, ...await crearVentaEntrega(62) }, { ancho: 390, ...await crearVentaEntrega(63) }]
  const pendienteFiscal = presupuesto('01', 64, producto, origenEntrega)
  expect(await api(pendienteFiscal.ruta, 'POST', pendienteFiscal.captura), 201)
  await conEdgeComprasLocal(base, token('compras-a'), async (browser, inicio) => {
    for (const { ancho, p, ruta } of casos) {
      const page = await browser.newPage({ viewport: { width: ancho, height: 900 }, serviceWorkers: 'block' })
      page.setDefaultTimeout(12000)
      await page.route('**/*', route => new URL(route.request().url()).origin === inicio ? route.continue() : route.abort())
      await page.goto(inicio)
      await page.getByRole('navigation', { name: 'Módulos del menú principal' }).getByRole('button', { name: 'Abrir Inventario' }).click()
      await page.getByRole('navigation', { name: 'Accesos de Bodega' }).getByRole('button', { name: /^(Abrir )?Despachos$/ }).click()
      const buscarVenta = page.getByRole('searchbox', { name: 'Buscar venta' })
      const filaVenta = id => page.getByRole(ancho >= 768 ? 'row' : 'listitem').filter({ has: page.getByText(`P-${id}`, { exact: true }) })
      await buscarVenta.fill(`P-${pendienteFiscal.id}`)
      const filaPendiente = filaVenta(pendienteFiscal.id)
      await filaPendiente.getByText('Por despachar', { exact: true }).waitFor()
      await filaPendiente.getByText('Datos fiscales pendientes', { exact: true }).waitFor()
      await page.screenshot({ path: carpeta + '/indice-bloqueado-' + ancho + '.png' })
      await filaPendiente.getByRole('button', { name: 'Ver entrega' }).click()
      const registrar = page.getByRole('button', { name: 'Registrar entrega', exact: true })
      await registrar.waitFor()
      assert.equal(await registrar.isDisabled(), true)
      await page.getByText('Completa los datos fiscales antes de confirmar el despacho.', { exact: true })
        .filter({ visible: true }).first().waitFor()
      await page.getByRole('button', { name: 'Volver a despachos', exact: true }).click()
      await buscarVenta.fill(`P-${p.id}`)
      const registro = filaVenta(p.id)
      await registro.getByText('Datos fiscales registrados', { exact: true }).waitFor()
      await registro.getByRole('button', { name: 'Ver entrega' }).click()
      await page.getByRole('heading', { name: `Entrega · P-${p.id}` }).waitFor()
      const pendiente = n => page.getByText('Pendiente: ' + n, { exact: true }).filter({ visible: true })
      await pendiente(5).waitFor()
      for (const [entregar, queda] of [[2, 3], [3, 0]]) {
        await registrar.click()
        const modal = page.getByRole('dialog')
        await modal.getByRole('textbox').fill(String(entregar))
        await modal.getByRole('button', { name: 'Revisar entrega', exact: true }).click()
        await modal.getByRole('button', { name: 'Confirmar entrega', exact: true }).click()
        await pendiente(queda).waitFor()
        if (queda === 0) await registrar.waitFor({ state: 'detached' })
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
        await page.screenshot({ path: carpeta + '/entrega-' + queda + '-' + ancho + '.png' })
        if (queda > 0) {
          await page.getByRole('button', { name: 'Volver a despachos', exact: true }).click()
          const parcial = registro.getByText('Entrega parcial', { exact: true })
          await parcial.waitFor()
          assert.equal(await parcial.evaluate(el => getComputedStyle(el).color), 'rgb(29, 78, 216)')
          await registro.getByText('Datos fiscales registrados', { exact: true }).waitFor()
          await page.screenshot({ path: carpeta + '/indice-parcial-' + ancho + '.png' })
          await registro.getByRole('button', { name: 'Ver entrega' }).click()
          await pendiente(queda).waitFor()
        }
      }
      assert.equal(expect(await api(ruta), 200).historial.length, 2)
      await page.getByRole('button', { name: 'Volver a despachos', exact: true }).click()
      await registro.getByText('Entrega completa', { exact: true }).waitFor()
      await registro.getByText('Datos fiscales registrados', { exact: true }).waitFor()
      await page.screenshot({ path: carpeta + '/indice-completo-' + ancho + '.png' })
      await page.close()
      console.log(`Edge ${ancho}px: estados separados, bloqueo fiscal, parcial azul, 5 → 3 → 0 y CTA retirado al completar.`)
    }
  }, 'node_modules/.cache/facturacion-real-dist')
}


