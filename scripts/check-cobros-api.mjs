import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { crearCuentaConfiguraciones } from './cuenta-configuraciones-test.mjs'

const base = new URL(process.env.COBROS_TEST_BASE_URL)
const database = new URL(process.env.COBROS_TEST_DATABASE_URL)
if (base.hostname !== '127.0.0.1' || database.hostname !== '127.0.0.1'
  || !database.pathname.startsWith('/cobros_acceptance')) {
  throw new Error('La prueba requiere API y base de aceptación locales.')
}

const admin = { email: process.env.COBROS_TEST_EMAIL, password: process.env.COBROS_TEST_PASSWORD }
const historico = 'a636ab06-2c84-4d98-b30d-755c03c07e1b'
const hoy = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/El_Salvador', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date())
const fecha = `${hoy}T08:30:45-06:00`
const zonaHoraria = 'America/El_Salvador'

async function api(path, { method = 'GET', body, token, expected = 200 } = {}) {
  const response = await fetch(new URL(path, base), {
    method, headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(12000),
  })
  const text = await response.text()
  assert.ok([expected].flat().includes(response.status), `${method} ${path}: ${response.status} ${text.slice(0, 400)}`)
  return text ? JSON.parse(text) : null
}

function linea(ventaGravada, extra = {}) {
  return { descripcion: 'Servicio de prueba', cantidad: 1, precioUni: ventaGravada, ventaGravada, uniMedida: 59, ...extra }
}

function documento(tipo, total, { items, relacionados = null, reteRenta = 0, codigo = randomUUID(), pagos = null } = {}) {
  return {
    identificacion: {
      ambiente: '00', version: tipo === '01' ? 2 : 4, tipoDte: tipo,
      numeroControl: `PRUEBA-${tipo}-${codigo.slice(0, 12)}`, codigoGeneracion: codigo,
      fecEmi: hoy, horEmi: '08:00:00', tipoMoneda: 'USD',
    },
    emisor: { nit: '11111111111111', nombre: 'Emisor de prueba' },
    receptor: { nit: '22222222222222', nombre: 'Receptor de prueba' },
    documentoRelacionado: relacionados,
    cuerpoDocumento: (items ?? [linea(total)]).map((i, index) => ({ ...i, numItem: index + 1 })),
    resumen: { totalPagar: total, montoTotalOperacion: total + reteRenta, totalLetras: 'TOTAL DE PRUEBA', reteRenta, pagos },
  }
}

function sql(text) {
  return execFileSync(process.env.COBROS_TEST_PSQL, [
    database.href, '-X', '--no-password', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', '-',
  ], { encoding: 'utf8', input: Buffer.from(text, 'utf8'), env: { ...process.env, PGCLIENTENCODING: 'UTF8' } }).trim()
}

const literal = (value) => `'${String(value).replaceAll("'", "''")}'`

if (process.argv.includes('--historico')) {
  const dte = documento('03', 275.31, { codigo: historico, pagos: [{ codigo: '01', montoPago: 100 }] })
  const json = JSON.stringify(dte)
  const usuario = await api('/api/auth/login', { method: 'POST', body: admin })
  const me = await api('/api/users/me', { token: usuario.accessToken })
  sql(`
    WITH e AS (
      INSERT INTO emisores (nombre, created_at, updated_at) VALUES ('Histórico', now(), now()) RETURNING id
    ), r AS (
      INSERT INTO receptores (nombre, created_at, updated_at) VALUES ('Histórico', now(), now()) RETURNING id
    ), d AS (
      INSERT INTO documentos (usuario_id, tipo_dte, version, ambiente, numero_control, codigo_generacion, fecha_emision,
        hora_emision, tipo_moneda, emisor_id, receptor_id, monto_total_operacion, total_pagar, total_letras,
        json_original, hash_sha256, estado, created_at, updated_at)
      SELECT ${literal(me.id)}, '03', 4, '00', ${literal(dte.identificacion.numeroControl)}, ${literal(historico)},
        ${literal(hoy)}, '08:00:00', 'USD', e.id, r.id, 275.31, 275.31, 'TOTAL DE PRUEBA',
        ${literal(json)}::jsonb, ${literal(createHash('sha256').update(json).digest('hex'))}, 'Validado', now(), now()
      FROM e, r RETURNING id
    ) INSERT INTO documento_pagos (documento_id, orden, codigo, monto_pago) SELECT id, 1, '01', 100 FROM d;
    UPDATE formas_pago SET nombre = 'Nombre anterior', activo = FALSE WHERE codigo = '14';
  `)
  console.log('Datos históricos guardados antes de la migración.')
  process.exit(0)
}

const auth = (await api('/api/auth/login', { method: 'POST', body: admin })).accessToken
const configuracion = await crearCuentaConfiguraciones(datos =>
  api('/api/users', { method: 'POST', token: auth, body: datos, expected: 201 }))
const tokenConfig = (await api('/api/auth/login', { method: 'POST', body: configuracion })).accessToken
const otro = { email: 'otro-cobros@example.test', password: admin.password }
await api('/api/users', { method: 'POST', token: auth, body: { ...otro, role: 'Usuario' }, expected: 201 })
const tokenOtro = (await api('/api/auth/login', { method: 'POST', body: otro })).accessToken
const get = (path, token = auth) => api(path, { token })
const write = (path, body, expected = 200, method = 'POST', token = auth) => api(path, { method, token, body, expected })
const ruta = (dte) => `/api/dte/${dte.id}`
const resumen = (dte) => get(`${ruta(dte)}/cobros/resumen`)
const cobros = (dte) => get(`${ruta(dte)}/cobros`)
const auditoria = (dte) => get(`${ruta(dte)}/auditoria-financiera`)
const importar = (dte, credito = false) => write('/api/dte', {
  documento: dte, condicionPago: credito ? 'CREDITO' : 'CONTADO',
  ...(credito ? { modalidad: 'DIAS', diasCredito: 30 } : {}),
}, 201)
const venta = (total, opciones, credito = false) => importar(documento('03', total, opciones), credito)
const catalogos = await get('/api/catalogos/cobros/administracion', tokenConfig)
const forma = (codigo) => catalogos.formas.find((f) => f.codigo === codigo).id
assert.equal(catalogos.formas.length, 12)
assert.equal(catalogos.formas.find((f) => f.codigo === '14').activo, false)
assert.equal(catalogos.formas.find((f) => f.codigo === '14').nombre, 'Giro bancario')
const banco = await write('/api/catalogos/cobros/bancos', { nombre: 'Banco de prueba', activo: true }, 200, 'POST', tokenConfig)

