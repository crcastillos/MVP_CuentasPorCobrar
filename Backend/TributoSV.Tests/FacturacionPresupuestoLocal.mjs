import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { conEdgeComprasLocal } from './CuentasPorPagarBrowser.local.mjs'

const base = process.env.ANTICIPO_CXC_PRUEBA === '1' ? 'http://127.0.0.1:55649' : 'http://127.0.0.1:55647'
const db = process.env.ANTICIPO_CXC_PRUEBA === '1' ? 'postgresql://postgres@127.0.0.1:55567/cxc_cxp_test?sslmode=disable' : 'postgresql://postgres@127.0.0.1:55565/cxc_cxp_test?sslmode=disable'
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
a.fiscal.selloRecibido = 'A'.repeat(40)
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
const ventaVinculadaId = Number(sql(`SELECT id FROM ventas_presupuesto WHERE documento_id=${venta.documentoId} AND empresa_id=${empresa}`))
assert.equal(expect(await api(documento), 200).ventaId, ventaVinculadaId)
if (process.env.ERP0703_RESUMEN === '1') assert.equal(expect(await api(documento + '/cobros/resumen'), 200).ventaId, ventaVinculadaId)
assert.equal(expect(await api('dte?soloVentas=true&estadoCobro=PENDIENTE'), 200).items.find(x => x.id === venta.documentoId).ventaId, ventaVinculadaId)
expect(await api(documento, 'GET', undefined, 'compras-b'), 404)
const clientePendiente = expect(await api(`clientes/ventas/${venta.documentoId}`), 200)
assert.equal(clientePendiente.datos.numeroDocumento, '00000000000011')
expect(await api('clientes/ventas/sin-cliente', 'POST', { ids: [venta.documentoId] }), 200)
assert.equal(expect(await api(`reportes/ventas/${venta.documentoId}`), 200).numeroControl, null)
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
const varianteFiscal = structuredClone(f)
varianteFiscal.identificacion.codigoGeneracion = ` ${f.identificacion.codigoGeneracion.toLowerCase()} `
expect(await api('dte', 'POST', { documento: varianteFiscal, condicionPago: 'CONTADO' }), 409)
const emisorAjeno = structuredClone(f)
emisorAjeno.identificacion.codigoGeneracion = randomUUID().toUpperCase()
emisorAjeno.identificacion.numeroControl = 'DTE-01-M001P001-000000000000997'
emisorAjeno.emisor.nit = '99999999999999'
assert.equal(expect(await api('dte', 'POST', { documento: emisorAjeno, condicionPago: 'CONTADO' }), 400).campo, 'emisor')
console.log('ERP-07-01: duplicado normalizado y emisor ajeno rechazados por API.')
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
assert.equal(sql(`SELECT count(*) FROM cobros_documentos c JOIN documentos d ON d.id=c.documento_id WHERE d.empresa_id=${empresa}`), '0')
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
  assert.equal(sql(`SELECT count(*) FROM cobros_documentos c JOIN documentos d ON d.id=c.documento_id WHERE d.empresa_id=${empresa}`), '0')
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
  eventoInvalidacion.emisor.nit = original.emisor.nit
  eventoInvalidacion.motivo.tipoAnulacion = 3
  const evidenciaEvento = { documentoId: null, contenidoJson: JSON.stringify(eventoInvalidacion),
    selloRecibido: 'SELLO-EVENTO-SINTETICO', verificacion: { tipo: 'constancia', referencia: 'Constancia sintética de invalidación',
      fecha: hoy, resultado: 'recibido' } }
  const eventoSinDevolucion = structuredClone(eventoInvalidacion)
  eventoSinDevolucion.identificacion.codigoGeneracion = randomUUID().toUpperCase()
  Object.assign(eventoSinDevolucion.documento, { tipoDte:'01', codigoGeneracion:f.identificacion.codigoGeneracion,
    numeroControl:f.identificacion.numeroControl, selloRecibido:a.fiscal.selloRecibido, fecEmi:hoy })
  eventoSinDevolucion.emisor.nit = f.emisor.nit
  const rutaInvalidacion = `dte/${venta.documentoId}/invalidacion`
  const capturaSinEvidencia = {contenidoJson:JSON.stringify(eventoSinDevolucion),selloRecibido:null,verificacion:null}
  const revisionSinEvidencia = expect(await api(`${rutaInvalidacion}/previsualizar`,'POST',capturaSinEvidencia),200)
  assert.equal(revisionSinEvidencia.puedeConfirmar,false)
  expect(await api(rutaInvalidacion,'POST',{...capturaSinEvidencia,revision:revisionSinEvidencia.revision,clave:randomUUID()}),400)
  expect(await api(`${rutaInvalidacion}/previsualizar`,'POST',capturaSinEvidencia,'compras-b'),404)
  expect(await api(`${rutaInvalidacion}/previsualizar`,'POST',capturaSinEvidencia,'compras-revisor'),403)
  const capturaSinDevolucion = {...capturaSinEvidencia,selloRecibido:'SELLO-EVENTO-0703',verificacion:evidenciaEvento.verificacion}
  const previsualizada = expect(await api(`${rutaInvalidacion}/previsualizar`,'POST',capturaSinDevolucion),200)
  assert.equal(previsualizada.puedeConfirmar,true)
  const saldoOriginal = expect(await api(`dte/${venta.documentoId}/cobros/resumen`),200)
  const confirmacion = {...capturaSinDevolucion,revision:previsualizada.revision,clave:randomUUID()}
  const carreraInvalidacion = await Promise.all([
    api(rutaInvalidacion,'POST',confirmacion),
    api(`dte/${venta.documentoId}/cobros`,'POST',{clave:randomUUID(),revision:saldoOriginal.revision,
      formaPagoId,importe:1,fecha:new Date().toISOString(),zonaHoraria:'UTC'})
  ])
  const primerEvento = expect(carreraInvalidacion[0],200)
  assert([200,409].includes(carreraInvalidacion[1].status),JSON.stringify(carreraInvalidacion))
  if (carreraInvalidacion[1].status === 409) assert.equal(carreraInvalidacion[1].data.codigo,'DTE_INVALIDADO')
  console.log(`ERP-07-03: carrera invalidación/cobro: invalidación ${carreraInvalidacion[0].status}, cobro ${carreraInvalidacion[1].status}.`)
  const documentoAjeno = Number(sql(`SELECT id FROM documentos WHERE empresa_id<>${empresa} ORDER BY id LIMIT 1`))
  assert.throws(() => sql(`UPDATE invalidaciones_documentos SET documento_id=${documentoAjeno} WHERE respaldo_id=${primerEvento.respaldoId}`), /fk_invalidacion_documento_empresa/)
  assert.deepEqual(expect(await api(rutaInvalidacion,'POST',confirmacion),200),primerEvento)
  assert.equal(expect(await api(`dte/${venta.documentoId}/cobros/resumen`),200).saldoPorConciliar,
    saldoOriginal.saldo - (carreraInvalidacion[1].status === 200 ? 1 : 0))
  assert.equal(expect(await api(`dte/${venta.documentoId}/respaldos-devolucion`),200).invalidacion.respaldoId,primerEvento.respaldoId)
  const resumenInvalidado = expect(await api(`dte?soloVentas=true&incluirResumen=true&numeroControl=${encodeURIComponent(f.identificacion.numeroControl)}`),200)
  assert.equal(resumenInvalidado.total,1)
  assert.equal(resumenInvalidado.resumen.totales.length,0)
  const reporteInvalidado = expect(await api(`reportes/cuentas-por-cobrar?desde=${hoy}&hasta=${hoy}&ambiente=01&estado=TODOS&numeroControl=${encodeURIComponent(f.identificacion.numeroControl)}`),200)
  assert.equal(reporteInvalidado.documentos.length,0)
  assert.equal(expect(await api(rutaDespacho(venta)),200).dteInvalidado,true)
  const rutaHistoricaReintegro = `${rutaDespacho(venta)}/reintegros`
  const revisionHistorica = expect(await api(rutaHistoricaReintegro),200)
  assert.equal(revisionHistorica.lineas[0].cantidadReintegrable,null)
  assert.equal(expect(await api(rutaHistoricaReintegro,'POST',{clave:randomUUID(),revision:revisionHistorica.revision,
    verificacionFisica:true,motivo:'Revisión sintética',referenciaVerificacion:'Conteo',lineas:[{
      descargoId:revisionHistorica.lineas[0].descargoId,cantidad:'1',estanteId,condicion:'apta'}]}),409).codigo,'REINTEGRO_NO_PERMITIDO')
  assert.equal(sql(`SELECT count(*) FROM devoluciones_cliente WHERE venta_id=(SELECT id FROM ventas_presupuesto WHERE documento_id=${venta.documentoId})`),'0')
  assert.equal(expect(await api(`dte/${venta.documentoId}/cobros`,'POST',{clave:randomUUID(),revision:saldoOriginal.revision,
    formaPagoId,importe:1,fecha:new Date().toISOString(),zonaHoraria:'UTC'}),409).codigo,'DTE_INVALIDADO')
  const revisionEvento = expect(await api(respaldoRuta + '/previsualizar', 'POST', evidenciaEvento), 200)
  const eventoGuardado = expect(await api(respaldoRuta, 'POST', { ...evidenciaEvento, revision: revisionEvento.revision,
    clave: randomUUID(), coberturas: [] }), 200)
  assert.equal(eventoGuardado.tipo, 'invalidacion')
  assert.equal(eventoGuardado.coberturas[0].lineaDevolucionId, null)
  const rutaReutilizar = `dte/${factura.documentoId}/invalidacion`
  const revisionReutilizar = expect(await api(`${rutaReutilizar}/previsualizar`,'POST',evidenciaEvento),200)
  const reutilizado = expect(await api(rutaReutilizar,'POST',{...evidenciaEvento,revision:revisionReutilizar.revision,clave:randomUUID()}),200)
  assert.equal(reutilizado.respaldoId,eventoGuardado.id)
  assert.equal(expect(await api(`dte/${factura.documentoId}/cobros`,'POST',{
    clave:randomUUID(),revision:financieroAntes.revision,formaPagoId,importe:1,
    fecha:new Date().toISOString(),zonaHoraria:'UTC'}),409).codigo,'DTE_INVALIDADO')
  assert.equal(expect(await api(rutaEntrega,'POST',{clave:randomUUID(),revision:0,
    lineas:[{descargoId:descargo,cantidad:'1'}]}),409).codigo,'DTE_INVALIDADO')
  assert.deepEqual(expect(await api(`inventario/kardex?productoId=${producto}`), 200), kardexAntesFiscal)
  const financieroInvalidado = expect(await api(`dte/${factura.documentoId}/cobros/resumen`), 200)
  assert.equal(financieroInvalidado.saldo, financieroAntes.saldo)
  assert.equal(financieroInvalidado.dteInvalidado, true)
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
  Object.assign(notaFiscal.receptor, { tipoDocumento: '36', numDocumento: originalCcf.receptor.nit })
  notaFiscal.documentoRelacionado = [{ tipoDocumento: '03', tipoGeneracion: 2,
    numeroDocumento: originalCcf.identificacion.codigoGeneracion, fechaEmision: hoy }]
  Object.assign(notaFiscal.cuerpoDocumento[0], { numeroDocumento: originalCcf.identificacion.codigoGeneracion,
    codigo: originalCcf.cuerpoDocumento[0].codigo, descripcion: 'Descripción alternativa legítima',
    uniMedida: originalCcf.cuerpoDocumento[0].uniMedida, cantidad: 1 })
  notaFiscal.resumen.totalLetras = 'CINCO DOLARES'
  notaFiscal.resumen.totalPagar = 5
  const notaRegistrada = expect(await api('dte', 'POST', { documento: notaFiscal, condicionPago: 'CONTADO' }), 201)
  assert.equal(expect(await api(`dte/${notaRegistrada.id}`), 200).ventaId, null)
  assert.equal(expect(await api(`dte?numeroControl=${encodeURIComponent(notaFiscal.identificacion.numeroControl)}`), 200).items[0].ventaId, null)
  const previoNc = expect(await api(`dte/${facturaCcf.documentoId}/cobros/resumen`), 200)
  const aplicarNc = { clave: randomUUID(), revision: previoNc.revision, accion: 'aplicar', motivo: null }
  expect(await api(`dte/${notaRegistrada.id}/aplicacion`, 'PUT', aplicarNc), 200)
  assert.equal(expect(await api(`dte/${facturaCcf.documentoId}/cobros/resumen`), 200).saldo, previoNc.saldo - 5)
  expect(await api(`dte/${notaRegistrada.id}/aplicacion`, 'PUT', aplicarNc), 200)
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
  assert.equal(resultadoNc.estadoNota, 'aplicada')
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
    codigo: v.dte.cuerpoDocumento[0].codigo, uniMedida: v.dte.cuerpoDocumento[0].uniMedida, precioUni: 5, ventaGravada: 5 }))
  Object.assign(multi.resumen, { totalGravada: 10, subTotalVentas: 10, montoTotalOperacion: 10, totalPagar: 10 })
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
  const originalMulti = ventasMultiples[0].fiscal.documentoId
  const saldoMulti = expect(await api(`dte/${originalMulti}/cobros/resumen`), 200)
  expect(await api(`dte/${originalMulti}/ajustes-retorno`, 'POST', { clave: randomUUID(), revision: saldoMulti.revision,
    respaldoId: resultadoMulti.id, importe: '1.00', evidencia: 'No existe atribución individual' }), 409)
  const ajustesMulti = await Promise.all(ventasMultiples.map(async v => {
    const resumen = expect(await api(`dte/${v.fiscal.documentoId}/cobros/resumen`), 200)
    return { v, resumen, solicitud: { clave: randomUUID(), revision: resumen.revision, respaldoId: resultadoMulti.id,
      importe: '5.00', evidencia: 'Renglón fiscal individual' } }
  }))
  const confirmacionesMulti = await Promise.all(ajustesMulti.map(x => api(`dte/${x.v.fiscal.documentoId}/ajustes-retorno`, 'POST', x.solicitud)))
  assert.deepEqual(confirmacionesMulti.map(x => x.status), [200, 200], JSON.stringify(confirmacionesMulti))
  for (const { v, resumen, solicitud } of ajustesMulti) {
    assert.equal(expect(await api(`dte/${v.fiscal.documentoId}/cobros/resumen`), 200).saldo, resumen.saldo - 5)
    assert.equal(expect(await api(`dte/${v.fiscal.documentoId}/ajustes-retorno`, 'POST', solicitud), 200).repetido, true)
  }
  assert.equal(sql(`SELECT count(*) || '|' || sum(importe) FROM ajustes_retorno WHERE respaldo_id=${resultadoMulti.id}`), '2|10.00')
  console.log('ERP-07-03: retorno multi-DTE, renglones inequívocos, ajustes concurrentes suman total fiscal y reintentos idempotentes.')
  for (const [numero, cobro, montoAjuste, estado, saldoEsperado, excedente] of [[93, 0, 10, 'aplicado', 12.60, '0.00'], [94, 80, 30, 'por_conciliar', 20, '10.00'], [95, 0, 10, 'carrera', 0, '0.00']]) {
    const origenAjuste = Number(sql(`INSERT INTO lineas_ingreso_inventario
      (empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,unidad,lote,caducidad)
      SELECT empresa_id,ingreso_id,producto_id,bodega_id,estante_id,'LOTE',2,0.12345678,'59','AJUSTE-${numero}','${hoy}'::date+15
      FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
    const pedidoAjuste = presupuesto('01', numero, producto, origenAjuste, 2)
    if (numero === 95) pedidoAjuste.fiscal.selloRecibido = 'C'.repeat(40)
    if (numero === 94) {
      sql(`UPDATE presupuestos SET subtotal=88.50,iva=11.50 WHERE id=${pedidoAjuste.id};
        UPDATE presupuesto_lineas SET cantidad=1,subtotal=44.25,iva=5.75,precio_unitario=44.25 WHERE id=${pedidoAjuste.lineaId}`)
      const segundaLineaAjuste = Number(sql(`INSERT INTO presupuesto_lineas(empresa_id,presupuesto_id,posicion,producto_id,codigo,nombre,tipo_item_codigo,
        cantidad,precio_unitario,comentario,subtotal,iva,unidad_codigo) VALUES(${empresa},${pedidoAjuste.id},3,${producto},'HISTORICO',
        'Pieza de prueba','1',1,44.25,'',44.25,5.75,'59') RETURNING id`))
      pedidoAjuste.captura.descargos = [{ lineaId: pedidoAjuste.lineaId, ingresoLineaId: origenAjuste, cantidad: '1' },
        { lineaId: segundaLineaAjuste, ingresoLineaId: origenAjuste, cantidad: '1' }]
    }
    const ventaAjuste = expect(await api(pedidoAjuste.ruta, 'POST', { ...pedidoAjuste.captura, modo: 'completo', datosFiscales: pedidoAjuste.fiscal }), 201)
    const rutaDesp = rutaDespacho(ventaAjuste), info = expect(await api(rutaDesp), 200)
    const descargo = info.lineas[0].origenes[0].descargoId
    const despacho = expect(await api(rutaDesp, 'POST', { clave: randomUUID(), revision: 0, lineas: [{ descargoId: descargo, cantidad: numero === 94 ? '1' : '2' }] }), 201)
    const infoDev = expect(await api(`${devoluciones}/ventas/${info.ventaId}`), 200)
    const devId = expect(await api(devoluciones, 'POST', { clave: randomUUID(), ventaId: info.ventaId, revision: infoDev.revision,
      propiedadAcreditada: true, tipoPropiedad: 'propia', referenciaPropiedad: 'Verificación sintética',
      lineas: [{ despachoId: despacho.despachoId, descargoId: descargo, cantidad: '1', condicion: 'apta', estanteId, motivo: 'Devolución sintética' }] }), 201).id
    const dev = expect(await api(`${devoluciones}/${devId}`), 200)
    const dte = expect(await api(`dte/${ventaAjuste.documentoId}/json`), 200)
    const retorno = structuredClone(retornoFiscal)
    retorno.identificacion.codigoGeneracion = randomUUID().toUpperCase()
    retorno.documentoRelacionado = [{ tipoDocumento: '01', codigoGeneracion: dte.identificacion.codigoGeneracion, fechaEmision: hoy }]
    Object.assign(retorno.cuerpoDocumento[0], { codigoGeneracion: dte.identificacion.codigoGeneracion, codigo: dte.cuerpoDocumento[0].codigo,
      uniMedida: dte.cuerpoDocumento[0].uniMedida, cantidad: 1, precioUni: montoAjuste, ventaGravada: montoAjuste })
    Object.assign(retorno.resumen, { totalGravada: montoAjuste, subTotalVentas: montoAjuste, montoTotalOperacion: montoAjuste, totalPagar: montoAjuste })
    const ruta = `${devoluciones}/${devId}/respaldo-fiscal`, captura = { ...evidenciaRespaldo, contenidoJson: JSON.stringify(retorno) }
    const rev = expect(await api(ruta + '/previsualizar', 'POST', captura), 200)
    const respaldo = expect(await api(ruta, 'POST', { ...captura, revision: rev.revision, clave: randomUUID(),
      coberturas: [{ devolucionId: devId, lineaDevolucionId: dev.lineas[0].id, numeroItemFiscal: retorno.cuerpoDocumento[0].numItem, cantidad: '1' }] }), 200)
    let saldo = expect(await api(`dte/${ventaAjuste.documentoId}/cobros/resumen`), 200)
    if (cobro) {
      expect(await api(`dte/${ventaAjuste.documentoId}/cobros`, 'POST', { clave: randomUUID(), revision: saldo.revision, formaPagoId,
        importe: cobro, fecha: new Date().toISOString(), zonaHoraria: 'UTC' }), 200)
      saldo = expect(await api(`dte/${ventaAjuste.documentoId}/cobros/resumen`), 200)
    }
    const antes = { kardex: expect(await api(`inventario/kardex?productoId=${producto}`), 200), despacho: expect(await api(rutaDesp), 200),
      dte: expect(await api(`dte/${ventaAjuste.documentoId}/json`), 200) }
    const solicitud = { clave: randomUUID(), revision: saldo.revision, respaldoId: respaldo.id, importe: montoAjuste.toFixed(2), evidencia: 'Importe fiscal atribuible al DTE' }
    const rutaAjuste = `dte/${ventaAjuste.documentoId}/ajustes-retorno`
    if (estado === 'carrera') {
      const evento = structuredClone(eventoInvalidacion)
      evento.identificacion.codigoGeneracion = randomUUID().toUpperCase()
      Object.assign(evento.documento, { tipoDte: '01', codigoGeneracion: dte.identificacion.codigoGeneracion,
        numeroControl: dte.identificacion.numeroControl, selloRecibido: pedidoAjuste.fiscal.selloRecibido, fecEmi: hoy })
      evento.emisor.nit = dte.emisor.nit
      const rutaInv = `dte/${ventaAjuste.documentoId}/invalidacion`
      const capturaInv = { contenidoJson: JSON.stringify(evento), selloRecibido: 'EVENTO-CARRERA', verificacion: evidenciaEvento.verificacion }
      const revInv = expect(await api(rutaInv + '/previsualizar', 'POST', capturaInv), 200)
      const carreraAjuste = await Promise.all([api(rutaAjuste, 'POST', solicitud),
        api(rutaInv, 'POST', { ...capturaInv, revision: revInv.revision, clave: randomUUID() })])
      assert.equal(carreraAjuste[1].status, 200, JSON.stringify(carreraAjuste))
      assert([200, 409].includes(carreraAjuste[0].status), JSON.stringify(carreraAjuste))
      if (carreraAjuste[0].status === 409) assert.equal(carreraAjuste[0].data.codigo, 'DTE_INVALIDADO')
      assert.equal(expect(await api(`dte/${ventaAjuste.documentoId}/cobros/resumen`), 200).dteInvalidado, true)
      assert.deepEqual(expect(await api(`inventario/kardex?productoId=${producto}`), 200), antes.kardex)
      console.log(`ERP-07-03: carrera ajuste/invalidación: ajuste ${carreraAjuste[0].status}, invalidación 200.`)
      continue
    }
    expect(await api(rutaAjuste, 'POST', solicitud, 'compras-b'), 404)
    expect(await api(rutaAjuste, 'POST', solicitud, 'compras-revisor'), 403)
    expect(await api(rutaAjuste, 'GET', undefined, 'compras-b'), 404)
    expect(await api(rutaAjuste, 'GET', undefined, 'compras-revisor'), 403)
    expect(await api(rutaAjuste, 'POST', { ...solicitud, clave: randomUUID(), importe: '10.001' }), 400)
    expect(await api(rutaAjuste, 'POST', { ...solicitud, clave: randomUUID(), evidencia: '' }), 400)
    expect(await api(rutaAjuste, 'POST', { ...solicitud, clave: randomUUID(), importe: '9.00' }), 409)
    const competidor = { ...solicitud, clave: randomUUID() }
    const intentos = await Promise.all([api(rutaAjuste, 'POST', solicitud), api(rutaAjuste, 'POST', solicitud),
      api(rutaAjuste, 'POST', competidor)])
    assert([200, 409].includes(intentos[0].status) && intentos[0].status === intentos[1].status, JSON.stringify(intentos))
    assert.equal(intentos[2].status, intentos[0].status === 200 ? 409 : 200, JSON.stringify(intentos))
    const ganador = intentos[0].status === 200 ? solicitud : competidor
    const resultadoGanador = intentos.find(x => x.status === 200).data
    assert.equal(expect(await api(rutaAjuste, 'POST', ganador), 200).ajusteId, resultadoGanador.ajusteId)
    const resumen = expect(await api(`dte/${ventaAjuste.documentoId}/cobros/resumen`), 200)
    assert.equal(resumen.saldo, saldoEsperado)
    assert.equal(resumen.ajustesPorConciliar, estado === 'por_conciliar' ? montoAjuste : 0)
    assert.equal(resumen.totalAjustes, estado === 'aplicado' ? montoAjuste : 0)
    const filtro = `numeroControl=${encodeURIComponent(dte.identificacion.numeroControl)}`
    const listadoAjuste = expect(await api(`dte?soloVentas=true&incluirResumen=true&${filtro}`), 200)
    assert.equal(listadoAjuste.items[0].saldoPendiente, saldoEsperado)
    assert.equal(listadoAjuste.resumen.totales[0].saldoPendiente, saldoEsperado)
    const reporteAjuste = expect(await api(`reportes/cuentas-por-cobrar?desde=${hoy}&hasta=${hoy}&ambiente=${dte.identificacion.ambiente}&estado=TODOS&${filtro}`), 200)
    assert.equal(reporteAjuste.documentos[0].importes.saldo, saldoEsperado)
    assert.equal(reporteAjuste.documentos[0].importes.ajustesAplicados, estado === 'aplicado' ? montoAjuste : 0)
    const ajustes = expect(await api(rutaAjuste), 200)
    assert.equal(ajustes[0].estado, estado)
    assert.equal(ajustes[0].excedenteInicial, excedente)
    const revisionCorreccion = expect(await api(ruta + '/previsualizar', 'POST', captura), 200)
    assert.equal(expect(await api(ruta + '/' + respaldo.id, 'PUT', { revision: revisionCorreccion.revision, clave: randomUUID(),
      motivo: 'Corrección posterior', coberturas: [{ devolucionId: devId, lineaDevolucionId: dev.lineas[0].id,
        numeroItemFiscal: retorno.cuerpoDocumento[0].numItem, cantidad: '1' }] }), 409).codigo, 'AJUSTE_RESPALDO_BLOQUEADO')
    expect(await api(rutaAjuste, 'POST', { ...solicitud, clave: randomUUID(), revision: resumen.revision }), 409)
    assert.deepEqual(expect(await api(`inventario/kardex?productoId=${producto}`), 200), antes.kardex)
    assert.deepEqual(expect(await api(rutaDesp), 200), antes.despacho)
    assert.deepEqual(expect(await api(`dte/${ventaAjuste.documentoId}/json`), 200), antes.dte)
  }
  console.log('ERP-07-03: ajuste aplicado y excedente íntegro por conciliar, reintento, aislamiento y efectos intactos.')
  const productoReintegro = Number(sql(`INSERT INTO productos(empresa_id,codigo,nombre,tipo_item_codigo,tipo_control_inventario,unidad_codigo)
    VALUES(${empresa},'REINTEGRO-0703','Reintegro prueba','1','LOTE','59') RETURNING id`))
  const origenReintegro = Number(sql(`INSERT INTO lineas_ingreso_inventario(empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,lote,caducidad,unidad)
    SELECT empresa_id,ingreso_id,${productoReintegro},bodega_id,estante_id,'LOTE',5,0.12345678,'REINTEGRO-0703','${hoy}'::date+10,'59'
    FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
  const pedidoReintegro = presupuesto('01', 89, productoReintegro, origenReintegro, 5)
  pedidoReintegro.fiscal.selloRecibido = 'R'.repeat(40)
  const ventaReintegro = expect(await api(pedidoReintegro.ruta,'POST',{...pedidoReintegro.captura,modo:'completo',datosFiscales:pedidoReintegro.fiscal}),201)
  const despachoReintegro = rutaDespacho(ventaReintegro)
  const infoReintegro = expect(await api(despachoReintegro),200)
  const descargoReintegro = infoReintegro.lineas[0].origenes[0].descargoId
  const entregaReintegro = expect(await api(despachoReintegro,'POST',{clave:randomUUID(),revision:0,
    lineas:[{descargoId:descargoReintegro,cantidad:'2'}]}),201)
  const dteReintegro = expect(await api(`dte/${ventaReintegro.documentoId}/json`),200)
  const eventoReintegro = structuredClone(eventoInvalidacion)
  eventoReintegro.identificacion.codigoGeneracion = randomUUID().toUpperCase()
  Object.assign(eventoReintegro.documento,{tipoDte:'01',codigoGeneracion:dteReintegro.identificacion.codigoGeneracion,
    numeroControl:dteReintegro.identificacion.numeroControl,selloRecibido:pedidoReintegro.fiscal.selloRecibido,fecEmi:hoy})
  eventoReintegro.emisor.nit = dteReintegro.emisor.nit
  const invalidacionReintegro = `dte/${ventaReintegro.documentoId}/invalidacion`
  const capturaEvento = {contenidoJson:JSON.stringify(eventoReintegro),selloRecibido:'EVENTO-REINTEGRO',verificacion:evidenciaEvento.verificacion}
  const revisionReintegroFiscal = expect(await api(`${invalidacionReintegro}/previsualizar`,'POST',capturaEvento),200)
  expect(await api(invalidacionReintegro,'POST',{...capturaEvento,revision:revisionReintegroFiscal.revision,clave:randomUUID()}),200)
  const fiscalReintegro = expect(await api(`dte/${ventaReintegro.documentoId}/cobros/resumen`),200)
  const devolucionReintegro = expect(await api(`${devoluciones}/ventas/${infoReintegro.ventaId}`),200)
  expect(await api(devoluciones,'POST',{clave:randomUUID(),ventaId:infoReintegro.ventaId,revision:devolucionReintegro.revision,
    propiedadAcreditada:true,tipoPropiedad:'propia',referenciaPropiedad:'Verificación física sintética',lineas:[{
      despachoId:entregaReintegro.despachoId,descargoId:descargoReintegro,cantidad:'1',condicion:'apta',estanteId,motivo:'Devuelto por cliente'}]}),201)
  const rutaReintegro = `inventario/despachos/${infoReintegro.ventaId}/reintegros`
  let disponibleReintegro = expect(await api(rutaReintegro),200)
  assert.equal(disponibleReintegro.lineas[0].cantidadEntregada,'2')
  assert.equal(disponibleReintegro.lineas[0].cantidadReintegrable,'3')
  const capturaReintegro = {clave:randomUUID(),revision:disponibleReintegro.revision,verificacionFisica:true,motivo:'Recuperación documentada',
    referenciaVerificacion:'Conteo físico sintético',lineas:[{descargoId:descargoReintegro,cantidad:'2',estanteId,condicion:'apta'}]}
  expect(await api(rutaReintegro,'POST',capturaReintegro,'compras-b'),404)
  expect(await api(rutaReintegro,'POST',capturaReintegro,'compras-revisor'),403)
  expect(await api(rutaReintegro,'POST',{...capturaReintegro,clave:randomUUID(),verificacionFisica:false}),400)
  expect(await api(rutaReintegro,'POST',{...capturaReintegro,clave:randomUUID(),lineas:[{...capturaReintegro.lineas[0],cantidad:'4'}]}),409)
  expect(await api(rutaReintegro,'POST',{...capturaReintegro,clave:randomUUID(),lineas:[{...capturaReintegro.lineas[0],estanteId:999999999}]}),400)
  assert.equal(sql(`SELECT count(*) FROM reintegros_invalidacion WHERE venta_id=${infoReintegro.ventaId}`),'0')
  const reintegroDos = expect(await api(rutaReintegro,'POST',capturaReintegro),201)
  assert.equal(expect(await api(rutaReintegro,'POST',capturaReintegro),200).ingresoId,reintegroDos.ingresoId)
  disponibleReintegro = expect(await api(rutaReintegro),200)
  assert.equal(disponibleReintegro.lineas[0].cantidadReintegrable,'1')
  const detalleDos = expect(await api(despachoReintegro),200)
  assert.equal(detalleDos.lineas[0].despachada,'2')
  assert.equal(detalleDos.lineas[0].devuelta,'1')
  assert.equal(detalleDos.lineas[0].reintegrada,'2')
  assert.equal(detalleDos.lineas[0].noEntregadaBloqueada,'1')
  const ultimo = {...capturaReintegro,revision:disponibleReintegro.revision,lineas:[{descargoId:descargoReintegro,cantidad:'1',estanteId,condicion:'danada'}]}
  const carreraReintegro = await Promise.all([api(rutaReintegro,'POST',{...ultimo,clave:randomUUID()}),api(rutaReintegro,'POST',{...ultimo,clave:randomUUID()})])
  assert.deepEqual(carreraReintegro.map(r=>r.status).sort(),[201,409],JSON.stringify(carreraReintegro))
  assert.equal(expect(await api(rutaReintegro),200).lineas[0].cantidadReintegrable,'0')
  const kardexReintegro = expect(await api(`inventario/kardex?productoId=${productoReintegro}`),200)
  const movimientosReintegro = kardexReintegro.movimientos.filter(m=>m.tipoMovimiento==='reintegro_invalidacion')
  assert.equal(movimientosReintegro.length,2)
  assert(movimientosReintegro.every(m=>m.costoUnitario==='0.12345678' && m.descargoReintegradoId===descargoReintegro))
  assert.equal(kardexReintegro.saldoCierre,'4')
  assert.equal(kardexReintegro.movimientos.at(-1).pendienteDisposicion,'1')
  const pendientesAcceso = expect(await api('inventario/reintegros/pendientes'),200).items.filter(x=>x.descargoId===descargoReintegro)
  assert.equal(pendientesAcceso.length,1)
  if (process.env.ERP0306_BAJA === '1') {
    const lineaId = pendientesAcceso[0].ingresoLineaId
    const rutaPosicion = `inventario/conteos-ajustes/pendientes/${lineaId}`
    const posicion = expect(await api(rutaPosicion), 200)
    const antes = expect(await api(`inventario/existencias?productoId=${productoReintegro}`),200)[0]
    const solicitud = { clave: randomUUID(), revision: posicion.revision, ingresoLineaId: lineaId, accion: 'baja',
      cantidad: '0.4', motivo: 'Baja de prueba', responsable: 'Operador', evidencia: 'Verificación física', verificacionFisica: true }
    expect(await api('inventario/conteos-ajustes/disposiciones','POST',solicitud,'compras-b'),404)
    expect(await api('inventario/conteos-ajustes/disposiciones','POST',solicitud,'compras-revisor'),403)
    const resultado = expect(await api('inventario/conteos-ajustes/disposiciones','POST',solicitud),201)
    assert.equal(expect(await api('inventario/conteos-ajustes/disposiciones','POST',solicitud),200).id,resultado.id)
    const detalleBaja = expect(await api(`inventario/conteos-ajustes/${resultado.id}`),200)
    assert.equal(detalleBaja.lineas[0].cantidad,'0.4')
    if (process.env.ERP0306_DETALLE === '1') {
      assert.equal(detalleBaja.lineas[0].productoId,productoReintegro)
      assert.equal(detalleBaja.lineas[0].estanteId,estanteId)
      assert.equal(detalleBaja.lineas[0].costoUnitario,'0.12345678')
      assert(detalleBaja.lineas[0].fechaOrigen)
    }
    expect(await api(`inventario/conteos-ajustes/${resultado.id}`,'GET',undefined,'compras-b'),404)
    expect(await api('inventario/conteos-ajustes','GET',undefined,'compras-revisor'),403)
    assert.equal(expect(await api('inventario/conteos-ajustes/disposiciones','POST',{...solicitud,clave:randomUUID()}),409).codigo,'DISPOSICION_CAMBIO')
    const despues = expect(await api(`inventario/existencias?productoId=${productoReintegro}`),200)[0]
    assert.equal(Number(despues.fisico),Number(antes.fisico)-0.4)
    assert.equal(Number(despues.pendienteDisposicion),Number(antes.pendienteDisposicion)-0.4)
    assert.equal(Number(despues.cantidad),Number(antes.cantidad))
    if (process.env.ERP0306_INVERSO === '1') {
      assert.equal(Number(expect(await api('inventario/reintegros/pendientes?pagina=1&tamano=50'),200).items.find(x => x.ingresoLineaId === lineaId).cantidad),0.6)
      assert.equal(Number(expect(await api('inventario/conteos-ajustes/pendientes?pagina=1&tamano=50'),200).items.find(x => x.ingresoLineaId === lineaId).pendiente),0.6)
    }
    const movimientos = expect(await api(`inventario/kardex?productoId=${productoReintegro}`),200).movimientos
    assert(movimientos.some(x => x.tipoMovimiento === 'ajuste_inventario' && Number(x.cantidad) === -0.4))
    if (process.env.ERP0306_KARDEX_ID === '1') assert(movimientos.some(x => x.operacionInventarioId === resultado.id))
    if (process.env.ERP0306_INVERSO === '1') {
      expect(await api('inventario/conteos-ajustes/disposiciones','POST',{...solicitud,clave:randomUUID(),cantidad:'0.00001'}),400)
      const actualizado = expect(await api(rutaPosicion),200)
      const revertir = { clave: randomUUID(), revision: actualizado.revision, motivo: 'Corrección de prueba',
        responsable: 'Operador', evidencia: 'Mercancía verificada', verificacionFisica: true }
      const inversoRuta = `inventario/conteos-ajustes/${resultado.id}/inverso`
      expect(await api(inversoRuta,'POST',revertir,'compras-b'),404)
      const revertido = expect(await api(inversoRuta,'POST',revertir),201)
      assert.equal(expect(await api(inversoRuta,'POST',revertir),200).id,revertido.id)
      assert.deepEqual(expect(await api(`inventario/existencias?productoId=${productoReintegro}`),200)[0],antes)
      const historial = expect(await api('inventario/conteos-ajustes?pagina=1&tamano=20'),200)
      assert(historial.items.some(x => x.id === revertido.id && x.inversaDeId === resultado.id))
      console.log('ERP-03-06: inverso de baja y validación exacta por API.')
      if (process.env.ERP0306_RECUPERACION === '1') {
        const fechaOrigenEsperada = sql(`SELECT coalesce(l.fecha_ingreso_original,i.fecha_recepcion)::text FROM lineas_ingreso_inventario l JOIN ingresos_inventario i ON i.id=l.ingreso_id WHERE l.id=${lineaId}`)
        const revisada = expect(await api(rutaPosicion),200)
        const recuperar = { ...solicitud, clave: randomUUID(), revision: revisada.revision, accion: 'recuperacion',
          cantidad: '0.3', motivo: 'Recuperación probada', evidencia: 'Aptitud comprobada' }
        const recuperada = expect(await api('inventario/conteos-ajustes/disposiciones','POST',recuperar),201)
        assert.equal(expect(await api('inventario/conteos-ajustes/disposiciones','POST',recuperar),200).id,recuperada.id)
        const detalle = expect(await api(`inventario/conteos-ajustes/${recuperada.id}`),200)
        const derivadaId = detalle.lineas[0].ingresoDerivadoLineaId
        assert(derivadaId > 0)
        if (process.env.ERP0306_FECHA_ORIGEN === '1') {
          assert.equal(detalle.lineas[0].fechaOrigen,fechaOrigenEsperada)
          assert.equal(sql(`SELECT fecha_ingreso_original::text FROM lineas_ingreso_inventario WHERE id=${derivadaId}`),fechaOrigenEsperada)
        }
        const existencias = expect(await api(`inventario/existencias?productoId=${productoReintegro}`),200)[0]
        assert.equal(Number(existencias.fisico),Number(antes.fisico))
        assert.equal(Number(existencias.pendienteDisposicion),Number(antes.pendienteDisposicion)-0.3)
        assert.equal(Number(existencias.cantidad),Number(antes.cantidad)+0.3)
        const fuentesPeps = expect(await api('inventario/salidas-internas/origenes'),200)
        const anteriorPeps = fuentesPeps.findIndex(x => x.ingresoId === reintegroDos.ingresoId)
        const recuperadaPeps = fuentesPeps.findIndex(x => x.id === derivadaId)
        assert(anteriorPeps >= 0 && recuperadaPeps > anteriorPeps)
        assert.equal(Number(fuentesPeps[recuperadaPeps].disponible),0.3)
        assert.equal(fuentesPeps[recuperadaPeps].costoUnitario,'0.12345678')
        assert.equal(fuentesPeps[recuperadaPeps].fechaRecepcion,hoy)
        const kardex = expect(await api(`inventario/kardex?productoId=${productoReintegro}`),200).movimientos
        assert.equal(kardex.filter(x => x.tipoMovimiento === 'recuperacion').length,1)
        assert.equal(Number(kardex.find(x => x.tipoMovimiento === 'recuperacion').cantidad),0)
        if (process.env.ERP0306_KARDEX_ID === '1') assert.equal(kardex.find(x => x.tipoMovimiento === 'recuperacion').operacionInventarioId,recuperada.id)
        if (process.env.ERP0306_CADUCIDAD_POSTERIOR === '1') {
          // Simula el paso de fecha sobre la posición sintética, sin crear un movimiento.
          sql(`UPDATE lineas_ingreso_inventario SET caducidad='${hoy}'::date WHERE id=${derivadaId}`)
          assert(expect(await api('inventario/salidas-internas/origenes'),200).some(x=>x.id===derivadaId))
          const stockEnFecha = expect(await api(`inventario/existencias?productoId=${productoReintegro}&estanteId=${estanteId}`),200)[0]
          const conteoEnFecha = expect(await api(`inventario/conteos-ajustes/estantes/${estanteId}`),200).lineas.find(x=>x.productoId===productoReintegro)
          const kardexHistorico = expect(await api(`inventario/kardex?productoId=${productoReintegro}`),200)
          assert.equal(Number(kardexHistorico.disponibleOperativoActual),Number(stockEnFecha.cantidad))
          assert.equal(kardexHistorico.fechaDisponibilidadActual,hoy)
          sql(`UPDATE lineas_ingreso_inventario SET caducidad='${hoy}'::date-1 WHERE id=${derivadaId}`)
          const stockVencido = expect(await api(`inventario/existencias?productoId=${productoReintegro}&estanteId=${estanteId}`),200)[0]
          const conteoVencido = expect(await api(`inventario/conteos-ajustes/estantes/${estanteId}`),200).lineas.find(x=>x.productoId===productoReintegro)
          assert.equal(Number(stockVencido.fisico),Number(stockEnFecha.fisico))
          assert(Math.abs(Number(stockVencido.cantidad)-Number(stockEnFecha.cantidad)+0.3)<1e-9)
          assert(Math.abs(Number(stockVencido.vencido)-Number(stockEnFecha.vencido)-0.3)<1e-9)
          assert.equal(Number(conteoVencido.fisico),Number(conteoEnFecha.fisico))
          assert(Math.abs(Number(conteoVencido.disponible)-Number(conteoEnFecha.disponible)+0.3)<1e-9)
          assert(Math.abs(Number(conteoVencido.vencido)-Number(conteoEnFecha.vencido)-0.3)<1e-9)
          assert(conteoVencido.origenes.find(x=>x.ingresoLineaId===derivadaId).vencido)
          assert(!expect(await api(`inventario/existencias/detalle?productoId=${productoReintegro}&estanteId=${estanteId}`),200).some(x=>x.id===derivadaId))
          assert(!expect(await api('inventario/salidas-internas/origenes'),200).some(x=>x.id===derivadaId))
          expect(await api('inventario/salidas-internas','POST',{clave:randomUUID(),equipo:'Prueba',ordenTrabajo:'OT-VENCIDO',
            motivo:'Prueba caducidad',responsable:'Operador',lineas:[{ingresoLineaId:derivadaId,cantidad:'0.3'}]}),409)
          const ventaVencida = presupuesto('01',193,productoReintegro,derivadaId,0.3)
          expect(await api(ventaVencida.ruta,'POST',ventaVencida.captura),409)
          const kardexVencido = expect(await api(`inventario/kardex?productoId=${productoReintegro}`),200)
          assert.deepEqual(kardexVencido.movimientos,kardexHistorico.movimientos)
          assert.equal(kardexVencido.saldoCierre,kardexHistorico.saldoCierre)
          assert.equal(Number(kardexVencido.disponibleOperativoActual),Number(stockVencido.cantidad))
          for (let n=0; n<2; n++) {
            const revision = expect(await api(rutaPosicion),200).revision
            const baja = expect(await api('inventario/conteos-ajustes/disposiciones','POST',{
              ...solicitud,clave:randomUUID(),revision,cantidad:'0.1' }),201)
            const revisionInversa = expect(await api(rutaPosicion),200).revision
            expect(await api(`inventario/conteos-ajustes/${baja.id}/inverso`,'POST',{
              ...revertir,clave:randomUUID(),revision:revisionInversa }),201)
          }
          const bodegaPrueba = Number(sql(`SELECT bodega_id FROM lineas_ingreso_inventario WHERE id=${derivadaId}`))
          const filtros = `productoId=${productoReintegro}&bodegaId=${bodegaPrueba}&estanteId=${estanteId}`
          let pagina = expect(await api(`inventario/kardex?${filtros}&desde=${hoy}&porPagina=10`),200)
          let paginas = 1
          const movimientosFiltrados = [...pagina.movimientos]
          assert.equal(Number(pagina.disponibleOperativoActual),Number(stockVencido.cantidad))
          while (pagina.siguiente != null) {
            pagina = expect(await api(`inventario/kardex?${filtros}&desde=${hoy}&porPagina=10&despuesDe=${pagina.siguiente}`),200)
            assert.equal(Number(pagina.disponibleOperativoActual),Number(stockVencido.cantidad))
            movimientosFiltrados.push(...pagina.movimientos)
            assert(++paginas < 10)
          }
          assert(paginas > 1)
          assert(movimientosFiltrados.every(x=>x.disponible===x.disponiblePorMovimientos))
          assert.equal(Number(pagina.movimientos.at(-1).saldo),Number(stockVencido.fisico))
          const fechaFutura = new Date(`${hoy}T12:00:00Z`); fechaFutura.setUTCDate(fechaFutura.getUTCDate()+1)
          const sinMovimientos = expect(await api(`inventario/kardex?${filtros}&desde=${fechaFutura.toISOString().slice(0,10)}`),200)
          assert.equal(Number(sinMovimientos.saldoInicial),Number(stockVencido.fisico))
          assert.equal(Number(sinMovimientos.disponibleOperativoActual),Number(stockVencido.cantidad))
          assert.equal(sinMovimientos.movimientos.length,0)
          assert(movimientosFiltrados.some(x=>x.tipoMovimiento==='ajuste_inventario'))
          sql(`UPDATE lineas_ingreso_inventario SET caducidad='${hoy}'::date+10 WHERE id=${derivadaId}`)
          console.log('ERP-03-06: caducidad posterior, físico, consulta, venta, consumo y Kardex histórico verificados.')
        }
        const nuevaRevision = expect(await api(rutaPosicion),200).revision
        const inversaRec = { ...revertir, clave: randomUUID(), revision: nuevaRevision, motivo: 'Revertir recuperación' }
        expect(await api(`inventario/conteos-ajustes/${recuperada.id}/inverso`,'POST',inversaRec),201)
        assert.deepEqual(expect(await api(`inventario/existencias?productoId=${productoReintegro}`),200)[0],antes)
        const devComun = expect(await api('inventario/conteos-ajustes/pendientes?pagina=1&tamano=50'),200).items
          .find(x => x.origen === 'devolucion' && x.origenId === devDanadaId)
        assert(devComun)
        const devPos = expect(await api(`inventario/conteos-ajustes/pendientes/${devComun.ingresoLineaId}`),200)
        const devBaja = { ...solicitud, clave: randomUUID(), revision: devPos.revision,
          ingresoLineaId: devComun.ingresoLineaId, cantidad:'1', motivo:'Baja devolución' }
        expect(await api('inventario/conteos-ajustes/disposiciones','POST',devBaja),201)
        const devActual = expect(await api(`inventario/conteos-ajustes/pendientes/${devComun.ingresoLineaId}`),200)
        const devRec = { ...devBaja, clave: randomUUID(), revision: devActual.revision, accion:'recuperacion', evidencia:'Aptitud devolución' }
        const devRecConfirmada = expect(await api('inventario/conteos-ajustes/disposiciones','POST',devRec),201)
        const devDerivada = expect(await api(`inventario/conteos-ajustes/${devRecConfirmada.id}`),200).lineas[0].ingresoDerivadoLineaId
        expect(await api('inventario/salidas-internas','POST',{clave:randomUUID(),equipo:'Equipo de prueba',ordenTrabajo:'OT-0306',
          motivo:'Uso sintético',responsable:'Operador',lineas:[{ingresoLineaId:devDerivada,cantidad:'1'}]}),201)
        const devTrasUso = expect(await api(`inventario/conteos-ajustes/pendientes/${devComun.ingresoLineaId}`),200)
        assert.equal(expect(await api(`inventario/conteos-ajustes/${devRecConfirmada.id}/inverso`,'POST',{
          ...revertir,clave:randomUUID(),revision:devTrasUso.revision }),409).codigo,'DISPOSICION_REVISION')
        const competir = { ...devBaja, clave:randomUUID(), revision:devTrasUso.revision, cantidad:'0.6' }
        const bajasConcurrentes = await Promise.all([api('inventario/conteos-ajustes/disposiciones','POST',competir),
          api('inventario/conteos-ajustes/disposiciones','POST',{...competir,clave:randomUUID()})])
        assert.deepEqual(bajasConcurrentes.map(x=>x.status).sort(),[201,409],JSON.stringify(bajasConcurrentes))
        if (process.env.ERP0306_CONTEO === '1') {
          sql(`INSERT INTO lineas_ingreso_inventario(empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,lote,caducidad,unidad)
            SELECT empresa_id,ingreso_id,producto_id,bodega_id,estante_id,'LOTE',6,0.98765432,lote,caducidad,unidad
            FROM lineas_ingreso_inventario WHERE id=${origenReintegro}`)
          const rutaConteo = `inventario/conteos-ajustes/estantes/${estanteId}`
          const vista = expect(await api(rutaConteo),200)
          expect(await api(rutaConteo,'GET',undefined,'compras-b'),404)
          expect(await api(rutaConteo,'GET',undefined,'compras-revisor'),403)
          const lineaA = vista.lineas.find(x => x.productoId === productoReintegro)
          const lineaB = vista.lineas.find(x => x.productoId === producto)
          assert(lineaA && lineaB && Number(lineaB.fisico) > 0)
          assert.equal(Number(lineaA.fisico),10)
          assert(lineaA.origenes.some(x=>x.costoUnitario==='0.12345678') && lineaA.origenes.some(x=>x.costoUnitario==='0.98765432'))
          const conteo = { clave: randomUUID(), revision: vista.revision, estanteId, motivo:'Conteo de prueba', responsable:'Operador',
            lineas:[{productoId:lineaA.productoId,unidad:lineaA.unidad,contado:null,origenes:[]},
              {productoId:lineaB.productoId,unidad:lineaB.unidad,contado:'0',origenes:[]},
              ...(process.env.ERP0306_SOBRANTE_NUEVO === '1' ? [{productoId:nuevo.id,unidad:'1',contado:'2',origenes:[]}] : [])] }
          const kardexAntesConteo = expect(await api(`inventario/kardex?productoId=${producto}`),200)
          expect(await api('inventario/conteos-ajustes/conteos','POST',conteo,'compras-revisor'),403)
          const intentosConteo = await Promise.all([api('inventario/conteos-ajustes/conteos','POST',conteo),api('inventario/conteos-ajustes/conteos','POST',conteo)])
          assert.deepEqual(intentosConteo.map(x=>x.status).sort(),[200,201],JSON.stringify(intentosConteo))
          const confirmado = intentosConteo[0].data
          assert.equal(intentosConteo[1].data.id,confirmado.id)
          const resultados = expect(await api(`inventario/conteos-ajustes/${confirmado.id}`),200).conteos
          assert.equal(resultados.find(x=>x.productoId===lineaA.productoId).estado,'sin_contar')
          if (process.env.ERP0306_DIFERENCIA === '1') assert.equal(resultados.find(x=>x.productoId===lineaA.productoId).diferencia,null)
          assert.equal(resultados.find(x=>x.productoId===lineaB.productoId).estado,'por_conciliar')
          assert.equal(resultados.find(x=>x.productoId===lineaB.productoId).contado,'0')
          if (process.env.ERP0306_SOBRANTE_NUEVO === '1') {
            assert.equal(resultados.find(x=>x.productoId===nuevo.id).estado,'por_conciliar')
            assert.equal(resultados.find(x=>x.productoId===nuevo.id).fisicoReferencia,'0')
            if (process.env.ERP0306_DIFERENCIA === '1') assert.equal(resultados.find(x=>x.productoId===nuevo.id).diferencia,'2')
            assert(expect(await api(`inventario/conteos-ajustes?pagina=1&tamano=20&tipo=conteo&productoId=${nuevo.id}`),200).items.some(x=>x.id===confirmado.id))
          }
          if (process.env.ERP0306_ROLLBACK === '1') {
            const revisionRollback = expect(await api(rutaConteo),200).revision
            const cantidadOperaciones = sql(`SELECT count(*) FROM operaciones_inventario WHERE empresa_id=${empresa}`)
            const erroneo = { ...conteo, clave:randomUUID(),revision:revisionRollback,
              lineas:[{productoId:lineaA.productoId,unidad:lineaA.unidad,contado:null,origenes:[]},
                {productoId:lineaB.productoId,unidad:lineaB.unidad,contado:'0',origenes:[{ingresoLineaId:999999999,cantidad:'1'}]}] }
            expect(await api('inventario/conteos-ajustes/conteos','POST',erroneo),400)
            assert.equal(sql(`SELECT count(*) FROM operaciones_inventario WHERE empresa_id=${empresa}`),cantidadOperaciones)
          }
          assert.deepEqual(expect(await api(`inventario/kardex?productoId=${producto}`),200),kardexAntesConteo)
          const parcialVista = expect(await api(rutaConteo),200)
          const parcialLinea = parcialVista.lineas.find(x=>x.productoId===productoReintegro)
          const parcialOrigen = parcialLinea.origenes.find(x=>!x.pendiente && Number(x.cantidad)>=0.5)
          const parcial = { ...conteo, clave:randomUUID(), revision:parcialVista.revision,
            lineas:[{productoId:parcialLinea.productoId,unidad:parcialLinea.unidad,contado:'9',
              origenes:[{ingresoLineaId:parcialOrigen.ingresoLineaId,cantidad:'0.5'}]}] }
          const kardexAntesParcial = expect(await api(`inventario/kardex?productoId=${productoReintegro}`),200)
          const parcialConfirmado = expect(await api('inventario/conteos-ajustes/conteos','POST',parcial),201)
          assert.equal(expect(await api(`inventario/conteos-ajustes/${parcialConfirmado.id}`),200).conteos[0].estado,'por_conciliar')
          assert.deepEqual(expect(await api(`inventario/kardex?productoId=${productoReintegro}`),200),kardexAntesParcial)
          const vistaVieja = expect(await api(rutaConteo),200)
          const aVieja = vistaVieja.lineas.find(x=>x.productoId===productoReintegro)
          const disponible = aVieja.origenes.find(x=>!x.pendiente && Number(x.cantidad)>=2)
          assert(disponible)
          expect(await api('inventario/salidas-internas','POST',{clave:randomUUID(),equipo:'Equipo',ordenTrabajo:'OT-CONTEO',motivo:'Consumo',
            responsable:'Operador',lineas:[{ingresoLineaId:disponible.ingresoLineaId,cantidad:'2'}]}),201)
          const obsoleto = { ...conteo, clave:randomUUID(), revision:vistaVieja.revision,
            lineas:[{productoId:aVieja.productoId,unidad:aVieja.unidad,contado:'9',origenes:[]}] }
          assert.equal(expect(await api('inventario/conteos-ajustes/conteos','POST',obsoleto),409).codigo,'CONTEO_CAMBIO')
          const actual = expect(await api(rutaConteo),200)
          const aActual = actual.lineas.find(x=>x.productoId===productoReintegro)
          assert.equal(Number(aActual.fisico),8)
          const origenActual = aActual.origenes.find(x=>!x.pendiente && Number(x.cantidad)>=0.1)
          assert(origenActual)
          const ajuste = { ...obsoleto, clave:randomUUID(), revision:actual.revision,
            lineas:[{productoId:aActual.productoId,unidad:aActual.unidad,contado:(Number(aActual.fisico)-0.1).toFixed(4),
              origenes:[{ingresoLineaId:origenActual.ingresoLineaId,cantidad:'0.1'}]}] }
          const ajustado = expect(await api('inventario/conteos-ajustes/conteos','POST',ajuste),201)
          assert.equal(expect(await api(`inventario/conteos-ajustes/${ajustado.id}`),200).conteos[0].estado,'ajustado')
          if (process.env.ERP0306_CONTEO_INVERSO_V2 === '1') {
          const previaInversa = expect(await api(rutaConteo),200)
          const deshacerConteo = { ...revertir, clave:randomUUID(), revision:previaInversa.revision, motivo:'Corrección del conteo' }
          const corregido = expect(await api(`inventario/conteos-ajustes/${ajustado.id}/inverso`,'POST',deshacerConteo),201)
          assert.equal(expect(await api(`inventario/conteos-ajustes/${ajustado.id}/inverso`,'POST',deshacerConteo),200).id,corregido.id)
          const despuesInversa = expect(await api(rutaConteo),200).lineas.find(x=>x.productoId===productoReintegro)
          assert.equal(Number(despuesInversa.fisico),Number(aActual.fisico))
          const antesIdaVuelta = expect(await api(rutaConteo),200)
          const pendienteActual = expect(await api(rutaPosicion),200)
          const bajaIda = { ...solicitud, clave:randomUUID(), revision:pendienteActual.revision, cantidad:'0.1' }
          const movimientoIda = expect(await api('inventario/conteos-ajustes/disposiciones','POST',bajaIda),201)
          const pendienteTrasIda = expect(await api(rutaPosicion),200)
          expect(await api(`inventario/conteos-ajustes/${movimientoIda.id}/inverso`,'POST',{
            ...revertir,clave:randomUUID(),revision:pendienteTrasIda.revision }),201)
          const trasIdaVuelta = expect(await api(rutaConteo),200)
          assert.equal(Number(trasIdaVuelta.lineas.find(x=>x.productoId===productoReintegro).fisico),Number(despuesInversa.fisico))
          assert.equal(expect(await api('inventario/conteos-ajustes/conteos','POST',{
            ...ajuste,clave:randomUUID(),revision:antesIdaVuelta.revision }),409).codigo,'CONTEO_CAMBIO')
          for (let iteracion=0; iteracion<5; iteracion++) {
            const revisionBaja = expect(await api(rutaPosicion),200).revision
            const bajaPagina = expect(await api('inventario/conteos-ajustes/disposiciones','POST',{
              ...solicitud,clave:randomUUID(),revision:revisionBaja,cantidad:'0.1' }),201)
            const revisionInversa = expect(await api(rutaPosicion),200).revision
            expect(await api(`inventario/conteos-ajustes/${bajaPagina.id}/inverso`,'POST',{
              ...revertir,clave:randomUUID(),revision:revisionInversa }),201)
          }
          let paginaKardex = expect(await api(`inventario/kardex?productoId=${productoReintegro}&porPagina=10`),200)
          const primeraPagina = paginaKardex
          let numeroPaginas = 1
          while (paginaKardex.siguiente != null) {
            paginaKardex = expect(await api(`inventario/kardex?productoId=${productoReintegro}&porPagina=10&despuesDe=${paginaKardex.siguiente}`),200)
            assert(++numeroPaginas < 10)
          }
          assert(numeroPaginas > 1)
          const saldoFinal = expect(await api(`inventario/existencias?productoId=${productoReintegro}`),200)[0]
          assert.equal(Number(primeraPagina.saldoCierre),Number(saldoFinal.fisico))
          assert.equal(Number(paginaKardex.movimientos.at(-1).saldo),Number(saldoFinal.fisico))
          assert.equal(Number(paginaKardex.movimientos.at(-1).pendienteDisposicion),Number(saldoFinal.pendienteDisposicion))
          const manana = new Date(`${hoy}T12:00:00Z`); manana.setUTCDate(manana.getUTCDate()+1)
          const historico = expect(await api(`inventario/kardex?productoId=${productoReintegro}&desde=${manana.toISOString().slice(0,10)}`),200)
          assert.equal(Number(historico.saldoInicial),Number(saldoFinal.fisico))
          if (process.env.ERP0306_HISTORICO === '1') {
            sql(`UPDATE ventas_presupuesto SET seguimiento_despacho=false WHERE id=${infoReintegro.ventaId}`)
            const sinSeguimiento = expect(await api(rutaConteo),200)
            assert(sinSeguimiento.noEntregados.some(x=>x.ventaId===infoReintegro.ventaId && x.seguimiento===false && x.cantidad===null))
            const filaHistorica = sinSeguimiento.lineas.find(x=>x.productoId===productoReintegro)
            const origenIdentificado = filaHistorica.origenes.find(x=>!x.pendiente && Number(x.cantidad)>=0.1)
            const sinTrazabilidad = { ...ajuste,clave:randomUUID(),revision:sinSeguimiento.revision,
              lineas:[{productoId:filaHistorica.productoId,unidad:filaHistorica.unidad,contado:(Number(filaHistorica.fisico)-0.1).toFixed(4),
                origenes:[{ingresoLineaId:origenIdentificado.ingresoLineaId,cantidad:'0.1'}]}] }
            const antesHistorico = expect(await api(`inventario/kardex?productoId=${productoReintegro}`),200)
            const resultadoHistorico = expect(await api('inventario/conteos-ajustes/conteos','POST',sinTrazabilidad),201)
            assert.equal(expect(await api(`inventario/conteos-ajustes/${resultadoHistorico.id}`),200).conteos[0].estado,'por_conciliar')
            assert.deepEqual(expect(await api(`inventario/kardex?productoId=${productoReintegro}`),200),antesHistorico)
          }
          }
          console.log('ERP-03-06: blanco, cero, por conciliar, revisión obsoleta y faltante identificado por API.')
        }
        if (process.env.ERP0306_CASOS === '1') {
          const serieCaso = await prepararOrigenReintegro('SERIE',190)
          const ingresoSerie = expect(await api(serieCaso.ruta,'POST',{clave:randomUUID(),revision:serieCaso.detalle.revision,
            verificacionFisica:true,motivo:'Serie dañada',referenciaVerificacion:'Revisión física',
            lineas:[{descargoId:serieCaso.descargoId,cantidad:'1',estanteId,condicion:'danada'}]}),201)
          const pendienteSerie = expect(await api('inventario/reintegros/pendientes?pagina=1&tamano=50'),200).items.find(x=>x.ingresoLineaId && x.descargoId===serieCaso.descargoId)
          assert(pendienteSerie && ingresoSerie.ingresoId)
          const posicionSerie = expect(await api(`inventario/conteos-ajustes/pendientes/${pendienteSerie.ingresoLineaId}`),200)
          const capturaSerieRec = { ...recuperar, clave:randomUUID(), revision:posicionSerie.revision,
            ingresoLineaId:pendienteSerie.ingresoLineaId, cantidad:'0.5' }
          assert.equal(expect(await api('inventario/conteos-ajustes/disposiciones','POST',capturaSerieRec),409).codigo,'DISPOSICION_SALDO')
          const serieRec = expect(await api('inventario/conteos-ajustes/disposiciones','POST',{
            ...capturaSerieRec,clave:randomUUID(),cantidad:'1' }),201)
          assert(serieRec.id)
          const vencidoCaso = await prepararOrigenReintegro('LOTE',191)
          sql(`UPDATE lineas_ingreso_inventario SET caducidad='${hoy}'::date-1 WHERE id=${vencidoCaso.origenId}`)
          expect(await api(vencidoCaso.ruta,'POST',{clave:randomUUID(),revision:vencidoCaso.detalle.revision,
            verificacionFisica:true,motivo:'Lote vencido',referenciaVerificacion:'Revisión física',
            lineas:[{descargoId:vencidoCaso.descargoId,cantidad:'1',estanteId,condicion:'vencida'}]}),201)
          const pendienteVencido = expect(await api('inventario/reintegros/pendientes?pagina=1&tamano=50'),200).items.find(x=>x.descargoId===vencidoCaso.descargoId)
          const posicionVencida = expect(await api(`inventario/conteos-ajustes/pendientes/${pendienteVencido.ingresoLineaId}`),200)
          const capturaVencida = { ...recuperar, clave:randomUUID(), revision:posicionVencida.revision,
            ingresoLineaId:pendienteVencido.ingresoLineaId, cantidad:'1' }
          assert.equal(expect(await api('inventario/conteos-ajustes/disposiciones','POST',capturaVencida),409).codigo,'DISPOSICION_VENCIDA')
          const stockPendienteVencido = expect(await api(`inventario/existencias?productoId=${vencidoCaso.productoId}`),200)[0]
          assert.equal(Number(stockPendienteVencido.fisico),1)
          assert.equal(Number(stockPendienteVencido.pendienteDisposicion),1)
          assert.equal(Number(stockPendienteVencido.cantidad),0)
          assert(!expect(await api('inventario/salidas-internas/origenes'),200).some(x=>x.productoId===vencidoCaso.productoId))
          expect(await api('inventario/conteos-ajustes/disposiciones','POST',{...capturaVencida,clave:randomUUID(),accion:'baja'}),201)
          console.log('ERP-03-06: serie completa y lote vencido no disponible, mediante API.')
        }
        console.log('ERP-03-06: recuperación con posición derivada, PEPS y reverso por API.')
      }
    }
    assert.deepEqual(expect(await api(`dte/${ventaReintegro.documentoId}/cobros/resumen`),200),fiscalReintegro)
    console.log('ERP-03-06: baja real, revisión, reintento, Kardex, saldo y permisos.')
    process.exit(0)
  }
  if (process.env.ERP0306_PENDIENTES === '1') {
    const comunes = expect(await api('inventario/conteos-ajustes/pendientes?pagina=1&tamano=50'),200)
    assert(comunes.items.some(x => x.origen === 'devolucion' && x.origenId === devDanadaId))
    assert(comunes.items.some(x => x.origen === 'reintegro' && x.origenId === pendientesAcceso[0].reintegroId))
    assert.equal(expect(await api('inventario/conteos-ajustes/pendientes?pagina=1&tamano=50','GET',undefined,'compras-b'),200).items.some(x => x.origenId === pendientesAcceso[0].reintegroId && x.origen === 'reintegro'),false)
    expect(await api('inventario/conteos-ajustes/pendientes','GET',undefined,'compras-revisor'),403)
    if (process.env.ERP0306_SALDO === '1') {
      const lineaId = pendientesAcceso[0].ingresoLineaId
      const consultar = async () => expect(await api(`inventario/existencias?productoId=${productoReintegro}`),200)[0]
      const antesSaldo = await consultar()
      const movimientoId = Number(sql(`INSERT INTO operaciones_inventario(empresa_id,clave,huella,tipo,motivo,responsable,actor_id,fecha,confirmado_en_utc)
        VALUES(${empresa},gen_random_uuid(),'TEST','baja','Prueba sintética','Responsable','compras-a','${hoy}',now()) RETURNING id`))
      sql(`INSERT INTO operacion_inventario_lineas(empresa_id,operacion_id,ingreso_linea_id,cantidad) VALUES(${empresa},${movimientoId},${lineaId},0.4000)`)
      const despuesSaldo = await consultar()
      assert.equal(Number(despuesSaldo.fisico), Number(antesSaldo.fisico) - 0.4)
      assert.equal(Number(despuesSaldo.pendienteDisposicion), Number(antesSaldo.pendienteDisposicion) - 0.4)
      const pendienteParcial = expect(await api('inventario/conteos-ajustes/pendientes?pagina=1&tamano=50'),200).items.find(x => x.ingresoLineaId === lineaId)
      assert.equal(Number(pendienteParcial.pendiente), 0.6)
      const inversa = Number(sql(`INSERT INTO operaciones_inventario(empresa_id,clave,huella,tipo,motivo,responsable,actor_id,fecha,confirmado_en_utc,inversa_de_id)
        VALUES(${empresa},gen_random_uuid(),'TEST2','inverso','Prueba sintética','Responsable','compras-a','${hoy}',now(),${movimientoId}) RETURNING id`))
      sql(`INSERT INTO operacion_inventario_lineas(empresa_id,operacion_id,ingreso_linea_id,cantidad) VALUES(${empresa},${inversa},${lineaId},0.4000)`)
      assert.deepEqual(await consultar(), antesSaldo)
      console.log('ERP-03-06: proyección de saldo con movimientos sintéticos de baja e inverso.')
    }
    console.log('ERP-03-06: consulta común de pendientes de devolución y reintegro, aislamiento y permisos.')
  }
  assert.equal(pendientesAcceso[0].ventaId,infoReintegro.ventaId)
  assert.equal(expect(await api('inventario/reintegros/pendientes','GET',undefined,'compras-b'),200).items.some(x=>x.descargoId===descargoReintegro),false)
  expect(await api('inventario/reintegros/pendientes','GET',undefined,'compras-revisor'),403)
  if (process.env.ERP0703_ACCESOS === '1') {
    if (process.env.ERP0703_RESUMEN === '1') {
      const importado = structuredClone(f)
      importado.identificacion.codigoGeneracion = randomUUID().toUpperCase()
      importado.identificacion.numeroControl = 'DTE-01-M001P001-000000098765431'
      const registro = expect(await api('dte', 'POST', { documento: importado, condicionPago: 'CONTADO' }), 201)
      assert.equal(expect(await api(`dte/${registro.id}`), 200).ventaId, null)
      assert.equal(expect(await api(`dte/${registro.id}/cobros/resumen`), 200).ventaId, null)
      assert.equal(expect(await api(`dte?numeroControl=${encodeURIComponent(importado.identificacion.numeroControl)}`), 200).items[0].ventaId, null)
    }
    console.log('ERP-07-03 accesos: venta real en DTE/listado y reintegro, importado null, permiso y aislamiento.')
    process.exit(0)
  }
  const origenesReintegro = expect(await api('inventario/salidas-internas/origenes'),200)
  assert(origenesReintegro.some(x=>x.ingresoId===reintegroDos.ingresoId && Number(x.disponible)===2 && x.fechaRecepcion===hoy))
  assert.deepEqual(expect(await api(`dte/${ventaReintegro.documentoId}/cobros/resumen`),200),fiscalReintegro)
  console.log('ERP-07-03: 5 descargadas, 2 entregadas, 1 devuelta y reintegros 2+1 sin duplicación.')
  async function prepararOrigenReintegro(control, numero, competir = false) {
    const productoId = Number(sql(`INSERT INTO productos(empresa_id,codigo,nombre,tipo_item_codigo,tipo_control_inventario,unidad_codigo)
      VALUES(${empresa},'REI-${numero}','Pieza reintegro','1','${control}','59') RETURNING id`))
    const datos = control === 'SERIE' ? "NULL,NULL,'SERIE-0703'" : `'VENCE-0703','${hoy}'::date+10,NULL`
    const origenId = Number(sql(`INSERT INTO lineas_ingreso_inventario(empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,lote,caducidad,serie,unidad)
      SELECT empresa_id,ingreso_id,${productoId},bodega_id,estante_id,'${control}',1,0.12345678,${datos},'59'
      FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
    const p = presupuesto('01',numero,productoId,origenId,1); p.fiscal.selloRecibido = 'Z'.repeat(37) + String(numero).padStart(3,'0')
    const v = expect(await api(p.ruta,'POST',{...p.captura,modo:'completo',datosFiscales:p.fiscal}),201)
    const d = expect(await api(rutaDespacho(v)),200)
    const originalDte = expect(await api(`dte/${v.documentoId}/json`),200)
    const evento = structuredClone(eventoInvalidacion)
    evento.identificacion.codigoGeneracion = randomUUID().toUpperCase()
    Object.assign(evento.documento,{tipoDte:'01',codigoGeneracion:originalDte.identificacion.codigoGeneracion,
      numeroControl:originalDte.identificacion.numeroControl,selloRecibido:p.fiscal.selloRecibido,fecEmi:hoy})
    evento.emisor.nit = originalDte.emisor.nit
    const rutaEvento = `dte/${v.documentoId}/invalidacion`
    const captura = {contenidoJson:JSON.stringify(evento),selloRecibido:`EVENTO-${numero}`,verificacion:evidenciaEvento.verificacion}
    const revision = expect(await api(`${rutaEvento}/previsualizar`,'POST',captura),200)
    const confirmarEvento = {...captura,revision:revision.revision,clave:randomUUID()}
    if (competir) {
      const carrera = await Promise.all([api(rutaEvento,'POST',confirmarEvento),api(rutaDespacho(v),'POST',{
        clave:randomUUID(),revision:0,lineas:[{descargoId:d.lineas[0].origenes[0].descargoId,cantidad:'1'}]})])
      assert.equal(carrera[0].status,200,JSON.stringify(carrera))
      assert([201,409].includes(carrera[1].status),JSON.stringify(carrera))
      if (carrera[1].status===409) assert.equal(carrera[1].data.codigo,'DTE_INVALIDADO')
      assert.equal(expect(await api(rutaDespacho(v),'POST',{clave:randomUUID(),revision:1,
        lineas:[{descargoId:d.lineas[0].origenes[0].descargoId,cantidad:'1'}]}),409).codigo,'DTE_INVALIDADO')
      console.log(`ERP-07-03: carrera invalidación/despacho: invalidación ${carrera[0].status}, despacho ${carrera[1].status}.`)
    } else expect(await api(rutaEvento,'POST',confirmarEvento),200)
    const ruta = `inventario/despachos/${d.ventaId}/reintegros`
    const detalle = expect(await api(ruta),200)
    return {productoId,origenId,ruta,detalle,descargoId:detalle.lineas[0].descargoId}
  }
  const seriado = await prepararOrigenReintegro('SERIE',190)
  const duplicada = Number(sql(`INSERT INTO lineas_ingreso_inventario(empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,serie,unidad,es_devolucion_cliente,fecha_ingreso_original,pendiente_disposicion)
    SELECT empresa_id,ingreso_id,producto_id,bodega_id,estante_id,'SERIE',1,costo_unitario,serie,unidad,true,'${hoy}',true
    FROM lineas_ingreso_inventario WHERE id=${seriado.origenId} RETURNING id`))
  const capturaSerie = {clave:randomUUID(),revision:seriado.detalle.revision,verificacionFisica:true,motivo:'Conteo',referenciaVerificacion:'Serie física',
    lineas:[{descargoId:seriado.descargoId,cantidad:'1',estanteId,condicion:'apta'}]}
  assert.equal(expect(await api(seriado.ruta,'POST',capturaSerie),409).codigo,'REINTEGRO_SERIE_DUPLICADA')
  sql(`DELETE FROM lineas_ingreso_inventario WHERE id=${duplicada}`)
  expect(await api(seriado.ruta,'POST',capturaSerie),201)
  const loteVencido = await prepararOrigenReintegro('LOTE',191)
  sql(`UPDATE lineas_ingreso_inventario SET caducidad='${hoy}'::date-1 WHERE id=${loteVencido.origenId}`)
  const capturaVencida = {clave:randomUUID(),revision:loteVencido.detalle.revision,verificacionFisica:true,motivo:'Conteo',referenciaVerificacion:'Lote físico',
    lineas:[{descargoId:loteVencido.descargoId,cantidad:'1',estanteId,condicion:'apta'}]}
  expect(await api(loteVencido.ruta,'POST',capturaVencida),400)
  expect(await api(loteVencido.ruta,'POST',{...capturaVencida,lineas:[{...capturaVencida.lineas[0],condicion:'vencida'}]}),201)
  const stockVencido = expect(await api(`inventario/existencias?productoId=${loteVencido.productoId}`),200)
  assert.equal(stockVencido[0].fisico,'1'); assert.equal(stockVencido[0].cantidad,0); assert.equal(stockVencido[0].pendienteDisposicion,'1')
  await prepararOrigenReintegro('LOTE',192,true)
  console.log('ERP-07-03: serie ya física bloqueada y lote vencido pendiente de disposición.')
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


// ERP-07-01: casos independientes después de las regresiones que cuentan cobros y descargos.
const producto0701 = Number(sql(`INSERT INTO productos(empresa_id,codigo,nombre,tipo_item_codigo,tipo_control_inventario,unidad_codigo)
  VALUES(${empresa},'ERP0701','Pieza identidad','1','LOTE','59') RETURNING id`))
const origen0701 = Number(sql(`INSERT INTO lineas_ingreso_inventario(empresa_id,ingreso_id,producto_id,bodega_id,estante_id,control,cantidad,costo_unitario,lote,caducidad,unidad)
  SELECT empresa_id,ingreso_id,${producto0701},bodega_id,estante_id,'LOTE',20,2,'ERP0701','${hoy}'::date+20,'59'
  FROM lineas_ingreso_inventario WHERE id=${origen} RETURNING id`))
const presupuestos0701 = [101,102,103,104,105,106,107,108,109,110].map(n => presupuesto('01', n, producto0701, origen0701))
function cliente0701(p, numero) {
  const identificacion = `70000000000${numero}`
  const id = Number(sql(`INSERT INTO clientes(nombre,tipo_documento,numero_documento,identificacion_normalizada,nrc,nrc_normalizado,
    actividad,departamento,municipio,distrito,complemento,telefono,correo,activo,creado_por,actualizado_por,created_at,updated_at,empresa_id)
    SELECT 'Cliente ERP0701','36','${identificacion}','${identificacion}',NULL,NULL,actividad,departamento,municipio,distrito,
    complemento,telefono,correo,true,'compras-a','compras-a',now(),now(),empresa_id FROM clientes WHERE id=${clienteId} RETURNING id`))
  sql(`UPDATE presupuestos SET cliente_id=${id} WHERE id=${p.id}`)
  return identificacion
}
function importacion0701(p, identificacion) {
  const fiscal = structuredClone(f)
  fiscal.identificacion.codigoGeneracion = p.fiscal.codigoGeneracion
  fiscal.identificacion.numeroControl = p.fiscal.numeroControl
  fiscal.receptor.numDocumento = identificacion
  return { documento: fiscal, condicionPago: 'CONTADO' }
}
const [pa,pb,pc,pd,pe,pf,pg,ph,pi,pj] = presupuestos0701
const [ia,ib,ic,id0701] = [pa,pb,pc,pd].map((p,i) => cliente0701(p, 101+i))
sql(`UPDATE presupuestos SET cliente_id=(SELECT cliente_id FROM presupuestos WHERE id=${pb.id}) WHERE id=${pe.id}`)
const pendiente0701 = expect(await api(pa.ruta,'POST',pa.captura),201)
const snapshot0701 = sql(`SELECT (SELECT count(*) FROM documentos WHERE empresa_id=${empresa}) || '|' ||
  (SELECT count(*) FROM descargos_venta WHERE empresa_id=${empresa})`)
const kardex0701 = expect(await api(`inventario/kardex?productoId=${producto0701}`),200)
assert.equal(expect(await api('dte','POST',importacion0701(pa,ia)),409).codigo,'POSIBLE_VENTA_PENDIENTE')
assert.equal(sql(`SELECT (SELECT count(*) FROM documentos WHERE empresa_id=${empresa}) || '|' ||
  (SELECT count(*) FROM descargos_venta WHERE empresa_id=${empresa})`),snapshot0701)
assert.deepEqual(expect(await api(`inventario/kardex?productoId=${producto0701}`),200),kardex0701)
expect(await api(`dte/${pendiente0701.documentoId}/cobros/resumen`,'GET',undefined,'compras-b'),404)
const resumen0701 = expect(await api(`dte/${pendiente0701.documentoId}/cobros/resumen`),200)
const cobro0701 = expect(await api(`dte/${pendiente0701.documentoId}/cobros`,'POST',{
  revision: resumen0701.revision, clave: randomUUID(), formaPagoId, importe: 2,
  fecha: new Date().toISOString(), zonaHoraria: 'UTC' }),200)
const antes0701 = cobro0701.resumen
assert.equal(antes0701.saldo, 9.3)
const cierre0701 = {clave: randomUUID(), revisionFiscal: 0, datosFiscales: pa.fiscal}
const completa0701 = expect(await api(`dte/${pendiente0701.documentoId}/datos-fiscales`,'PUT',cierre0701),200)
assert.equal(completa0701.documentoId, pendiente0701.documentoId)
assert.deepEqual(expect(await api(`dte/${pendiente0701.documentoId}/datos-fiscales`,'PUT',cierre0701),200),completa0701)
assert.deepEqual(expect(await api(`inventario/kardex?productoId=${producto0701}`),200),kardex0701)
const despues0701 = expect(await api(`dte/${pendiente0701.documentoId}/cobros/resumen`),200)
assert.equal(despues0701.saldo, antes0701.saldo)
assert.equal(despues0701.totalCobrado, 2)
assert.equal(expect(await api('dte','POST',importacion0701(pb,ib)),201).estado,'Validado')
assert.equal(expect(await api(pb.ruta,'POST',pb.captura),409).codigo,'POSIBLE_DTE_EXISTENTE')
const ayer = sql("SELECT ((now() AT TIME ZONE 'America/El_Salvador')::date - 1)::text")
expect(await api(pe.ruta,'POST',{...pe.captura,fechaEmision: ayer}),201)
for (const [p,identidad,invertir] of [[pc,ic,false],[pd,id0701,true]]) {
  const solicitudes = [() => api(p.ruta,'POST',p.captura),() => api('dte','POST',importacion0701(p,identidad))]
  if (invertir) solicitudes.reverse()
  const resultados0701 = await Promise.all(solicitudes.map(s => s()))
  assert.deepEqual(resultados0701.map(r => r.status).sort(),[201,409],JSON.stringify(resultados0701))
}
console.log('ERP-07-01: ambos órdenes, carreras, operación distinta y abono preservado al completar.')

if (process.env.ANTICIPO_CXC_PRUEBA === '1') {
  const doc = Number(sql(`SELECT documento_id FROM ventas_presupuesto WHERE presupuesto_id=${bajoPedido.id}`))
  const resumen = () => api(`dte/${doc}/cobros/resumen`)
  const inicial = expect(await resumen(),200)
  assert.equal(inicial.anticipo.estado,'disponible')
  const solicitud = { clave: randomUUID(), revision: inicial.revision, anticipoId: inicial.anticipo.id,
    revisionAnticipo: inicial.anticipo.revision }
  expect(await api(`dte/${doc}/cobros/anticipo`,'POST',solicitud,'compras-b'),404)
  expect(await api(`dte/${doc}/cobros/anticipo`,'POST',solicitud,'compras-revisor'),403)
  const respuestas = await Promise.all([api(`dte/${doc}/cobros/anticipo`,'POST',solicitud),api(`dte/${doc}/cobros/anticipo`,'POST',solicitud)])
  assert.deepEqual(respuestas.map(r => r.status),[200,200],JSON.stringify(respuestas))
  const aplicado = expect(await resumen(),200)
  assert.equal(aplicado.saldo,inicial.saldo-2)
  assert.equal(aplicado.anticipo.estado,'aplicado')
  const cobroId = aplicado.anticipo.cobroId
  const retiro = {clave: randomUUID(),revision: aplicado.revision,anticipoId: inicial.anticipo.id,motivo:'Corrección sintética'}
  expect(await api(`dte/${doc}/cobros/anticipo/retiro`,'POST',retiro),200)
  const retirado = expect(await resumen(),200)
  assert.equal(retirado.saldo,inicial.saldo)
  const reactivar = {...solicitud,clave:randomUUID(),revision:retirado.revision}
  expect(await api(`dte/${doc}/cobros/anticipo`,'POST',reactivar),200)
  const final = expect(await resumen(),200)
  assert.equal(final.anticipo.cobroId,cobroId)
  assert.equal(final.saldo,aplicado.saldo)
  assert.equal(sql(`SELECT count(*) FROM cobros_documentos WHERE anticipo_id=${inicial.anticipo.id}`),'1')
  cliente0701(pf,106)
  sql(`INSERT INTO presupuesto_eventos(empresa_id,presupuesto_id,clave,accion,actor_id,fecha)
    VALUES (${empresa},${pf.id},gen_random_uuid(),'aprobar','compras-revisor',now())`)
  expect(await api(`presupuestos/${pf.id}/anticipo`,'POST',{
    clave:randomUUID(),fechaPago:hoy,importe:'2.00',formaPagoId,referencia:'HISTORICO-ERP0702' }),201)
  const historica = expect(await api(pf.ruta,'POST',pf.captura),201)
  const ruta = `dte/${historica.documentoId}/cobros`
  const consulta = () => api(`${ruta}/resumen`)
  const h0 = expect(await consulta(),200)
  const registrado = expect(await api(ruta,'POST',{clave:randomUUID(),revision:h0.revision,formaPagoId,
    importe:2,fecha:new Date().toISOString(),zonaHoraria:'UTC',referencia:'HISTORICO-ERP0702'}),200)
  const h1 = expect(await consulta(),200)
  assert.equal(h1.anticipo.estado,'por_conciliar')
  const aplicarH = {clave:randomUUID(),revision:h1.revision,anticipoId:h1.anticipo.id,revisionAnticipo:h1.anticipo.revision}
  assert.equal(expect(await api(`${ruta}/anticipo`,'POST',aplicarH),409).codigo,'ANTICIPO_POR_CONCILIAR')
  const vinculo = {...aplicarH,clave:randomUUID(),cobroId:registrado.cobroId,evidencia:'Constancia sintética de pago',motivo:'Conciliación documentada'}
  expect(await api(`${ruta}/anticipo/vinculo-historico`,'POST',{...vinculo,evidencia:' '}),400)
  const cobroAntes = sql(`SELECT id || '|' || importe || '|' || fecha_utc FROM cobros_documentos WHERE id=${registrado.cobroId}`)
  const vinculos = await Promise.all([api(`${ruta}/anticipo/vinculo-historico`,'POST',vinculo),api(`${ruta}/anticipo/vinculo-historico`,'POST',vinculo)])
  assert.deepEqual(vinculos.map(r=>r.status),[200,200],JSON.stringify(vinculos))
  assert.equal(sql(`SELECT id || '|' || importe || '|' || fecha_utc FROM cobros_documentos WHERE id=${registrado.cobroId}`),cobroAntes)
  assert.equal(sql(`SELECT count(*) FROM cobros_documentos WHERE anticipo_id=${h1.anticipo.id}`),'1')
  const h2 = expect(await consulta(),200)
  assert.equal(h2.saldo,h1.saldo)
  assert.equal(h2.anticipo.cobroId,registrado.cobroId)
  expect(await api(`${ruta}/anticipo/correccion-vinculo`,'POST',{
    clave:randomUUID(),revision:h2.revision,anticipoId:h2.anticipo.id,motivo:'Vínculo incorrecto' }),200)
  const h3 = expect(await consulta(),200)
  assert.equal(h3.saldo,h1.saldo)
  assert.equal(h3.anticipo.estado,'por_conciliar')
  assert.equal(expect(await api(`${ruta}/anticipo`,'POST',{...aplicarH,clave:randomUUID(),revision:h3.revision,justificacion:'Pago distinto'}),409).codigo,'ANTICIPO_POR_CONCILIAR')
  const editar = {clave:randomUUID(),revision:h3.revision,formaPagoId,importe:'1.50',fecha:new Date().toISOString(),zonaHoraria:'UTC',referencia:'HISTORICO-ERP0702'}
  expect(await api(`${ruta}/${registrado.cobroId}`,'PUT',editar),400)
  expect(await api(`${ruta}/${registrado.cobroId}`,'PUT',{...editar,motivo:'Corregir monto',importe:'1.001'}),400)
  expect(await api(`${ruta}/${registrado.cobroId}`,'PUT',{...editar,motivo:'Corregir monto'}),200)
  assert.equal(expect(await consulta(),200).saldo,h1.saldo+0.5)
  cliente0701(pg,107)
  sql(`UPDATE presupuestos SET subtotal=88.50,iva=11.50 WHERE id=${pg.id};
    UPDATE presupuesto_lineas SET subtotal=44.25,iva=5.75,precio_unitario=44.25 WHERE id=${pg.lineaId};`)
  const segundaLinea = Number(sql(`INSERT INTO presupuesto_lineas(empresa_id,presupuesto_id,posicion,producto_id,codigo,nombre,tipo_item_codigo,
    cantidad,precio_unitario,comentario,subtotal,iva,unidad_codigo) VALUES(${empresa},${pg.id},3,${producto0701},'ERP0701','Pieza','1',
    1,44.25,'',44.25,5.75,'59') RETURNING id`))
  sql(`INSERT INTO presupuesto_eventos(empresa_id,presupuesto_id,clave,accion,actor_id,fecha)
    VALUES (${empresa},${pg.id},gen_random_uuid(),'aprobar','compras-revisor',now())`)
  expect(await api(`presupuestos/${pg.id}/anticipo`,'POST',{clave:randomUUID(),fechaPago:hoy,
    importe:'25.20',formaPagoId,referencia:'ERP0702-CIEN'}),201)
  const ventaCien = expect(await api(pg.ruta,'POST',{...pg.captura,descargos:[...pg.captura.descargos,
    {lineaId:segundaLinea,ingresoLineaId:origen0701,cantidad:'1'}]}),201)
  const rutaCien = `dte/${ventaCien.documentoId}/cobros`
  let saldoCien = expect(await api(`${rutaCien}/resumen`),200)
  assert.equal(saldoCien.saldo,100)
  assert.equal(expect(await api(`${rutaCien}/anticipo`,'POST',{clave:randomUUID(),revision:saldoCien.revision,
    anticipoId:inicial.anticipo.id,revisionAnticipo:inicial.anticipo.revision}),409).codigo,'ANTICIPO_NO_ELEGIBLE')
  expect(await api(rutaCien,'POST',{clave:randomUUID(),revision:saldoCien.revision,formaPagoId,
    importe:'1.00000000000000000000000000001',fecha:new Date().toISOString(),zonaHoraria:'UTC'}),400)
  assert.equal(expect(await api(`${rutaCien}/resumen`),200).saldo,100)
  expect(await api(`${rutaCien}/anticipo`,'POST',{clave:randomUUID(),revision:saldoCien.revision,
    anticipoId:saldoCien.anticipo.id,revisionAnticipo:saldoCien.anticipo.revision}),200)
  saldoCien = expect(await api(`${rutaCien}/resumen`),200)
  assert.equal(saldoCien.saldo,74.8)
  const kardexAntesFiscal = expect(await api(`inventario/kardex?productoId=${producto0701}`),200)
  assert.equal(expect(await api(`dte/${ventaCien.documentoId}/datos-fiscales`,'PUT',{
    clave:randomUUID(),revisionFiscal:0,datosFiscales:pg.fiscal }),200).documentoId,ventaCien.documentoId)
  assert.deepEqual(expect(await api(`inventario/kardex?productoId=${producto0701}`),200),kardexAntesFiscal)
  const rutaEntregaCien = rutaDespacho(ventaCien)
  const estadoEntregaCien = expect(await api(rutaEntregaCien),200)
  expect(await api(rutaEntregaCien,'POST',{clave:randomUUID(),revision:estadoEntregaCien.revision,
    lineas:[{descargoId:estadoEntregaCien.lineas[0].origenes[0].descargoId,cantidad:'1'}]}),201)
  assert.equal(expect(await api(`${rutaCien}/resumen`),200).saldo,74.8)
  assert.equal(sql(`SELECT count(*) FROM cobros_documentos WHERE anticipo_id=${saldoCien.anticipo.id}`),'1')
  for (const [importe,esperado] of [[24.8,50],[50,0]]) {
    expect(await api(rutaCien,'POST',{clave:randomUUID(),revision:saldoCien.revision,formaPagoId,importe,
      fecha:new Date().toISOString(),zonaHoraria:'UTC'}),200)
    saldoCien = expect(await api(`${rutaCien}/resumen`),200)
    assert.equal(saldoCien.saldo,esperado)
  }
  assert.equal(expect(await api(rutaCien,'POST',{clave:randomUUID(),revision:saldoCien.revision,formaPagoId,
    importe:1,fecha:new Date().toISOString(),zonaHoraria:'UTC'}),409).codigo,'SALDO_INSUFICIENTE')
  console.log('ERP-07-02: saldo 100 → 74.80 → 50 → 0.')
  cliente0701(ph,108)
  sql(`INSERT INTO presupuesto_eventos(empresa_id,presupuesto_id,clave,accion,actor_id,fecha)
    VALUES (${empresa},${ph.id},gen_random_uuid(),'aprobar','compras-revisor',now())`)
  expect(await api(`presupuestos/${ph.id}/anticipo`,'POST',{clave:randomUUID(),fechaPago:hoy,
    importe:'2.00',formaPagoId,referencia:'ERP0702-CARRERA'}),201)
  const ventaCarrera = expect(await api(ph.ruta,'POST',ph.captura),201)
  const rutaCarrera = `dte/${ventaCarrera.documentoId}/cobros`
  const revisionCarrera = expect(await api(`${rutaCarrera}/resumen`),200)
  const versionAjena = Number(sql(`INSERT INTO presupuestos
    SELECT (jsonb_populate_record(NULL::presupuestos,to_jsonb(p) || jsonb_build_object(
      'id',nextval(pg_get_serial_sequence('presupuestos','id')),'numero_version',2,
      'clave_creacion',gen_random_uuid(),'revision',gen_random_uuid(),'numero_comercial',NULL))).*
    FROM presupuestos p WHERE id=${ph.id} RETURNING id`))
  sql(`UPDATE anticipos_presupuesto SET presupuesto_id=${versionAjena} WHERE id=${revisionCarrera.anticipo.id}`)
  assert.equal(expect(await api(`${rutaCarrera}/anticipo`,'POST',{clave:randomUUID(),revision:revisionCarrera.revision,
    anticipoId:revisionCarrera.anticipo.id,revisionAnticipo:revisionCarrera.anticipo.revision}),409).codigo,'ANTICIPO_NO_ELEGIBLE')
  sql(`UPDATE anticipos_presupuesto SET presupuesto_id=${ph.id} WHERE id=${revisionCarrera.anticipo.id}`)
  const carreraSaldo = await Promise.all([
    api(`${rutaCarrera}/anticipo`,'POST',{clave:randomUUID(),revision:revisionCarrera.revision,
      anticipoId:revisionCarrera.anticipo.id,revisionAnticipo:revisionCarrera.anticipo.revision}),
    api(rutaCarrera,'POST',{clave:randomUUID(),revision:revisionCarrera.revision,formaPagoId,
      importe:10,fecha:new Date().toISOString(),zonaHoraria:'UTC'})
  ])
  assert.deepEqual(carreraSaldo.map(r => r.status).sort(),[200,409],JSON.stringify(carreraSaldo))
  assert(expect(await api(`${rutaCarrera}/resumen`),200).saldo >= 0)
  console.log('ERP-07-02: anticipo y abono compiten sin saldo negativo.')
  cliente0701(pi,109); cliente0701(pj,110)
  sql(`INSERT INTO formas_pago(codigo,nombre,activo,created_at,updated_at) VALUES ('05','Transferencia',true,now(),now())
      ON CONFLICT(codigo) DO UPDATE SET activo=true;
    INSERT INTO instituciones_bancarias(nombre,nombre_normalizado,activo,created_at,updated_at,creado_por,actualizado_por)
      VALUES ('Banco ERP0702','BANCO ERP0702',true,now(),now(),'compras-a','compras-a');
    INSERT INTO presupuesto_eventos(empresa_id,presupuesto_id,clave,accion,actor_id,fecha)
      VALUES (${empresa},${pi.id},gen_random_uuid(),'aprobar','compras-revisor',now()),
             (${empresa},${pj.id},gen_random_uuid(),'aprobar','compras-revisor',now())`)
  const formaTransferencia = Number(sql("SELECT id FROM formas_pago WHERE codigo='05'"))
  const banco = Number(sql("SELECT id FROM instituciones_bancarias WHERE nombre_normalizado='BANCO ERP0702'"))
  const bancaria = () => ({clave:randomUUID(),fechaPago:hoy,importe:'2.00',formaPagoId:formaTransferencia,
    institucionBancariaId:banco,cuentaOrigen:'CUENTA-SINTETICA',referencia:'REFERENCIA-COMPARTIDA-0702'})
  expect(await api(`presupuestos/${pi.id}/anticipo`,'POST',bancaria()),201)
  const segundaBancaria = bancaria()
  const aviso = expect(await api(`presupuestos/${pj.id}/anticipo`,'POST',segundaBancaria),409)
  assert.equal(aviso.codigo,'ANTICIPO_REFERENCIA_COMPARTIDA')
  expect(await api(`presupuestos/${pj.id}/anticipo`,'POST',{...segundaBancaria,
    comprobanteReferenciaCompartida:aviso.referenciaCompartida.comprobante,
    comentarioReferenciaCompartida:'Pagos distintos documentados'}),201)
  for (const oferta of [pi,pj]) {
    const ventaBanco = expect(await api(oferta.ruta,'POST',oferta.captura),201)
    const rutaBanco = `dte/${ventaBanco.documentoId}/cobros`
    const saldoBanco = expect(await api(`${rutaBanco}/resumen`),200)
    expect(await api(`${rutaBanco}/anticipo`,'POST',{clave:randomUUID(),revision:saldoBanco.revision,
      anticipoId:saldoBanco.anticipo.id,revisionAnticipo:saldoBanco.anticipo.revision}),200)
    const aplicadoBanco = expect(await api(`${rutaBanco}/resumen`),200)
    const otroPago = {clave:randomUUID(),revision:aplicadoBanco.revision,formaPagoId:formaTransferencia,
      institucionBancariaId:banco,cuentaOrigen:'CUENTA-SINTETICA',referencia:'REFERENCIA-COMPARTIDA-0702',
      importe:2,fecha:new Date().toISOString(),zonaHoraria:'UTC'}
    assert.equal(expect(await api(rutaBanco,'POST',otroPago),409).codigo,'ANTICIPO_POR_CONCILIAR')
    expect(await api(rutaBanco,'POST',{...otroPago,justificacion:'Pago distinto con comprobante'}),200)
    assert.equal(sql(`SELECT count(*) FROM auditoria_financiera WHERE documento_id=${ventaBanco.documentoId}
      AND operacion='crearCobro' AND despues_json::text LIKE '%Pago distinto con comprobante%'`),'1')
    assert.equal(Math.round(expect(await api(`${rutaBanco}/resumen`),200).saldo*100),Math.round(saldoBanco.saldo*100)-400)
  }
  console.log('ERP-07-02: referencia bancaria compartida, pagos distintos con justificación auditada.')
  console.log('ERP-07-02: aplicar concurrente, permisos, retiro y reactivación de la misma identidad.')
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


