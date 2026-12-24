import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { readFileSync, mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'

const database = 'postgresql://postgres@127.0.0.1:55563/cxc_anticipo_test?sslmode=disable'
assert.equal(process.env.ANTICIPO_DATABASE, database)
assert.equal(process.env.Jwt__Issuer, 'erp-anticipo-local')
const sql = statement => execFileSync(process.env.ANTICIPO_PSQL,
  [database, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', '-'], { input: statement + ';\n', encoding: 'utf8' }).trim()
assert.equal(sql("SELECT host(inet_server_addr()) || '|' || current_database()"), '127.0.0.1|cxc_anticipo_test')

const base = 'http://127.0.0.1:55646'
const token = sub => {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  const unsigned = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({
    sub, iss: 'erp-anticipo-local', aud: 'erp-anticipo-local', exp: Math.floor(Date.now() / 1000) + 1200,
  })
  return unsigned + '.' + createHmac('sha256', process.env.Jwt__Secret).update(unsigned).digest('base64url')
}
async function api(path, actor, data, method = data ? 'POST' : 'GET') {
  const result = await fetch(base + '/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token(actor) },
    body: data ? JSON.stringify(data) : undefined,
  })
  const body = await result.text()
  return { status: result.status, data: body ? JSON.parse(body) : null }
}
const operador = 'anticipo-operador'
const ajeno = 'anticipo-ajeno'
const revisor = 'anticipo-revisor'
sql(`
  INSERT INTO "CAT022" (codigo,nombre,activo,fuente,created_at,updated_at)
  VALUES ('36','NIT sintético',true,'test',now(),now()) ON CONFLICT (codigo) DO NOTHING;
  INSERT INTO "AspNetUsers" (id,email_confirmed,phone_number_confirmed,two_factor_enabled,lockout_enabled,access_failed_count)
  VALUES ('${operador}',true,false,false,false,0),('${ajeno}',true,false,false,false,0),('${revisor}',true,false,false,false,0);
  INSERT INTO empresas (id,nit_normalizado,razon_social,creada_por_id,creada_en_utc,cartera_habilitada)
  VALUES (1,'00000000000001','Empresa sintética','${operador}',now(),true),
         (2,'00000000000002','Otra empresa sintética','${ajeno}',now(),true);
  INSERT INTO pertenencias_empresa (usuario_id,empresa_id,puede_decidir_presupuestos,solo_revision_presupuestos)
  VALUES ('${operador}',1,false,false),('${ajeno}',2,false,false),('${revisor}',1,true,true);
  INSERT INTO clientes (id,nombre,tipo_documento,numero_documento,identificacion_normalizada,activo,creado_por,actualizado_por,created_at,updated_at,empresa_id)
  VALUES (1,'Cliente sintético','36','00000000000011','00000000000011',true,'${operador}','${operador}',now(),now(),1),
         (2,'Otro cliente sintético','36','00000000000012','00000000000012',true,'${ajeno}','${ajeno}',now(),now(),2);
  INSERT INTO formas_pago (codigo,nombre,activo,created_at,updated_at)
  VALUES ('01','Billetes y monedas',true,now(),now()), ('05','Transferencia bancaria',true,now(),now())
  ON CONFLICT (codigo) DO UPDATE SET activo=true;
  INSERT INTO instituciones_bancarias (nombre,nombre_normalizado,activo,created_at,updated_at,creado_por,actualizado_por)
  VALUES ('Banco sintético','BANCO SINTETICO',true,now(),now(),'${operador}','${operador}');
`)
const formaPagoId = Number(sql("SELECT id FROM formas_pago WHERE codigo='01'"))
const transferenciaId = Number(sql("SELECT id FROM formas_pago WHERE codigo='05'"))
const bancoId = Number(sql("SELECT id FROM instituciones_bancarias WHERE nombre_normalizado='BANCO SINTETICO'"))
const diaLocal = "(now() AT TIME ZONE 'America/El_Salvador')::date"
const fechaPago = sql('SELECT ' + diaLocal)
const saldoExterno = () => sql(`SELECT (SELECT count(*) FROM documentos), (SELECT count(*) FROM compras),
  (SELECT count(*) FROM cobros_documentos), (SELECT count(*) FROM lineas_ingreso_inventario)`)
const externosAntes = saldoExterno()

function oferta({ empresa = 1, grupo = randomUUID(), version = 1, estado = 'aprobado', vigencia = 0 } = {}) {
  const actor = empresa === 1 ? operador : ajeno
  const revision = randomUUID()
  const id = Number(sql(`
    INSERT INTO presupuestos(empresa_id,cliente_id,tipo,valido_hasta,comentarios,subtotal,iva,clave_creacion,
      huella_creacion,revision,grupo_version,numero_version,estado,creado_por,actualizado_por,creado_en,actualizado_en)
    VALUES (${empresa},${empresa},'03',${diaLocal} + ${vigencia},'[]',100,13,gen_random_uuid(),'test',
      '${revision}','${grupo}',${version},'${estado}','${actor}','${actor}',now(),now()) RETURNING id
  `))
  if (estado === 'aprobado') sql(`INSERT INTO presupuesto_eventos(empresa_id,presupuesto_id,clave,accion,actor_id,fecha)
    VALUES (${empresa},${id},gen_random_uuid(),'aprobar','${revisor}',now())`)
  return { id, grupo, revision }
}
const captura = (referencia, importe = '25.20') => ({ clave: randomUUID(), fechaPago, importe, formaPagoId, referencia })
const anticipo = (oferta, actor = operador, data) => api(`presupuestos/${oferta.id}/anticipo`, actor, data)
const editar = (oferta, data, actor = operador) => api(`presupuestos/${oferta.id}/anticipo`, actor, data, 'PUT')
const transferencia = referencia => ({
  ...captura(referencia), formaPagoId: transferenciaId, institucionBancariaId: bancoId, cuentaOrigen: 'CUENTA-0042',
})
const listado = async (oferta, actor = operador) => {
  const resultado = await api(`presupuestos?buscar=P-${oferta.id}`, actor)
  assert.equal(resultado.status, 200)
  return resultado.data.items[0]
}

const aprobada = oferta()
const pago = captura('REC-0001')
assert.equal((await listado(aprobada)).abono, null)
assert.equal((await anticipo(aprobada)).data.puedeConfirmar, true)
assert.equal((await anticipo(aprobada, revisor)).status, 403)
assert.equal((await anticipo(aprobada, revisor, pago)).status, 403)
assert.equal((await anticipo(aprobada, ajeno, pago)).status, 404)
assert.equal((await anticipo(oferta({ vigencia: -1 }), operador, pago)).status, 409)
const sinBanco = await anticipo(aprobada, operador, { ...pago, formaPagoId: transferenciaId })
assert.equal(sinBanco.status, 400)
assert.equal(sinBanco.data.campo, 'institucionBancariaId')
for (const importe of ['0', '-1', '0.001', '25.200', '113.01']) {
  const invalido = await anticipo(aprobada, operador, captura('INV-' + importe, importe))
  assert.equal(invalido.status, 400, JSON.stringify(invalido))
  assert.equal(invalido.data.campo, 'importe')
}
for (const importe of ['', 'eeeerrrr']) {
  assert.equal((await anticipo(aprobada, operador, captura('INV-TEXTO', importe))).status, 400)
}
const repetidos = await Promise.all([anticipo(aprobada, operador, pago), anticipo(aprobada, operador, pago)])
assert.deepEqual(repetidos.map(r => r.status).sort(), [200, 201], JSON.stringify(repetidos))
assert.equal(repetidos[0].data.anticipo.id, repetidos[1].data.anticipo.id)
assert.equal(repetidos[0].data.anticipo.pendiente, '87.80')
assert.equal(repetidos[0].data.compraBajoPedidoHabilitada, true)
sql(`DO $$ DECLARE valor numeric;
  BEGIN
    FOREACH valor IN ARRAY ARRAY[0, -1, 0.001, 'NaN'::numeric, 'Infinity'::numeric, NULL] LOOP
      BEGIN
        UPDATE anticipos_presupuesto SET importe=valor WHERE presupuesto_id=${aprobada.id};
        RAISE EXCEPTION 'La base aceptó un importe inválido: %', valor;
      EXCEPTION WHEN check_violation OR not_null_violation THEN NULL;
      END;
    END LOOP;
  END $$`)
assert.deepEqual((await listado(aprobada)).abono, { importe: '25.20', saldo: '87.80' })
assert.equal((await listado(aprobada, revisor)).abono, null)
assert.equal(await listado(aprobada, ajeno), undefined)
assert.equal((await anticipo(aprobada, operador, captura('REC-OTRO'))).data.codigo, 'ANTICIPO_YA_CONFIRMADO')
const completo = oferta()
assert.equal((await anticipo(completo, operador, captura('REC-COMPLETO', '113.00'))).status, 201)
assert.deepEqual((await listado(completo)).abono, { importe: '113.00', saldo: '0.00' })

const paralelas = await Promise.all([
  anticipo(oferta(), operador, captura('REC-0002')),
  anticipo(oferta(), operador, captura(' rec-0002 ')),
])
assert.deepEqual(paralelas.map(r => r.status).sort(), [201, 409], JSON.stringify(paralelas))
assert.equal(paralelas.find(r => r.status === 409).data.codigo, 'ANTICIPO_PAGO_DUPLICADO')
const bancoPrimeraVez = await Promise.all([
  anticipo(oferta(), operador, transferencia('BANCO-PRIMER-USO')),
  anticipo(oferta(), operador, transferencia(' banco-primer-uso ')),
])
assert.deepEqual(bancoPrimeraVez.map(r => r.status).sort(), [201, 409])
assert.equal(bancoPrimeraVez.find(r => r.status === 409).data.referenciaCompartida.presupuestos.length, 1)
const inicialBanco = oferta()
const pagoBanco = transferencia('BANCO-COMPARTIDO')
assert.equal((await anticipo(inicialBanco, operador, pagoBanco)).status, 201)
assert.equal((await anticipo(oferta({ empresa: 2 }), ajeno, transferencia('BANCO-COMPARTIDO'))).status, 201)
const usos = [oferta(), oferta()]
const capturasBanco = usos.map(() => transferencia(' banco-compartido '))
const avisosBanco = await Promise.all(usos.map((p, i) => anticipo(p, operador, capturasBanco[i])))
for (const aviso of avisosBanco) {
  assert.equal(aviso.status, 409, JSON.stringify(aviso))
  assert.deepEqual(aviso.data.referenciaCompartida.presupuestos, [{ referencia: inicialBanco.id, version: 1 }])
}
const confirmaciones = capturasBanco.map((p, i) => ({
  ...p, comprobanteReferenciaCompartida: avisosBanco[i].data.referenciaCompartida.comprobante,
  comentarioReferenciaCompartida: 'Parte de la misma transferencia.',
}))
assert.equal((await anticipo(usos[0], operador, { ...confirmaciones[0], comprobanteReferenciaCompartida: 'invalido' })).status, 409)
assert.equal((await anticipo(usos[0], operador, { ...confirmaciones[0], importe: '26.20' })).status, 409)
for (const comentarioReferenciaCompartida of ['   ', 'x'.repeat(151)]) {
  assert.equal((await anticipo(usos[0], operador, { ...confirmaciones[0], comentarioReferenciaCompartida })).status, 400)
}
const usosSimultaneos = await Promise.all(usos.map((p, i) => anticipo(p, operador, confirmaciones[i])))
assert.deepEqual(usosSimultaneos.map(r => r.status).sort(), [201, 409], JSON.stringify(usosSimultaneos))
const guardadoBanco = usosSimultaneos.findIndex(r => r.status === 201)
const faltaBanco = 1 - guardadoBanco
const avisoActualizado = usosSimultaneos[faltaBanco].data.referenciaCompartida
assert.equal(avisoActualizado.presupuestos.length, 2)
const repeticionBanco = await anticipo(usos[guardadoBanco], operador, confirmaciones[guardadoBanco])
assert.equal(repeticionBanco.status, 200)
assert.equal(repeticionBanco.data.anticipo.comentarioReferenciaCompartida, 'Parte de la misma transferencia.')
assert.equal(repeticionBanco.data.anticipo.confirmadoPor, operador)
assert.ok(repeticionBanco.data.anticipo.confirmadoEnUtc)
assert.equal((await anticipo(usos[faltaBanco], operador, {
  ...confirmaciones[faltaBanco], comprobanteReferenciaCompartida: avisoActualizado.comprobante,
})).status, 201)
assert.equal(sql("SELECT count(*) FROM anticipos_presupuesto WHERE empresa_id=1 AND referencia_normalizada='BANCO-COMPARTIDO'"), '3')
sql(`DO $$ BEGIN
  BEGIN
    UPDATE anticipos_presupuesto SET comentario_referencia_compartida = '   ' WHERE presupuesto_id=${usos[0].id};
    RAISE EXCEPTION 'Se aceptó un comentario vacío';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE anticipos_presupuesto SET comentario_referencia_compartida = NULL WHERE presupuesto_id=${usos[0].id};
    RAISE EXCEPTION 'Se aceptó un duplicado sin comentario';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    UPDATE anticipos_presupuesto SET comentario_referencia_compartida = repeat('x',151) WHERE presupuesto_id=${usos[0].id};
    RAISE EXCEPTION 'Se aceptó un comentario de más de 150 caracteres';
  EXCEPTION WHEN string_data_right_truncation THEN NULL;
  END;
END $$`)
console.log('Referencias bancarias: comprobante, alcance, concurrencia, tres presupuestos, auditoría y restricciones SQL.')

const original = (await anticipo(inicialBanco)).data
assert.equal(original.puedeEditar, true)
assert.deepEqual(original.eventos.map(e => e.tipo), ['registrado'])
const correccion = { ...pagoBanco, clave: randomUUID(), revision: original.anticipo.revision,
  motivo: 'Ajustar importe asignado.', importe: '26.10' }
assert.equal((await editar(inicialBanco, correccion, revisor)).status, 403)
assert.equal((await editar(inicialBanco, correccion, ajeno)).status, 404)
for (const motivo of ['  ', 'x'.repeat(151)]) {
  assert.equal((await editar(inicialBanco, { ...correccion, motivo })).status, 400)
}
assert.equal((await editar(inicialBanco, { ...correccion, importe: pagoBanco.importe })).data.codigo, 'ANTICIPO_SIN_CAMBIOS')
const carreraEdicion = await Promise.all([
  editar(inicialBanco, correccion),
  editar(inicialBanco, { ...correccion, clave: randomUUID(), importe: '27.00' }),
])
assert.deepEqual(carreraEdicion.map(x => x.status).sort(), [200, 409], JSON.stringify(carreraEdicion))
assert.equal(carreraEdicion.find(x => x.status === 409).data.codigo, 'ANTICIPO_REVISION_CAMBIO')
const guardada = carreraEdicion.find(x => x.status === 200).data
assert.deepEqual(guardada.eventos.map(e => e.tipo), ['editado', 'registrado'])
assert.equal(guardada.eventos[0].motivo, correccion.motivo)
assert.equal(guardada.eventos[0].antes.importe, pagoBanco.importe)
assert.equal(guardada.eventos[1].despues.importe, pagoBanco.importe)
assert.equal(guardada.eventos[0].despues.importe, guardada.anticipo.importe)
assert.equal(guardada.eventos[0].despues.cuentaOrigen, pagoBanco.cuentaOrigen)
assert.equal(guardada.eventos[0].despues.institucionBancariaId, bancoId)
assert.ok(guardada.eventos[0].fechaUtc)
assert.ok(guardada.eventos[0].autor)
assert.equal((await anticipo(inicialBanco, operador, pagoBanco)).status, 200)

const pagado = usos[guardadoBanco]
const pagoCompartido = (await anticipo(pagado)).data
const correccionCompartida = { ...confirmaciones[guardadoBanco], clave: randomUUID(),
  revision: pagoCompartido.anticipo.revision, motivo: 'Corregir otro movimiento.', importe: '30.10',
  referencia: 'BANCO-PRIMER-USO', comprobanteReferenciaCompartida: undefined, comentarioReferenciaCompartida: undefined }
const revisionNueva = await editar(pagado, correccionCompartida)
assert.equal(revisionNueva.status, 409)
assert.equal(revisionNueva.data.codigo, 'ANTICIPO_REFERENCIA_COMPARTIDA')
assert.equal(revisionNueva.data.referenciaCompartida.presupuestos.length, 1)
const aceptarNueva = { ...correccionCompartida,
  comprobanteReferenciaCompartida: revisionNueva.data.referenciaCompartida.comprobante,
  comentarioReferenciaCompartida: 'Parte de otro pago.', motivo: 'Corregir otro movimiento.' }
const editada = await editar(pagado, aceptarNueva)
assert.equal(editada.status, 200, JSON.stringify(editada))
assert.equal(editada.data.eventos[0].despues.comentarioReferenciaCompartida, 'Parte de otro pago.')
assert.equal(editada.data.eventos[0].motivo, 'Corregir otro movimiento.')
assert.equal((await editar(pagado, aceptarNueva)).data.eventos.length, 2)
assert.equal((await anticipo(pagado, operador, confirmaciones[guardadoBanco])).status, 200)

sql(`UPDATE presupuestos SET valido_hasta=${diaLocal}-1 WHERE id=${inicialBanco.id}`)
const vencidaConPago = (await anticipo(inicialBanco)).data
assert.equal(vencidaConPago.puedeEditar, true)
const corregidaVencida = await editar(inicialBanco, { ...correccion, clave: randomUUID(),
  revision: vencidaConPago.anticipo.revision, importe: '28.00' })
assert.equal(corregidaVencida.status, 200)
assert.equal(corregidaVencida.data.compraBajoPedidoHabilitada, vencidaConPago.compraBajoPedidoHabilitada)
console.log('Edición de anticipos: instantáneas, motivo, permisos, concurrencia, reintentos y vigencia.')
assert.equal((await anticipo(oferta({ empresa: 2 }), ajeno, captura('REC-0002', '113.00'))).status, 201)

const posterior = oferta({ grupo: aprobada.grupo, version: 2, estado: 'enRevision' })
const decision = await api(`presupuestos/${posterior.id}/acciones`, revisor,
  { clave: randomUUID(), revision: posterior.revision, accion: 'aprobar' })
assert.equal(decision.status, 200, JSON.stringify(decision))
const observado = (await anticipo(posterior)).data
assert.equal(observado.requiereConciliacion, true)
assert.equal(observado.compraBajoPedidoHabilitada, false)
assert.equal(observado.anticipo.presupuestoId, aprobada.id)
assert.equal(observado.puedeEditar, false)
assert.equal((await anticipo(aprobada)).data.puedeEditar, false)
assert.equal((await editar(aprobada, { ...pago, clave: randomUUID(), revision: observado.anticipo.revision,
  motivo: 'Corregir importe.', importe: '30.00' })).data.codigo, 'ANTICIPO_NO_EDITABLE')
const filaPosterior = await listado(aprobada)
assert.equal(filaPosterior.id, posterior.id)
assert.equal(filaPosterior.abono, null)
assert.equal((await anticipo(aprobada, operador, pago)).data.compraBajoPedidoHabilitada, false)
assert.equal((await anticipo(posterior, operador, captura('REC-SEGUNDO'))).status, 409)

const anterior = oferta()
const nueva = oferta({ grupo: anterior.grupo, version: 2, estado: 'enRevision' })
const carrera = await Promise.all([
  anticipo(anterior, operador, captura('REC-CONCURRENTE')),
  api(`presupuestos/${nueva.id}/acciones`, revisor, { clave: randomUUID(), revision: nueva.revision, accion: 'aprobar' }),
])
assert.equal(carrera[1].status, 200, JSON.stringify(carrera))
assert.ok([201, 409].includes(carrera[0].status), JSON.stringify(carrera))
const estadoFinal = (await anticipo(nueva)).data
assert.equal(estadoFinal.compraBajoPedidoHabilitada, false)
assert.equal(estadoFinal.anticipo?.presupuestoId, carrera[0].status === 201 ? anterior.id : undefined)
assert.equal(saldoExterno(), externosAntes)
console.log('API/PostgreSQL: vigencia, centavos, saldo, permisos, empresa, referencia concurrente, reintentos y aprobación concurrente sin escrituras en otros módulos.')
if (process.argv.includes('--solo-api')) process.exit(0)

const evidencias = 'node_modules/.cache/evidencia-erp-05-01'
mkdirSync(evidencias, { recursive: true })
let perderRespuesta = false
let perderSolicitud = false
const expiracion = () => new Date(Date.now() + 1200000).toISOString()
const sesionSintetica = {
  '/api/auth/refresh': () => ({ accessToken: token(operador), expiresAt: expiracion() }),
  '/api/users/me': () => ({ id: operador, email: 'operador@example.test', nombreCompleto: 'Operación de prueba', roles: [] }),
  '/api/auth/session': () => ({ serverTimeUtc: new Date().toISOString(), accessTokenExpiresAt: expiracion(),
    refreshTokenExpiresAt: null, accessTokenRemainingSeconds: 1200, refreshTokenRemainingSeconds: null }),
}
const servir = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, base)
    if (url.pathname.startsWith('/api/')) {
      const datos = []
      for await (const chunk of req) datos.push(chunk)
      if (perderSolicitud && req.method === 'POST' && url.pathname.endsWith('/anticipo')) {
        perderSolicitud = false
        return res.writeHead(503).end()
      }
      const resultado = sesionSintetica[url.pathname]
        ? Response.json(sesionSintetica[url.pathname]())
        : await fetch(base + url.pathname + url.search, {
          method: req.method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token(operador) },
          body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(datos),
        })
      if (perderRespuesta && req.method === 'POST' && url.pathname.endsWith('/anticipo') && resultado.status === 201) {
        perderRespuesta = false
        return res.writeHead(503).end()
      }
      res.writeHead(resultado.status, { 'Content-Type': resultado.headers.get('Content-Type') ?? 'application/json' })
      return res.end(Buffer.from(await resultado.arrayBuffer()))
    }
    const archivo = url.pathname === '/' ? '/index.html' : url.pathname
    if (archivo !== '/index.html' && !archivo.startsWith('/assets/')) return res.writeHead(404).end()
    const tipo = archivo.endsWith('.js') ? 'text/javascript' : archivo.endsWith('.css') ? 'text/css'
      : archivo.endsWith('.html') ? 'text/html' : 'application/octet-stream'
    res.writeHead(200, { 'Content-Type': tipo }).end(readFileSync('dist' + archivo))
  } catch { res.writeHead(500).end() }
})
await new Promise(resolve => servir.listen(0, '127.0.0.1', resolve))
const origen = 'http://127.0.0.1:' + servir.address().port
let browser
try {
  browser = await chromium.launch({ channel: 'msedge' })
  for (const [width, guardadoIncierto, solicitudPerdida] of [[1440, false, false], [390, true, false], [390, false, true]]) {
    const referenciaPrev = oferta()
    if (!solicitudPerdida)
      assert.equal((await anticipo(referenciaPrev, operador, transferencia('EDGE-' + width))).status, 201)
    const p = oferta()
    const page = await browser.newPage({ viewport: { width, height: 900 }, serviceWorkers: 'block' })
    page.setDefaultTimeout(9000)
    await page.route('**/*', route => new URL(route.request().url()).origin === origen ? route.continue() : route.abort())
    await page.goto(origen)
    await page.getByRole('navigation', { name: 'Módulos del menú principal' })
      .getByRole('button', { name: /^(?:Abrir )?Ventas$/ }).click()
    await page.getByRole('navigation', { name: 'Accesos de Ventas' })
      .getByRole('button', { name: /^(?:Abrir )?Presupuestos$/ }).click()
    const resultados = page.getByRole(width >= 768 ? 'table' : 'list', { name: 'Presupuestos' })
    const buscar = page.getByRole('searchbox', { name: /Buscar presupuesto/ })
    const abrirFila = id => resultados.getByRole('button', { name: new RegExp('P-' + id + '\\b') })
    if (!solicitudPerdida) {
      await buscar.fill('P-' + completo.id)
      await abrirFila(completo.id).waitFor()
      await resultados.getByText('Saldo $0.00', { exact: true }).waitFor()
      await resultados.getByText('Abono $113.00', { exact: true }).waitFor()
      await buscar.fill('P-' + aprobada.id)
      await abrirFila(aprobada.id).waitFor()
      assert.equal(await resultados.getByText(/^Abono \$/).count(), 0)
    }
    await buscar.fill('P-' + p.id)
    await abrirFila(p.id).waitFor()
    assert.equal(await resultados.getByText(/^Abono \$/).count(), 0)
    await abrirFila(p.id).click()
    await page.getByRole('button', { name: 'Registrar anticipo' }).click()
    const importe = page.getByLabel('Importe recibido')
    let envios = 0
    page.on('request', req => { if (req.method() === 'POST' && req.url().endsWith('/anticipo')) envios++ })
    await page.getByRole('button', { name: 'Revisar anticipo' }).click()
    await page.getByText('Escribe un importe mayor que $0.00', { exact: true }).waitFor()
    await importe.fill('0')
    await page.getByRole('button', { name: 'Revisar anticipo' }).click()
    await page.getByText('Escribe un importe mayor que $0.00', { exact: true }).waitFor()
    await importe.fill('12')
    await importe.pressSequentially('eE+- ')
    assert.equal(await importe.inputValue(), '12')
    await page.getByText('Usa solo números y un separador decimal', { exact: true }).waitFor()
    assert.equal(await importe.getAttribute('aria-describedby'), 'anticipo-importe-error')
    await importe.press('Tab')
    assert.equal(await importe.inputValue(), '12.00')
    await importe.fill('12.3')
    await importe.press('Tab')
    assert.equal(await importe.inputValue(), '12.30')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.evaluate(() => navigator.clipboard.writeText('25.205'))
    await importe.focus()
    await importe.press('Control+a')
    await importe.press('Control+v')
    await page.getByText('Usa hasta 2 decimales', { exact: true }).waitFor()
    assert.equal(await importe.inputValue(), '12.30')
    await page.getByRole('button', { name: 'Revisar anticipo' }).click()
    assert.equal(envios, 0)
    await importe.fill('113.01')
    await page.getByRole('button', { name: 'Revisar anticipo' }).click()
    await page.getByText('El importe no puede superar el total del presupuesto', { exact: true }).waitFor()
    assert.equal(await importe.inputValue(), '113.01')
    await importe.fill('25,2')
    await page.locator('#anticipo-formaPagoId').click()
    await page.getByRole('option', { name: solicitudPerdida ? /\(01\)/ : /\(05\)/ }).click()
    if (!solicitudPerdida) {
      const banco = page.getByRole('combobox', { name: 'Banco', exact: true })
      assert.equal(await banco.getAttribute('aria-required'), 'true')
      await page.getByRole('button', { name: 'Revisar anticipo' }).click()
      await page.getByText('Selecciona el banco.', { exact: true }).waitFor()
      await banco.click()
      await page.getByRole('option', { name: 'Banco sintético' }).click()
      await page.getByLabel('Cuenta de origen').fill('CUENTA-0042')
    }
    await page.getByLabel('Referencia del pago').fill('EDGE-' + width)
    await page.getByRole('button', { name: 'Revisar anticipo' }).click()
    await page.getByRole('heading', { name: 'Revisa el pago recibido' }).waitFor()
    await page.waitForFunction(() => document.activeElement?.id === 'anticipo-revision', undefined, { timeout: 4000 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
    if (!solicitudPerdida) await page.screenshot({ path: evidencias + '/revision-' + width + '.png' })
    perderRespuesta = guardadoIncierto
    perderSolicitud = solicitudPerdida
    await page.getByRole('button', { name: 'Confirmar anticipo' }).click()
    if (!solicitudPerdida) {
      const aviso = page.getByText('Esta referencia ya se registró', { exact: false })
      await aviso.waitFor()
      await page.getByText(`P-${referenciaPrev.id} (versión 1)`, { exact: false }).waitFor()
      await page.getByRole('button', { name: 'Corregir referencia' }).click()
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'anticipo-referencia')
      assert.equal(await importe.inputValue(), '25.20')
      await page.getByRole('button', { name: 'Revisar anticipo' }).click()
      await page.getByRole('button', { name: 'Confirmar anticipo' }).click()
      await page.getByRole('button', { name: 'Usar la misma referencia' }).click()
      const motivo = page.getByRole('textbox', { name: /^Comentario/ })
      await page.waitForFunction(() => document.activeElement?.id === 'anticipo-comentarioReferenciaCompartida')
      assert.equal(await motivo.getAttribute('rows'), '4')
      await page.getByText('150/150', { exact: true }).waitFor()
      await page.getByRole('button', { name: 'Revisar anticipo' }).click()
      await page.getByText('Explica por qué usas la misma referencia.', { exact: true }).waitFor()
      await motivo.pressSequentially('z'.repeat(151))
      assert.equal((await motivo.inputValue()).length, 150)
      await page.getByText('0/150 · Límite de 150 caracteres').waitFor()
      await page.screenshot({ path: evidencias + '/referencia-compartida-' + width + '.png' })
      await motivo.fill('Pago distribuido entre presupuestos.')
      await page.getByRole('button', { name: 'Revisar anticipo' }).click()
      await page.getByText('Importe asignado a este presupuesto', { exact: true }).waitFor()
      await page.getByRole('button', { name: 'Confirmar anticipo' }).click()
    }
    if (solicitudPerdida) {
      const aprobacionNueva = oferta({ grupo: p.grupo, version: 2, estado: 'enRevision' })
      assert.equal((await api(`presupuestos/${aprobacionNueva.id}/acciones`, revisor,
        { clave: randomUUID(), revision: aprobacionNueva.revision, accion: 'aprobar' })).status, 200)
      await page.getByRole('button', { name: 'Consultar estado' }).click()
      await page.getByRole('button', { name: 'Revisar presupuesto' }).waitFor()
      assert.equal(await page.getByRole('button', { name: 'Volver a intentar' }).count(), 0)
      await page.getByRole('dialog').getByText('EDGE-390', { exact: true }).waitFor()
      assert.equal(sql('SELECT count(*) FROM anticipos_presupuesto WHERE presupuesto_id=' + p.id), '0')
      await page.screenshot({ path: evidencias + '/version-no-disponible-390.png' })
      await page.close()
      console.log('Edge 390 px: solicitud perdida, aprobación concurrente y captura conservada sin reintento indebido.')
      continue
    }
    if (guardadoIncierto) {
      await page.getByText('No pudimos confirmar si se registró el anticipo.', { exact: false }).waitFor()
      await page.getByRole('button', { name: 'Consultar estado' }).click()
    } else await page.getByText('Anticipo registrado.', { exact: false }).waitFor()
    await page.getByText('Habilitada para compra bajo pedido').waitFor()
    const estado = await anticipo(p)
    assert.equal(estado.data.anticipo.pendiente, '87.80')
    assert.equal(sql('SELECT count(*) FROM anticipos_presupuesto WHERE presupuesto_id=' + p.id), '1')
    await page.screenshot({ path: evidencias + '/registrado-' + width + '.png' })
    await page.getByRole('button', { name: 'Volver a Presupuestos' }).click()
    await buscar.fill('P-' + p.id)
    await abrirFila(p.id).waitFor()
    await resultados.getByText('Abono $25.20', { exact: true }).waitFor()
    await resultados.getByText('Saldo $87.80', { exact: true }).waitFor()
    await page.screenshot({ path: evidencias + '/listado-abono-' + width + '.png' })
    await abrirFila(p.id).click()
    const historial = page.getByRole('list', { name: 'Historial de anticipos' })
    await historial.getByText(/Registró anticipo/).waitFor()
    await page.getByRole('button', { name: 'Editar anticipo' }).click()
    assert.equal(await page.getByLabel('Importe recibido').inputValue(), '25.20')
    await page.getByLabel('Importe recibido').fill('26.30')
    await page.getByRole('button', { name: 'Revisar anticipo' }).click()
    const motivoEdicion = page.getByRole('textbox', { name: /^Motivo de edición/ })
    await motivoEdicion.waitFor()
    assert.equal(await motivoEdicion.getAttribute('aria-invalid'), 'true')
    assert.equal(await motivoEdicion.getAttribute('rows'), '4')
    assert.equal(await motivoEdicion.getAttribute('maxlength'), '150')
    await motivoEdicion.fill('Corrección del importe recibido.')
    await page.getByRole('button', { name: 'Revisar anticipo' }).click()
    await page.getByRole('button', { name: 'Guardar cambios' }).click()
    await historial.getByText(/Editó anticipo/).waitFor()
    await historial.getByText(/Corrección del importe recibido/).waitFor()
    assert.equal(await historial.getByRole('listitem').count(), 2)
    await historial.getByText('Ver cambios', { exact: true }).click()
    await historial.getByText(/Antes:.*25\.20.*Ahora:.*26\.30/).waitFor()
    await page.screenshot({ path: evidencias + '/edicion-anticipo-' + width + '.png' })
    if (width === 1440) {
      const aprobacionNueva = oferta({ grupo: p.grupo, version: 2, estado: 'enRevision' })
      const decision = await api(`presupuestos/${aprobacionNueva.id}/acciones`, revisor,
        { clave: randomUUID(), revision: aprobacionNueva.revision, accion: 'aprobar' })
      assert.equal(decision.status, 200)
      await page.getByRole('button', { name: 'Actualizar', exact: true }).click()
      await page.getByText('Requiere conciliación', { exact: true }).waitFor()
      assert.equal(await page.getByText('Habilitada para compra bajo pedido', { exact: true }).count(), 0)
      await page.screenshot({ path: evidencias + '/conciliacion-1440.png' })
    }
    await page.close()
    console.log('Edge ' + width + ' px: revisión, importe inválido con captura conservada, foco, saldo y registro único.')
  }
  assert.equal(saldoExterno(), externosAntes)
} finally {
  await browser?.close()
  servir.close()
}