function pago(importe, revision, extra = {}) {
  return { importe, revision, clave: randomUUID(), formaPagoId: forma('01'), fecha, zonaHoraria, ...extra }
}
async function cobrar(dte, importe, extra) {
  return write(`${ruta(dte)}/cobros`, pago(importe, (await resumen(dte)).revision, extra))
}
async function saldo(dte, esperado) { assert.equal((await resumen(dte)).saldo, esperado) }
const ok = (casos) => console.log(`OK ${casos}`)

const contado = await venta(100)
assert.equal((await cobrar(contado, 100)).resumen.estado, 'LIQUIDADO')
await saldo(contado, 0)
const credito = await venta(100, {}, true)
assert.equal((await cobrar(credito, 100)).resumen.vencido, false)
await saldo(credito, 0)
ok('CA-01, CA-02')

const parcial = await venta(275.31)
assert.equal((await cobrar(parcial, 100)).resumen.estado, 'PARCIAL')
await saldo(parcial, 175.31)
await cobrar(parcial, 100, { formaPagoId: forma('05'), institucionBancariaId: banco.id, cuentaOrigen: 'CUENTA-001', referencia: 'TRANSFERENCIA-1' })
await cobrar(parcial, 75.31)
await saldo(parcial, 0)
assert.deepEqual((await cobros(parcial)).items.map((x) => x.formaCodigo), ['01', '05', '01'])
assert.equal((await cobros(parcial)).items.find((x) => x.formaCodigo === '05').cuentaOrigen, 'CUENTA-001')
ok('CA-03 a CA-05')

const factura = await importar(documento('01', 120, { items: [linea(90.40, { ivaItem: 10.40 }), linea(29.60)] }))
const lineasFactura = (await get(`${ruta(factura)}/retencion`)).items
assert.equal(lineasFactura[0].importe, 8)
assert.equal(lineasFactura[1].base, null)
await write(`${ruta(factura)}/retencion/previsualizacion`, { itemIds: [lineasFactura[1].id] }, 400)
await cobrar(factura, 10)
const retenida = await venta(275.31, { items: [linea(80), linea(131.64), linea(79.94999999)] })
const lineas = (await get(`${ruta(retenida)}/retencion`)).items
assert.deepEqual(lineas.map((x) => x.importe), [8, 13.16, 7.99])
const sel = { itemIds: [lineas[0].id] }
assert.equal((await write(`${ruta(retenida)}/retencion/previsualizacion`, { itemIds: [lineas[0].id, lineas[1].id] })).total, 21.16)
await write(`${ruta(retenida)}/retencion`, { revision: 0, clave: randomUUID(), seleccion: sel, motivo: 'Prueba' }, 409, 'PUT')
await cobrar(retenida, 100, { retencion: sel })
await saldo(retenida, 167.31)
await write(`${ruta(retenida)}/cobros`, pago(1, 1, { retencion: sel }), 409)
await cobrar(retenida, 167.31)
await saldo(retenida, 0)
ok('CA-06 a CA-09')

await write(`${ruta(retenida)}/cobros`, pago(0.01, 2), 409)
const ultimo = (await cobros(retenida)).items[0]
await write(`${ruta(retenida)}/cobros/${ultimo.id}`, pago(167.32, 2), 409, 'PUT')
await write(`${ruta(retenida)}/cobros/${ultimo.id}`, pago(157.31, 2), 200, 'PUT')
await saldo(retenida, 10)
await write(`${ruta(retenida)}/cobros/${ultimo.id}`, pago(167.31, 3), 200, 'PUT')
await saldo(retenida, 0)
await write(`${ruta(retenida)}/retencion`, {
  revision: 4, clave: randomUUID(), motivo: 'Prueba aumento', seleccion: { itemIds: [lineas[1].id] },
}, 409, 'PUT')
await write(`${ruta(retenida)}/retencion`, {
  revision: 4, clave: randomUUID(), motivo: 'Retirar prueba', seleccion: { itemIds: [] },
}, 200, 'PUT')
await saldo(retenida, 8)
assert.ok((await auditoria(retenida)).items.some((a) => a.operacion === 'editarCobro' && a.antes.importe === 167.31))
ok('CA-10 a CA-12')

await write(`${ruta(retenida)}/cobros`, pago(1, 5, { formaPagoId: forma('99'), otroMedio: '   ' }), 400)
await write(`${ruta(retenida)}/cobros`, pago(1, 5, { formaPagoId: forma('05'), cuentaOrigen: 'CUENTA-1', referencia: 'REF' }), 400)
await write(`${ruta(retenida)}/cobros`, pago(1, 5, { formaPagoId: forma('05'), institucionBancariaId: banco.id, referencia: 'REF' }), 400)
await write(`${ruta(retenida)}/cobros`, pago(1, 5, { institucionBancariaId: banco.id }), 400)
await write(`/api/catalogos/cobros/bancos/${banco.id}`, undefined, 409, 'DELETE', tokenConfig)
await write(`/api/catalogos/cobros/bancos/${banco.id}`, { nombre: banco.nombre, activo: false }, 200, 'PUT', tokenConfig)
assert.ok(!(await get('/api/catalogos/cobros')).bancos.some((b) => b.id === banco.id))
assert.ok((await cobros(parcial)).items.some((c) => c.institucionBancaria === banco.nombre))
await write('/api/catalogos/cobros/bancos', { nombre: 'Otro banco', activo: true }, 403, 'POST', tokenOtro)
await write('/api/catalogos/importar', { nombre: 'formas_pago', items: [{ codigo: '01', nombre: 'No oficial' }] }, 409, 'POST', tokenConfig)
ok('CA-13, CA-14 y permisos de catálogos')

const atomica = await venta(100, { items: [linea(50)] })
const item = (await get(`${ruta(atomica)}/retencion`)).items[0].id
await write(`${ruta(atomica)}/retencion/previsualizacion`, { itemIds: [item] })
assert.equal((await resumen(atomica)).revision, 0)
await saldo(atomica, 100)
ok('CA-15')
sql(`
  CREATE FUNCTION fallo_prueba_auditoria() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN IF NEW.documento_id = ${Number(atomica.id)} THEN RAISE EXCEPTION 'Fallo de prueba'; END IF; RETURN NEW; END;
  $$;
  CREATE TRIGGER fallo_prueba_auditoria BEFORE INSERT ON auditoria_financiera
    FOR EACH ROW EXECUTE FUNCTION fallo_prueba_auditoria();
`)
try {
  await write(`${ruta(atomica)}/cobros`, pago(10, 0, { retencion: { itemIds: [item] } }), 500)
  assert.equal((await resumen(atomica)).revision, 0)
  assert.equal((await resumen(atomica)).tieneRetencion, false)
  assert.equal((await cobros(atomica)).total, 0)
  assert.equal((await auditoria(atomica)).total, 0)
} finally {
  sql('DROP TRIGGER fallo_prueba_auditoria ON auditoria_financiera; DROP FUNCTION fallo_prueba_auditoria();')
}
ok('CA-16')

const repetida = pago(20, 0)
const duplicados = await Promise.all([
  write(`${ruta(atomica)}/cobros`, repetida), write(`${ruta(atomica)}/cobros`, repetida),
])
assert.equal(duplicados[0].cobroId, duplicados[1].cobroId)
assert.equal(duplicados.filter((x) => x.repetido).length, 1)
await write(`${ruta(atomica)}/cobros`, { ...repetida, importe: 21 }, 409)
assert.equal((await cobros(atomica)).total, 1)
ok('CA-17')

const compiten = await Promise.all([60, 70].map((importe) =>
  write(`${ruta(atomica)}/cobros`, pago(importe, 1), [200, 409])))
assert.equal(compiten.filter((x) => x.resumen).length, 1)
assert.ok((await resumen(atomica)).saldo >= 0)
await write(`${ruta(atomica)}/cobros`, pago(1, 2), 404, 'POST', tokenOtro)
const concurrente = await venta(100, { items: [linea(50), linea(100)] })
const elegibles = (await get(`${ruta(concurrente)}/retencion`)).items
await cobrar(concurrente, 10, { retencion: { itemIds: [elegibles[0].id] } })
const cobroYRetencion = await Promise.all([
  write(`${ruta(concurrente)}/cobros`, pago(84, 1), [200, 409]),
  write(`${ruta(concurrente)}/retencion`, {
    revision: 1, clave: randomUUID(), motivo: 'Concurrencia de prueba', seleccion: { itemIds: [elegibles[1].id] },
  }, [200, 409], 'PUT'),
])
assert.equal(cobroYRetencion.filter((x) => x.resumen).length, 1)
assert.ok((await resumen(concurrente)).saldo >= 0)
ok('CA-18 y aislamiento de propietario')

const idHistorico = Number(sql(`SELECT id FROM documentos WHERE codigo_generacion = ${literal(historico)}`))
assert.ok(idHistorico > 0)
const antiguo = { id: idHistorico }
const inicial = await resumen(antiguo)
assert.equal(inicial.saldo, 275.31)
assert.equal(inicial.condicionPago, null)
assert.equal((await cobros(antiguo)).total, 0)
assert.equal((await get(`${ruta(antiguo)}/json`)).resumen.pagos[0].montoPago, 100)
await write(`${ruta(antiguo)}/cobros`, pago(20, 0), 409)
await write(`${ruta(antiguo)}/condicion-pago`, { condicionPago: 'CREDITO', modalidad: 'DIAS', diasCredito: 30 })
assert.ok((await resumen(antiguo)).fechaVencimiento)
await cobrar(antiguo, 100)
await saldo(antiguo, 175.31)
const hora = (await cobros(antiguo)).items[0]
assert.equal(hora.fechaUtc, `${hoy}T14:30:45Z`)
assert.equal(hora.desfaseMinutos, -360)
assert.equal(hora.zonaHoraria, zonaHoraria)
ok('CA-19, CA-20')

const fiscal = await venta(267.31, { reteRenta: 8, items: [linea(50)] })
const itemFiscal = (await get(`${ruta(fiscal)}/retencion`)).items[0].id
await write(`${ruta(fiscal)}/cobros`, pago(100, 0, { retencion: { itemIds: [itemFiscal] } }), 400)
await cobrar(fiscal, 100, {
  retencion: { itemIds: [itemFiscal], revisionFiscalConfirmada: true, justificacion: 'Concepto adicional de prueba' },
})
await saldo(fiscal, 162.31)
assert.equal((await resumen(fiscal)).retencionFiscal, 8)
ok('Retención fiscal previa y revisión del propietario')

const movimiento = (await cobros(contado)).items[0]
const anulacion = { revision: 1, clave: randomUUID(), motivo: 'Duplicado de prueba' }
await write(`${ruta(contado)}/cobros/${movimiento.id}/anulacion`, anulacion)
assert.equal((await write(`${ruta(contado)}/cobros/${movimiento.id}/anulacion`, anulacion)).repetido, true)
await saldo(contado, 100)
assert.equal((await resumen(contado)).ultimoPagoUtc, null)
assert.equal((await cobros(contado)).items[0].importe, 100)
assert.ok((await cobros(contado)).items[0].anuladoEn)
await write(`${ruta(contado)}/cobros/${movimiento.id}`, pago(1, 2), 409, 'PUT')
await write(ruta(contado), undefined, 409, 'DELETE')
ok('Anulación, reintento y protección del historial')

const ccf = await venta(100)
const referencia = (dte) => ({
  tipoDocumento: '03', tipoGeneracion: 2, numeroDocumento: dte.codigoGeneracion.toLowerCase(), fechaEmision: hoy,
})
async function emitirNota(total, destinos) {
  return importar(documento('05', total, {
    relacionados: destinos.map(referencia),
    items: [linea(total, { numeroDocumento: destinos[0].codigoGeneracion })],
  }))
}
const nota = await emitirNota(25, [ccf])
assert.equal((await get(`${ruta(nota)}/aplicacion`)).documentoId, ccf.id)
const aplicar = { revision: 0, clave: randomUUID(), accion: 'aplicar' }
const notasRepetidas = await Promise.all([
  write(`${ruta(nota)}/aplicacion`, aplicar, 200, 'PUT'),
  write(`${ruta(nota)}/aplicacion`, aplicar, 200, 'PUT'),
])
assert.equal(notasRepetidas.filter((x) => x.repetido).length, 1)
await saldo(ccf, 75)
assert.equal((await resumen(ccf)).ultimoPagoUtc, null)
assert.equal((await get(`${ruta(ccf)}/notas-credito`)).items[0].estado, 'APLICADA')
const retiro = { revision: 1, clave: randomUUID(), accion: 'retirar', motivo: 'Retiro de prueba' }
await write(`${ruta(nota)}/aplicacion`, retiro, 200, 'PUT')
assert.equal((await write(`${ruta(nota)}/aplicacion`, retiro, 200, 'PUT')).repetido, true)
await saldo(ccf, 100)
await write(ruta(nota), undefined, 409, 'DELETE')
const multiple = await emitirNota(25, [ccf, credito])
assert.match((await get(`${ruta(multiple)}/aplicacion`)).motivo, /más de un documento/)
await write(`${ruta(multiple)}/aplicacion`, { ...aplicar, revision: 2, clave: randomUUID() }, 409, 'PUT')
await cobrar(ccf, 80)
await write(`${ruta(nota)}/aplicacion`, { ...aplicar, revision: 3, clave: randomUUID() }, 409, 'PUT')
await saldo(ccf, 20)
const combinado = await venta(100, { items: [linea(50)] })
const notaCombinada = await emitirNota(25, [combinado])
await write(`${ruta(notaCombinada)}/aplicacion`, { revision: 0, clave: randomUUID(), accion: 'aplicar' }, 200, 'PUT')
const itemCombinado = (await get(`${ruta(combinado)}/retencion`)).items[0].id
await cobrar(combinado, 70, { retencion: { itemIds: [itemCombinado] } })
await saldo(combinado, 0)
await write(`${ruta(combinado)}/retencion`, {
  revision: 2, clave: randomUUID(), motivo: 'Corrección de prueba', seleccion: { itemIds: [] },
}, 200, 'PUT')
assert.equal((await resumen(combinado)).totalNotas, 25)
await saldo(combinado, 5)
ok('Notas de crédito, concurrencia, retiro y saldo insuficiente')

const rutaReporte = (dte) => `/api/reportes/ventas/${dte.id}`
const reporte = await get(rutaReporte(combinado))
assert.equal(reporte.resumen.saldo, 5)
assert.equal(reporte.resumen.totalCobrado, 70)
assert.equal(reporte.resumen.totalNotas, 25)
assert.equal(reporte.cobros.length, 1)
await write(`${rutaReporte(combinado)}/excel?version=anterior`, undefined, 409, 'GET')
await write(rutaReporte(combinado), undefined, 404, 'GET', tokenOtro)
await write(rutaReporte(notaCombinada), undefined, 404, 'GET')
assert.ok((await get('/api/dte?soloVentas=true')).items.every((dte) => ['01', '03'].includes(dte.tipoDte)))
ok('Reportes limitados al propietario y a ventas, con versión de exportación')

// Saldo y estado de cobro del listado, su resumen y la ficha de cliente, contrastados con el resumen de cada venta.
const vencida = await venta(50)
sql(`UPDATE documento_condiciones_pago SET condicion = 'CREDITO', fecha_vencimiento = current_date - 5
  WHERE documento_id = ${Number(vencida.id)}`)
const listado = await get('/api/dte?incluirResumen=true&pageSize=100')
assert.ok(listado.total <= 100)
const ventas = []
for (const d of listado.items.filter((x) => ['01', '03'].includes(x.tipoDte))) ventas.push({ ...d, r: await resumen(d) })
const cumple = {
  PENDIENTE: (v) => v.r.saldo > 0 && v.r.totalCobrado === 0,
  PARCIAL: (v) => v.r.saldo > 0 && v.r.totalCobrado > 0,
  VENCIDO: (v) => v.r.vencido,
  PAGADO: (v) => v.r.saldo <= 0,
}
const centavos = (lista) => Math.round(lista.reduce((s, v) => s + (v.r.saldo > 0 ? v.r.saldo : 0), 0) * 100)
const totalResumen = (totales, campo) => Math.round(totales.reduce((s, t) => s + t[campo], 0) * 100)
assert.equal(listado.resumen.conteos.todos, listado.total)
assert.equal(totalResumen(listado.resumen.totales, 'saldoPendiente'), centavos(ventas))
assert.equal(totalResumen(listado.resumen.totales, 'saldoVencido'), centavos(ventas.filter(cumple.VENCIDO)))
for (const [estado, prueba] of Object.entries(cumple)) {
  const esperadas = ventas.filter(prueba)
  assert.ok(esperadas.length > 0, `Sin casos ${estado}`)
  const filtrado = await get(`/api/dte?estadoCobro=${estado.toLowerCase()}&incluirResumen=true&pageSize=100`)
  assert.deepEqual(filtrado.items.map((x) => x.id).sort(), esperadas.map((x) => x.id).sort(), estado)
  assert.equal(filtrado.total, esperadas.length)
  assert.equal(listado.resumen.conteos[estado.toLowerCase()], esperadas.length)
  assert.deepEqual(filtrado.resumen.conteos, listado.resumen.conteos)
  assert.equal(totalResumen(filtrado.resumen.totales, 'saldoPendiente'), centavos(esperadas))
  const pagina = await get(`/api/dte?estadoCobro=${estado}&pageSize=1&page=2`)
  assert.equal(pagina.total, esperadas.length)
  assert.equal(pagina.items.length, esperadas.length > 1 ? 1 : 0)
  assert.equal(pagina.resumen, undefined)
}
const combinadoFiltro = await get('/api/dte?estadoCobro=VENCIDO&condicionPago=CONTADO&incluirResumen=true')
assert.equal(combinadoFiltro.total, 0)
assert.equal(combinadoFiltro.resumen.conteos.vencido, 0)
await write('/api/dte?estadoCobro=OTRO', undefined, 400, 'GET')
assert.equal((await get('/api/dte?incluirResumen=true', tokenOtro)).resumen.conteos.todos, 0)
const ficha = await write('/api/clientes',
  { datos: { nombre: 'Receptor de prueba', tipoDocumento: '36', numeroDocumento: '22222222222222' } })
const delCliente = ventas.filter((v) => v.receptorNit === '22222222222222')
const cartera = await get(`/api/clientes/${ficha.id}/cartera`)
assert.equal(totalResumen(cartera.totales, 'saldoPendiente'), centavos(delCliente))
assert.equal(totalResumen(cartera.totales, 'saldoVencido'), centavos(delCliente.filter(cumple.VENCIDO)))
assert.equal(cartera.totales.reduce((s, t) => s + t.documentos, 0), delCliente.filter((v) => v.r.saldo > 0).length)
// La ficha es común a las cuentas sin empresa, pero el saldo sale solo de los documentos de quien consulta.
assert.deepEqual((await get(`/api/clientes/${ficha.id}/cartera`, tokenOtro)).totales, [])
await write('/api/clientes/999999/cartera', undefined, 404, 'GET')
ok('Filtro por estado de cobro, resumen de cartera, conteos y saldo en la ficha del cliente')

function dteFiscal(tipo, base, iva, cliente, nit, ambiente = '01') {
  const factura = tipo === '01'
  const bruto = base + iva
  const gravada = factura ? bruto : base
  const doc = documento(tipo, bruto, { items: [linea(gravada, factura ? { ivaItem: iva } : {})] })
  doc.identificacion.ambiente = ambiente
  doc.receptor = { nit, nombre: cliente }
  Object.assign(doc.resumen, { totalGravada: gravada, totalNoSuj: 0, totalExenta: 0, subTotal: gravada, totalDescu: 0 })
  if (!factura) doc.resumen.tributos = [{ codigo: '59', valor: 0.5 }, { codigo: '20', valor: iva }]
  return doc
}

const docFiscal = dteFiscal('03', 300, 39, 'Cliente mayor', '33333333333333')
docFiscal.cuerpoDocumento = [{ ...linea(120), numItem: 1 }, { ...linea(180), numItem: 2 }]
docFiscal.receptor.nrc = '001234-5'
const primeraFiscal = await importar(docFiscal)
const segundaFiscal = await importar(dteFiscal('01', 100, 13, 'Cliente menor', '44444444444444'))
const [itemMarcado] = (await get(`${ruta(primeraFiscal)}/retencion`)).items
await cobrar(primeraFiscal, 30, { retencion: { itemIds: [itemMarcado.id] } })
const [itemRetirado] = (await get(`${ruta(segundaFiscal)}/retencion`)).items
await cobrar(segundaFiscal, 5, { retencion: { itemIds: [itemRetirado.id] } })
await write(`${ruta(segundaFiscal)}/retencion`, {
  revision: 1, clave: randomUUID(), motivo: 'Retirar retención del reporte de prueba', seleccion: { itemIds: [] },
}, 200, 'PUT')
const notaFiscal = dteFiscal('05', 50, 6.5, 'Cliente mayor', '33333333333333')
notaFiscal.receptor = { nombre: 'Cliente mayor', tipoDocumento: '36', numDocumento: '3333-333333-3333' }
notaFiscal.documentoRelacionado = [{ tipoDocumento: '03', tipoGeneracion: 2, numeroDocumento: primeraFiscal.codigoGeneracion, fechaEmision: hoy }]
const notaMismoCliente = await importar(notaFiscal)
assert.equal(sql(`SELECT COUNT(DISTINCT receptor_id) FROM documentos WHERE id IN (${primeraFiscal.id}, ${notaMismoCliente.id})`), '2')
const docOtro = dteFiscal('03', 1000, 130, 'Solo otro propietario', '55555555555555')
docOtro.receptor = { nombre: 'Solo otro propietario', tipoDocumento: '36', numDocumento: '55555555555555' }
docOtro.resumen.reteRenta = 3
docOtro.resumen.montoTotalOperacion += 3
await write('/api/dte', { documento: docOtro, condicionPago: 'CONTADO' }, 201, 'POST', tokenOtro)
const reporteGeneral = `/api/reportes/ventas/general?desde=${hoy}&hasta=${hoy}&ambiente=01`
const calculado = await get(reporteGeneral)
const [resultado] = calculado.grupos
assert.equal(calculado.grupos.length, 1)
assert.equal(resultado.ventas, 2)
assert.equal(resultado.notas, 1)
assert.equal(resultado.ingresosNetos, 350)
assert.equal(resultado.ivaNeto, 45.5)
assert.equal(resultado.ivaPorPagar, resultado.ivaNeto)
assert.equal(resultado.rentaRetenidaItems, 12)
assert.equal(resultado.rentaRetenidaDte, 0)
assert.equal(resultado.totalPagarDte, 452)
assert.equal(resultado.cobradoAlCorte, 35)
assert.equal(resultado.notasAplicadasAlSaldo, 0)
assert.equal(resultado.saldoAlCorte, 405)
assert.equal(resultado.desgloseSaldo.baseSinIva, 358.41)
assert.equal(resultado.desgloseSaldo.iva, 46.59)
assert.equal(resultado.desgloseSaldo.otrosImportes, 0)
assert.equal(resultado.desgloseSaldo.sinDesglose, 0)
assert.equal(resultado.desgloseSaldo.prorrateado, true)
assert.deepEqual(resultado.clientes.map(({ nombre, comprasNetas }) => [nombre, comprasNetas]), [['Cliente mayor', 250], ['Cliente menor', 100]])
const [grupoOtro] = (await get(reporteGeneral, tokenOtro)).grupos
assert.equal(grupoOtro.ventas, 1)
assert.equal(grupoOtro.ingresosNetos, 1000)
assert.equal(grupoOtro.rentaRetenidaItems, 0)
assert.equal(grupoOtro.desgloseSaldo.baseSinIva, 1000)
assert.equal(grupoOtro.desgloseSaldo.iva, 130)
assert.equal(grupoOtro.desgloseSaldo.prorrateado, false)
const filtroPorCliente = await get(`${reporteGeneral}&cliente=3333-333333-3333`)
assert.equal(filtroPorCliente.grupos[0].ingresosNetos, 250)
assert.equal(filtroPorCliente.grupos[0].ivaPorPagar, 32.5)
assert.equal(filtroPorCliente.grupos[0].rentaRetenidaItems, 12)
assert.equal((await get(`${reporteGeneral}&cliente=menor`)).grupos[0].rentaRetenidaItems, 0)
assert.equal((await get(`${reporteGeneral}&numeroControl=${primeraFiscal.numeroControl}`)).grupos[0].ingresosNetos, 300)
assert.equal((await get(`${reporteGeneral}&emisor=desconocido`)).grupos.length, 0)
const clientesResumen = '/api/reportes/ventas/general/clientes'
const opcionesClientes = await get(`${clientesResumen}?nombre=cliente`)
assert.deepEqual(opcionesClientes.clientes.map((cliente) => cliente.nombre), ['Cliente mayor', 'Cliente menor'])
assert.equal(opcionesClientes.hayMas, false)
assert.equal((await get(`${clientesResumen}?nombre=33333333333333`)).clientes.length, 0)
const [clienteExacto] = opcionesClientes.clientes
const resumenClienteExacto = await get(`${reporteGeneral}&clienteId=${clienteExacto.id}`)
assert.equal(resumenClienteExacto.clienteSeleccionado, 'Cliente mayor')
assert.equal(resumenClienteExacto.grupos[0].ingresosNetos, 250)
assert.equal((await get(`${reporteGeneral}&clienteId=${clienteExacto.id}&nitCliente=4444`)).grupos.length, 0)
assert.equal((await get(`${reporteGeneral}&nitCliente=4444-444444-4444`)).grupos[0].ingresosNetos, 100)
assert.equal((await get(`${reporteGeneral}&nitCliente=555-555`, tokenOtro)).grupos[0].ingresosNetos, 1000)
assert.equal((await get(`${reporteGeneral}&clienteId=${clienteExacto.id}`, tokenOtro)).clienteSeleccionado, null)
assert.deepEqual((await get(`${clientesResumen}?nombre=cliente`, tokenOtro)).clientes, [])
await write(`${reporteGeneral}&nitCliente=Mayor`, undefined, 400, 'GET')
assert.ok((await get(reporteGeneral.replace('ambiente=01', 'ambiente=00'))).grupos.some((g) => g.dteSinIva > 0))
const [saldoConNota] = (await get(`${reporteGeneral.replace('ambiente=01', 'ambiente=00')}&numeroControl=${combinado.numeroControl}`)).grupos
assert.equal(saldoConNota.notasAplicadasAlSaldo, 25)
assert.equal(saldoConNota.saldoAlCorte, 5)
assert.equal(saldoConNota.desgloseSaldo.baseSinIva, null)
assert.equal(saldoConNota.desgloseSaldo.iva, null)
assert.equal(saldoConNota.desgloseSaldo.sinDesglose, 5)
await write('/api/reportes/ventas/general?desde=2026-02-02&hasta=2026-02-01', undefined, 400, 'GET')
await write(reporteGeneral.replace('/general?', '/general/excel?') + '&version=anterior', undefined, 409, 'GET')
ok('Resumen general por período y propietario, notas, ranking, filtros y estimaciones fiscales')

const rutaRetenciones = reporteGeneral.replace('/ventas/general', '/retenciones')
const reporteRetenciones = await get(rutaRetenciones)
assert.deepEqual(reporteRetenciones.documentos.map((d) => [d.numeroControl, d.cliente, d.nit, d.nrc, d.retencion]),
  [[primeraFiscal.numeroControl, 'Cliente mayor', '33333333333333', '001234-5', 12]])
assert.deepEqual(reporteRetenciones.totales, [{ moneda: 'USD', totalRetenido: 12 }])
assert.equal((await get(`${rutaRetenciones}&cliente=0012345`)).documentos.length, 1)
assert.equal((await get(`${rutaRetenciones}&cliente=menor`)).totales[0].totalRetenido, 0)
// La retención declarada en el JSON sin ítems registrados no forma parte del reporte por ítems.
assert.equal((await get(rutaRetenciones, tokenOtro)).documentos.length, 0)
const [retencionMixta] = (await get(`${rutaRetenciones.replace('ambiente=01', 'ambiente=00')}&numeroControl=${fiscal.numeroControl}`)).documentos
assert.equal(retencionMixta.retencion, 5)
assert.equal((await get('/api/reportes/retenciones?desde=2000-01-01&hasta=2000-01-31')).documentos.length, 0)
await api(rutaRetenciones, { expected: 401 })
await write(rutaRetenciones.replace('/retenciones?', '/retenciones/excel?') + '&version=anterior', undefined, 409, 'GET')
ok('Retenciones del período, NRC y NIT del DTE, vigencia, fuentes y aislamiento')

if (process.env.COBROS_TEST_FRONTEND_URL) {
  const frontend = new URL(process.env.COBROS_TEST_FRONTEND_URL)
  if (frontend.hostname !== '127.0.0.1') throw new Error('La interfaz de prueba debe ser local.')
  const { chromium } = await import('playwright-core')
  const pruebaUi = await venta(100, { items: [linea(80)] })
  assert.equal((await get(rutaReporte(pruebaUi))).cobros.length, 0)
  const browser = await chromium.launch({ executablePath: process.env.COBROS_TEST_CHROMIUM, headless: true })
  try {
    const desktop = await browser.newContext({ timezoneId: zonaHoraria, viewport: { width: 1360, height: 900 } })
    const page = await desktop.newPage()
    await page.goto(new URL('/login', frontend).href)
    await page.locator('#login-email').fill(admin.email)
    await page.locator('#login-password').fill(admin.password)
    await page.locator('button[type=submit]').click()
    const configPage = await browser.newPage()
    await configPage.goto(new URL('/login', frontend).href)
    await configPage.locator('#login-email').fill(configuracion.email)
    await configPage.locator('#login-password').fill(configuracion.password)
    await configPage.locator('button[type=submit]').click()
    await configPage.getByRole('main').getByRole('button', { name: 'Abrir Configuraciones', exact: true }).click()
    await configPage.getByRole('button', { name: 'Formas de pago', exact: true }).click()
    await configPage.getByText('01 · Billetes y monedas', { exact: true }).waitFor()
    await configPage.getByRole('button', { name: 'Cerrar', exact: true }).click()
    await configPage.getByRole('button', { name: 'Instituciones bancarias', exact: true }).click()
    await configPage.getByText('Banco de prueba', { exact: true }).waitFor()
    await configPage.close()
    await page.getByRole('main').getByRole('button', { name: 'Abrir Cuentas por cobrar', exact: true }).click()
    await page.getByRole('button', { name: 'DTE Registrados', exact: true }).click()
    const botonSaldo = page.getByRole('button', { name: `Ver saldo de ${pruebaUi.numeroControl}: USD 100.00` })
    await botonSaldo.waitFor()
    const tarjeta = page.getByRole('listitem').filter({ has: botonSaldo })
    const totalPos = await tarjeta.getByText(/^Total\s/).first().boundingBox()
    const saldoPos = await botonSaldo.boundingBox()
    assert.ok(totalPos && saldoPos && saldoPos.x > totalPos.x
      && totalPos.y >= saldoPos.y && totalPos.y < saldoPos.y + saldoPos.height,
    'El total y el saldo deben aparecer juntos en la tarjeta.')
    const etiquetaSaldo = await botonSaldo.getAttribute('aria-label')
    await botonSaldo.click()
    const resumenVenta = page.getByRole('dialog', { name: 'Resumen de la venta' })
    await resumenVenta.getByText('Saldo a la fecha', { exact: true }).first().waitFor()
    await resumenVenta.getByText('Todavía no hay cobros registrados.', { exact: true }).waitFor()
    assert.equal(await page.getByRole('heading', { name: 'Selecciona un DTE para continuar' }).count(), 1)
    await page.keyboard.press('Escape')
    await resumenVenta.waitFor({ state: 'hidden' })
    await page.waitForTimeout(300)
    await page.waitForFunction((label) => document.activeElement?.getAttribute('aria-label') === label,
      etiquetaSaldo, { timeout: 5000 })
    await page.getByRole('button').filter({ hasText: pruebaUi.numeroControl }).first().click()
    await page.getByRole('button', { name: 'Registrar cobro', exact: true }).click()
    await page.locator('#cobro-retencion').click()
    await page.locator('[role="option"][data-valor="si"]').click()
    await page.getByText('1. Servicio de prueba', { exact: true }).click()
    await page.locator('#cobro-forma').click()
    await page.locator(`[role="option"][data-valor="${forma('01')}"]`).click()
    await page.locator('#cobro-importe').fill('30')
    await page.locator('#cobro-comentario').fill('Abono de prueba')
    await page.locator('#cobro-fecha').fill(`${hoy}T08:30:45`)
    await page.getByRole('button', { name: 'Revisar y confirmar' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click()
    await saldo(pruebaUi, 100)
    await page.getByRole('button', { name: 'Revisar y confirmar' }).click()
    await page.getByRole('alertdialog').getByRole('button').last().click()
    await page.getByText('Operación guardada', { exact: true }).waitFor()
    await saldo(pruebaUi, 62)
    await page.getByRole('button', { name: `Ver saldo de ${pruebaUi.numeroControl}: USD 62.00` }).click()
    await resumenVenta.getByText('$30.00 · Billetes y monedas', { exact: true }).waitFor()
    await resumenVenta.getByText('$62.00', { exact: true }).waitFor()
    assert.equal(await resumenVenta.getByRole('button', { name: 'Editar', exact: true }).count(), 0)
    await resumenVenta.getByRole('button', { name: 'Cerrar', exact: true }).last().click()

    await page.getByRole('tab', { name: 'Reportes', exact: true }).click()
    const [anio, mes] = hoy.split('-')
    const inicioMes = `${anio}-${mes}-01`
    const finMes = new Date(Date.UTC(Number(anio), Number(mes), 0)).toISOString().slice(0, 10)
    const [consultaInicial] = await Promise.all([
      page.waitForRequest((request) => {
        const url = new URL(request.url())
        return url.pathname === '/api/dte' && url.searchParams.get('soloVentas') === 'true'
      }),
      page.getByRole('button', { name: /Resumen de venta/ }).click(),
    ])
    const rangoConsultado = new URL(consultaInicial.url()).searchParams
    assert.equal(rangoConsultado.get('fechaDesde'), inicioMes)
    assert.equal(rangoConsultado.get('fechaHasta'), finMes)
    const dialogoReporte = page.getByRole('region', { name: 'Resumen de venta' })
    assert.equal(await dialogoReporte.getByLabel('Emisión desde').inputValue(), inicioMes.split('-').reverse().join('/'))
    assert.equal(await dialogoReporte.getByLabel('Emisión hasta').inputValue(), finMes.split('-').reverse().join('/'))
    await dialogoReporte.getByLabel('Número de control').fill(pruebaUi.numeroControl)
    await dialogoReporte.getByRole('button', { name: 'Buscar ventas' }).click()
    await dialogoReporte.getByRole('button').filter({ hasText: pruebaUi.numeroControl }).click()
    await dialogoReporte.getByText('Saldo a la fecha', { exact: true }).waitFor()
    await dialogoReporte.getByText('$62.00', { exact: true }).waitFor()
    await dialogoReporte.getByText('Abono de prueba', { exact: true }).waitFor()
    for (const [formato, extension, firma] of [['Excel', 'xlsx', 'PK'], ['PDF', 'pdf', '%PDF-']]) {
      const [descarga] = await Promise.all([
        page.waitForEvent('download'),
        dialogoReporte.getByRole('button', { name: `Descargar ${formato}` }).click(),
      ])
      assert.equal(await descarga.failure(), null)
      assert.match(descarga.suggestedFilename(), new RegExp(`\\.${extension}$`))
      assert.ok((await readFile(await descarga.path())).subarray(0, firma.length).equals(Buffer.from(firma)))
      if (process.env.COBROS_TEST_OUTPUT)
        await descarga.saveAs(join(process.env.COBROS_TEST_OUTPUT, `resumen-venta.${extension}`))
    }
    ok('Selección, resumen y descargas de Excel y PDF desde Reportes')
    await dialogoReporte.getByRole('button', { name: 'Volver a reportes', exact: true }).click()
    await page.getByRole('button', { name: /Resumen general de ventas/ }).click()
    const dialogoGeneral = page.getByRole('region', { name: 'Resumen general de ventas' })
    await dialogoGeneral.getByLabel('Emisión desde').fill(hoy)
    await dialogoGeneral.getByLabel('Emisión hasta').fill(hoy)
    const comboCliente = dialogoGeneral.getByRole('combobox', { name: 'Cliente', exact: true })
    const buscarCliente = dialogoGeneral.getByRole('combobox', { name: 'Buscar cliente' })
    await comboCliente.click()
    await buscarCliente.waitFor()
    await page.keyboard.press('Escape')
    await buscarCliente.waitFor({ state: 'hidden' })
    assert.ok(await dialogoGeneral.isVisible())
    await comboCliente.click()
    await buscarCliente.fill('Cliente mayor')
    await dialogoGeneral.getByRole('option', { name: /Cliente mayor/ }).click()
    await dialogoGeneral.getByRole('button', { name: 'Consultar período' }).click()
    await dialogoGeneral.getByText('Cliente mayor', { exact: true }).waitFor()
    assert.equal(await dialogoGeneral.getByText('Cliente menor', { exact: true }).count(), 0)
    await dialogoGeneral.getByLabel('NIT del cliente').fill('4444-444444-4444')
    await dialogoGeneral.getByRole('button', { name: 'Consultar período' }).click()
    await dialogoGeneral.getByText('No hay DTE que coincidan con los filtros.', { exact: true }).waitFor()
    await dialogoGeneral.getByRole('button', { name: 'Quitar selección de cliente' }).click()
    await dialogoGeneral.getByRole('button', { name: 'Consultar período' }).click()
    await buscarCliente.waitFor({ state: 'hidden' })
    await dialogoGeneral.getByText('Cliente menor', { exact: true }).waitFor()
    assert.equal(await dialogoGeneral.getByText('Cliente mayor', { exact: true }).count(), 0)
    await dialogoGeneral.getByLabel('NIT del cliente').clear()
    await dialogoGeneral.getByRole('button', { name: 'Consultar período' }).click()
    const seccionVentas = dialogoGeneral.getByRole('region', { name: 'Ventas del período sin IVA' })
    const seccionCobros = dialogoGeneral.getByRole('region', { name: 'Cobros y saldo al corte' })
    const seccionImpuestos = dialogoGeneral.getByRole('region', { name: 'Impuestos y retenciones' })
    await seccionVentas.getByText('$350.00', { exact: true }).waitFor()
    await seccionCobros.getByText('$452.00', { exact: true }).waitFor()
    await seccionCobros.getByText('$405.00', { exact: true }).waitFor()
    await seccionCobros.getByText('$358.41', { exact: true }).waitFor()
    await seccionCobros.getByText('$46.59', { exact: true }).waitFor()
    await seccionImpuestos.getByText('$45.50', { exact: true }).waitFor()
    await seccionImpuestos.getByText('$12.00', { exact: true }).waitFor()
    assert.equal(await dialogoGeneral.getByRole('button', { name: 'Calcular estimaciones' }).count(), 0)
    for (const [formato, extension, firma] of [['Excel', 'xlsx', 'PK'], ['PDF', 'pdf', '%PDF-']]) {
      const [descarga] = await Promise.all([
        page.waitForEvent('download'),
        dialogoGeneral.getByRole('button', { name: `Descargar ${formato}` }).click(),
      ])
      assert.equal(await descarga.failure(), null)
      assert.equal(descarga.suggestedFilename(), `Resumen-general-${hoy}_${hoy}.${extension}`)
      assert.ok((await readFile(await descarga.path())).subarray(0, firma.length).equals(Buffer.from(firma)))
      if (process.env.COBROS_TEST_OUTPUT)
        await descarga.saveAs(join(process.env.COBROS_TEST_OUTPUT, `resumen-general.${extension}`))
    }
    if (process.env.COBROS_TEST_OUTPUT)
      await page.screenshot({ path: join(process.env.COBROS_TEST_OUTPUT, 'resumen-general-desktop.png') })
    ok('Filtros y descargas del resumen general desde el navegador')
    await dialogoGeneral.getByRole('button', { name: 'Volver a reportes', exact: true }).click()
    await page.getByRole('button', { name: /DTE con retenciones de renta/ }).click()
    const dialogoRetenciones = page.getByRole('region', { name: 'DTE con retenciones de renta' })
    await dialogoRetenciones.getByLabel('Emisión desde').fill(hoy)
    await dialogoRetenciones.getByLabel('Emisión hasta').fill(hoy)
    await dialogoRetenciones.getByLabel('Cliente o documento').fill('0012345')
    await dialogoRetenciones.getByRole('button', { name: 'Consultar período' }).click()
    const listaRetenciones = dialogoRetenciones.getByRole('list', { name: 'DTE con retención' })
    await listaRetenciones.getByText(primeraFiscal.numeroControl, { exact: true }).waitFor()
    await listaRetenciones.getByText('001234-5', { exact: true }).waitFor()
    await listaRetenciones.getByText('33333333333333', { exact: true }).waitFor()
    const totalRetenciones = dialogoRetenciones.getByRole('region', { name: 'Retención total del período' })
    await totalRetenciones.getByText('$12.00', { exact: true }).waitFor()
    for (const [formato, extension, firma] of [['Excel', 'xlsx', 'PK'], ['PDF', 'pdf', '%PDF-']]) {
      const [descarga] = await Promise.all([
        page.waitForEvent('download'),
        dialogoRetenciones.getByRole('button', { name: `Descargar ${formato}` }).click(),
      ])
      assert.equal(await descarga.failure(), null)
      assert.equal(descarga.suggestedFilename(), `Retenciones-renta-${hoy}_${hoy}.${extension}`)
      assert.ok((await readFile(await descarga.path())).subarray(0, firma.length).equals(Buffer.from(firma)))
      if (process.env.COBROS_TEST_OUTPUT)
        await descarga.saveAs(join(process.env.COBROS_TEST_OUTPUT, `retenciones-renta.${extension}`))
    }
    if (process.env.COBROS_TEST_OUTPUT)
      await page.screenshot({ path: join(process.env.COBROS_TEST_OUTPUT, 'retenciones-desktop.png') })
    ok('Consulta, total y exportaciones del reporte de retenciones desde el navegador')
    const mobile = await browser.newContext({ timezoneId: 'America/New_York', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    await mobile.addCookies(await desktop.cookies())
    const mobilePage = await mobile.newPage()
    await mobilePage.goto(new URL('/login', frontend).href)
    await mobilePage.getByRole('main').getByRole('button', { name: 'Abrir Cuentas por cobrar', exact: true }).click()
    await mobilePage.getByRole('button', { name: 'DTE Registrados', exact: true }).click()
    await mobilePage.getByRole('button', { name: `Ver saldo de ${pruebaUi.numeroControl}: USD 62.00` }).click()
    await mobilePage.getByText('08:30:45 (UTC-06:00)', { exact: false }).last().waitFor()
    assert.ok(await mobilePage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await mobilePage.keyboard.press('Escape')
    await mobilePage.getByRole('tab', { name: 'Reportes', exact: true }).click()
    await mobilePage.getByRole('button', { name: /Resumen general de ventas/ }).click()
    const resumenMovil = mobilePage.getByRole('region', { name: 'Resumen general de ventas' })
    await resumenMovil.getByRole('button', { name: 'Descargar Excel' }).waitFor()
    assert.ok(await resumenMovil.evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth &&
      [...dialog.querySelectorAll('input, select')].every((input) => input.getBoundingClientRect().right <= dialog.getBoundingClientRect().right)))
    await resumenMovil.getByRole('button', { name: 'Volver a reportes', exact: true }).click()
    await mobilePage.getByRole('button', { name: /DTE con retenciones de renta/ }).click()
    const retencionesMovil = mobilePage.getByRole('region', { name: 'DTE con retenciones de renta' })
    await retencionesMovil.getByText('001234-5', { exact: true }).waitFor()
    assert.ok(await retencionesMovil.evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth))
    ok('Modal de saldo, abonos y actualización del listado en escritorio y móvil')
  } finally {
    await browser.close()
  }
}

sql(`
  INSERT INTO documentos (usuario_id, tipo_dte, version, ambiente, numero_control, codigo_generacion, fecha_emision,
    hora_emision, tipo_moneda, emisor_id, receptor_id, monto_total_operacion, total_pagar, total_letras,
    json_original, hash_sha256, estado, created_at, updated_at)
  SELECT usuario_id, '03', 4, ambiente, 'CARGA-PRUEBA-' || g, md5('cobros-' || g)::uuid::text, fecha_emision,
    hora_emision, tipo_moneda, emisor_id, receptor_id, 100, 100, total_letras,
    json_original, md5('carga-' || g), estado, now(), now()
  FROM documentos CROSS JOIN generate_series(1, 2000) g WHERE id = ${idHistorico};
  ANALYZE documentos;
`)
const pagina = await get('/api/dte?numeroControl=CARGA-PRUEBA&page=2&pageSize=20')
assert.equal(pagina.total, 2000)
assert.equal(pagina.items.length, 20)
const lectura = JSON.parse(sql(`
  EXPLAIN (ANALYZE, FORMAT JSON)
  SELECT importe FROM cobros_documentos WHERE documento_id = ${Number(parcial.id)}
  ORDER BY fecha_utc DESC, id DESC LIMIT 10
`))[0]
assert.equal(lectura.Plan['Actual Rows'], 3)
ok(`Paginación de 2.000 DTE y plan de historial revisado (${lectura['Execution Time']} ms en PostgreSQL)`)
