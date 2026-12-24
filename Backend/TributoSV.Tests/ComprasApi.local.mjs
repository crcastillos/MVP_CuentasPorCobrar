import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

const apiUrl = new URL(process.env.COMPRAS_PRUEBAS_API ?? 'http://127.0.0.1:55484/')
assert.equal(apiUrl.hostname, '127.0.0.1', 'La suite requiere una instancia local de pruebas')
const secret = process.env.COMPRAS_PRUEBAS_JWT ?? readFileSync('node_modules/.cache/erp-compras-backend-pruebas.key', 'utf8').trim()
const makeToken = sub => {
  const encode = object => Buffer.from(JSON.stringify(object)).toString('base64url')
  const data = [encode({ alg: 'HS256', typ: 'JWT' }), encode({
    sub, iss: 'compras-api-local', aud: 'compras-api-local', exp: Math.floor(Date.now() / 1000) + 3600,
  })].join('.')
  return data + '.' + createHmac('sha256', secret).update(data).digest('base64url')
}
const a = makeToken('compras-a')
const a2 = makeToken('compras-a2')
const b = makeToken('compras-b')
const sinEmpresa = makeToken('compras-sin-empresa')

async function api(path, { token = a, body, status = 200, method = body === undefined ? 'GET' : 'POST' } = {}) {
  const response = await fetch(new URL('/api' + path, apiUrl), {
    method,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  assert.ok([status].flat().includes(response.status), path + ' → ' + response.status + ' ' + JSON.stringify(data))
  return { status: response.status, ...data }
}

const random = Date.now().toString().slice(-8)
const prefijo = 'IT-' + random
const sumarDia = (fecha, dias = 1) => new Date(Date.parse(fecha) + dias * 86400_000).toISOString().slice(0, 10)
const fechaLocal = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/El_Salvador' }).format(new Date())
const hoyRecepcion = sumarDia(fechaLocal)
const lista = await api('/compras/proveedores?buscar=Proveedor%20sint')
const local = lista.items.find(x => x.nit === '00000079999999')
assert.ok(local)
const historica = (await api('/compras?buscar=DTE-01-M001P001-000000000987654')).items[0]
const historicaDetalle = await api('/compras/' + historica.id)
assert.equal(historicaDetalle.origen, 'json')
assert.equal(historicaDetalle.estadoRecepcion, 'sin_clasificar')
assert.deepEqual(historicaDetalle.lineas, [])
assert.equal(historicaDetalle.datos.codigoGeneracion, '36a48baf-1242-4277-bbeb-70a4e6081c9a')
assert.equal(historicaDetalle.datos.totalExacto, '21.00')
assert.equal(historicaDetalle.impuestosExactos, null)

const paises = await api('/proveedores/paises')
assert.ok(Object.values(paises).some(x => x?.codigo === 'MX'))
const datosExtranjero = { paisCodigo: 'MX', nombreLegal: 'Proveedor extranjero ' + random, identificacionExtranjera: 'MX-' + random }
const extranjero = await api('/proveedores', { body: datosExtranjero, status: 201 })
assert.equal(extranjero.nit, null)
assert.equal(extranjero.dui, null)
assert.equal(extranjero.nrc, null)
assert.equal(extranjero.paisCodigo, 'MX')
assert.equal((await api('/proveedores/' + extranjero.id)).ficha.nombre, datosExtranjero.nombreLegal)
assert.equal((await api('/proveedores', {
  body: { ...datosExtranjero, identificacionExtranjera: ' mx-' + random + ' ' }, status: 409,
})).codigo, 'PROVEEDOR_IDENTIFICACION_DUPLICADA')
const otraEmpresa = await api('/proveedores', { token: b, body: datosExtranjero, status: 201 })
for (let i = 0; i < 2; i++) {
  const homonimo = await api('/proveedores', { body: { ...datosExtranjero, identificacionExtranjera: null }, status: 201 })
  assert.equal(homonimo.identificacionExtranjera, null)
}

function linea(cantidad = 10, importe = 25, unidad = 'Caja', destino = 'inventario') {
  return { descripcion: 'Repuesto sintético', cantidad: String(cantidad), importe: String(importe), unidad, destino }
}
function captura(numero, extras = {}) {
  return {
    proveedorId: local.id, tipo: 'Factura', numeroDocumento: numero, fechaEmision: '2026-03-01',
    moneda: 'USD', total: '25', lineas: [linea()], ...extras,
  }
}
const vistaManual = (body, status = 200, token = a) => api('/compras/manual/previsualizar', { body, status, token })
const confirma = (comprobante, status = 201, token = a) => api('/compras/manual/confirmar', { body: { comprobante }, status, token })
const guardar = async body => (await confirma((await vistaManual(body)).comprobante)).compraId
const detalle = id => api('/compras/' + id)
const monedaExtranjera = captura(prefijo + '-MX', {
  proveedorId: extranjero.id, moneda: 'MXN', total: '150.25', impuestos: '9.25', descuentos: '3', cargos: '2',
  lineas: [linea(10, 135), linea(1, 7, 'Servicio', 'gasto')],
})
const revision = await vistaManual(monedaExtranjera)
assert.equal(revision.captura.totalExacto, '150.25')
assert.equal(revision.captura.impuestosExactos, '9.25')
assert.equal(revision.captura.lineas[0].importeExacto, '135')
assert.equal((await confirma(revision.comprobante, 409, a2)).codigo, 'COMPRA_REVISION_AJENA')
await confirma(revision.comprobante, 409, b)
assert.equal((await api('/compras?buscar=' + prefijo + '-MX')).total, 0)
await vistaManual({ ...monedaExtranjera, total: '151' }, 400)
await vistaManual({ ...monedaExtranjera, proveedorId: otraEmpresa.id }, 400)
await vistaManual({ ...monedaExtranjera, lineas: [{ ...linea(), destino: null }] }, 400)
await vistaManual(monedaExtranjera, 403, sinEmpresa)
const reintentos = await Promise.all([confirma(revision.comprobante, [200, 201]), confirma(revision.comprobante, [200, 201])])
assert.deepEqual(reintentos.map(x => x.status).sort(), [200, 201])
assert.equal(reintentos[0].compraId, reintentos[1].compraId)
const mexico = await detalle(reintentos[0].compraId)
assert.equal(mexico.datos.moneda, 'MXN')
assert.equal(mexico.datos.total, 150.25)
assert.equal(mexico.datos.totalExacto, '150.25')
assert.equal(mexico.impuestosExactos, '9.25')
assert.equal(mexico.descuentosExactos, '3.00')
assert.equal(mexico.cargosExactos, '2.00')
assert.equal(mexico.datos.codigoGeneracion, null)
assert.equal(mexico.version, null)
assert.equal(mexico.tipo, 'Factura')
assert.deepEqual(mexico.lineas.map(x => x.destino), ['inventario', 'gasto'])
const filtros = await api('/compras?buscar=' + prefijo + '&origen=manual&desde=2026-03-01&hasta=2026-03-01&page=1&pageSize=10')
assert.equal(filtros.items[0].id, mexico.id)
assert.equal(filtros.items[0].total, 150.25)
assert.equal(filtros.items[0].totalExacto, '150.25')
await api('/compras/' + mexico.id, { token: b, status: 404 })

const importeExacto = '70368744177664.01'
const numeroExacto = prefijo + '-EUR-EXACTO'
const revisionExacta = await vistaManual(captura(numeroExacto, {
  proveedorId: extranjero.id, moneda: 'EUR', total: importeExacto,
  lineas: [linea(1, importeExacto, 'Servicio', 'gasto')],
}))
assert.equal(revisionExacta.captura.totalExacto, importeExacto)
assert.equal(revisionExacta.captura.lineas[0].importeExacto, importeExacto)
const compraExacta = await detalle((await confirma(revisionExacta.comprobante)).compraId)
assert.equal(compraExacta.datos.totalExacto, importeExacto)
assert.equal(compraExacta.datos.moneda, 'EUR')
assert.equal(compraExacta.lineas[0].importeExacto, importeExacto)
assert.equal(compraExacta.impuestosExactos, null)
assert.equal(compraExacta.descuentosExactos, null)
assert.equal(compraExacta.cargosExactos, null)
assert.equal(typeof compraExacta.datos.total, 'number')
assert.equal(typeof compraExacta.lineas[0].importe, 'number')
const listadoExacto = (await api('/compras?buscar=' + numeroExacto)).items[0]
assert.equal(listadoExacto.id, compraExacta.id)
assert.equal(listadoExacto.totalExacto, importeExacto)
assert.equal(typeof listadoExacto.total, 'number')

const schema = tipo => JSON.parse(readFileSync(new URL('../TributoSV.Api/Proveedores/Esquemas/' +
  (tipo === '01' ? 'fe-f-v2.json' : 'fe-ccf-v4.json'), import.meta.url), 'utf8'))
function example(s) {
  if (Object.hasOwn(s, 'const')) return s.const
  if (s.enum) return s.enum[0]
  const type = Array.isArray(s.type) ? s.type.includes('null') ? 'null' : s.type[0] : s.type
  switch (type) {
    case 'null': return null
    case 'object': return Object.fromEntries((s.required ?? []).map(key => [key, example(s.properties[key])]))
    case 'array': return Array.from({ length: s.minItems ?? 1 }, () => example(s.items))
    case 'integer':
    case 'number': return Math.max(s.minimum ?? 0, s.exclusiveMinimum === undefined ? 0 : s.exclusiveMinimum + 1)
    case 'boolean': return true
    default: return s.format === 'date' ? '2025-06-15' : 'X'.repeat(Math.max(s.minLength ?? 0, 1))
  }
}
function dte(tipo, sufijo) {
  const doc = example(schema(tipo))
  Object.assign(doc.identificacion, {
    numeroControl: 'DTE-' + tipo + '-M001P001-' + (random + String(sufijo)).padStart(15, '0'),
    codigoGeneracion: randomUUID().toUpperCase(), fecEmi: '2026-04-' + String(sufijo).padStart(2, '0'), horEmi: '08:05:00',
  })
  const fiscal = {
    nit: '00000079999999', nrc: '345678', nombre: 'Proveedor sintético local', codActividad: '62010',
    descActividad: 'Actividad de prueba', nombreComercial: null,
    direccion: { departamento: '06', municipio: '23', distrito: '03', complemento: 'Calle de prueba' },
    telefono: '22220000', correo: 'local@example.test',
  }
  doc.emisor = { ...fiscal, codEstable: null, codPuntoVenta: null }
  doc.receptor = tipo === '01' ? null : { ...fiscal, nit: '00000070000001' }
  Object.assign(doc.cuerpoDocumento[0], { cantidad: 2, uniMedida: 59, descripcion: 'Repuesto sintético', ventaGravada: 20 })
  doc.resumen.totalPagar = 20
  return doc
}
const vistaDte = doc => api('/compras/previsualizar', { body: doc })
const confirmaDte = (v, status = 201, destino = 'inventario') => api('/compras/confirmar', {
  status, body: { comprobante: v.comprobante, confirmarReceptor: true, lineas: v.lineas.map(x => ({ numero: x.numero, destino })) },
})
const manualDte = d => captura(d.identificacion.numeroControl, {
  tipo: d.identificacion.tipoDte, fechaEmision: d.identificacion.fecEmi, total: '20', lineas: [linea(2, 20, '59')],
})
const dte01 = dte('01', 1)
const dte03 = dte('03', 2)
const primeroManual = await guardar(manualDte(dte01))
const encontradoManual = await confirmaDte(await vistaDte(dte01), 409)
assert.equal(encontradoManual.codigo, 'COMPRA_REGISTRADA')
assert.equal(encontradoManual.recursoId, primeroManual)
assert.equal((await detalle(primeroManual)).origen, 'manual')
const vista03 = await vistaDte({ dteJson: JSON.stringify(dte03) })
assert.equal(vista03.datos.total, 20)
assert.equal(vista03.datos.totalExacto, '20')
assert.equal(vista03.lineas[0].importeExacto, '20')
const primeroJson = (await confirmaDte(vista03)).compraId
assert.equal((await detalle(primeroJson)).version, 4)
assert.equal((await detalle(primeroJson)).datos.totalExacto, '20.00')
assert.equal((await confirma((await vistaManual(manualDte(dte03))).comprobante, 409)).recursoId, primeroJson)
assert.equal((await confirma((await vistaManual({ ...manualDte(dte03), lineas: [linea(2, 20, 'Caja')] })).comprobante, 409)).codigo,
  'COMPRA_DATOS_DISTINTOS')
assert.equal((await confirmaDte(vista03, 409, 'gasto')).codigo, 'COMPRA_DATOS_DISTINTOS')
const ambiguo = { ...manualDte(dte03), numeroDocumento: dte03.identificacion.numeroControl.replaceAll('-', '/') }
const revisar = await confirma((await vistaManual(ambiguo)).comprobante, 409)
assert.equal(revisar.codigo, 'COMPRA_COINCIDENCIA_PROBABLE')
assert.equal(revisar.recursoId, primeroJson)
const carreraDte = dte('01', 3)
const [vDte, vManual] = await Promise.all([vistaDte(carreraDte), vistaManual(manualDte(carreraDte))])
const carrera = await Promise.all([confirmaDte(vDte, [201, 409]), confirma(vManual.comprobante, [201, 409])])
assert.deepEqual(carrera.map(x => x.status).sort(), [201, 409])
assert.equal(carrera.find(x => x.status === 409).recursoId, carrera.find(x => x.status === 201).compraId)
const soloJson01 = await vistaDte(dte('01', 4))
const soloJson01Id = (await confirmaDte(soloJson01)).compraId
assert.equal((await detalle(soloJson01Id)).version, 2)
assert.equal((await confirmaDte(soloJson01, 409)).recursoId, soloJson01Id)

const cxp = (id, token = a, status = 200) => api('/cuentas-por-pagar/' + id, { token, status })
const revisarCxP = (id, body, status = 200, token = a) =>
  api('/compras/' + id + '/situacion-financiera', { method: 'PUT', body, status, token })
const fichaMexico = await cxp(mexico.id)
assert.equal(fichaMexico.totalDocumentado, '150.25')
assert.equal(fichaMexico.moneda, 'MXN')
assert.equal(fichaMexico.estado, 'pago_por_comprobar')
assert.equal(fichaMexico.saldoConfirmado, null)
const filtroMx = await api('/cuentas-por-pagar?moneda=MXN&buscar=' + prefijo)
assert.ok(filtroMx.items.some(f => f.compraId === mexico.id))
await cxp(mexico.id, b, 404)
await api('/cuentas-por-pagar', { token: sinEmpresa, status: 403 })
await api('/cuentas-por-pagar', { token: makeToken('compras-revisor'), status: 403 })
await cxp(mexico.id, makeToken('compras-revisor'), 403)
for (const id of [primeroJson, soloJson01Id, historica.id]) {
  const f = await cxp(id)
  assert.equal(f.estado, 'excluida_pruebas')
  assert.equal(f.saldoConfirmado, null)
  assert.equal(f.puedeRevisar, false)
}
for (const [tipo, dia] of [['01', 22], ['03', 23]]) {
  const documento = dte(tipo, dia)
  documento.identificacion.ambiente = '01'
  documento.resumen.condicionOperacion = 1
  documento.resumen.pagos = [{ codigo: '01', montoPago: 20, referencia: 'REC-001', plazo: null, periodo: null }]
  const id = (await confirmaDte(await vistaDte(documento))).compraId
  const cuenta = await cxp(id)
  assert.equal(cuenta.estado, 'pago_por_comprobar')
  assert.equal(cuenta.condicionDocumentada, '1')
  assert.equal(cuenta.saldoConfirmado, null)
  assert.equal(cuenta.totalDocumentado, '20.00')
}
const solicitudCxP = { clave: randomUUID(), revision: fichaMexico.revision, revisionCompra: fichaMexico.revisionCompra,
  estado: 'pendiente_confirmado', motivo: 'Revisión de la factura.', evidencia: 'Estado del proveedor 004', condicionDocumentada: '2' }
await revisarCxP(mexico.id, { ...solicitudCxP, estado: 'pagada' }, 400)
await revisarCxP(mexico.id, { ...solicitudCxP, saldoConfirmado: '0.00' }, 400)
await revisarCxP(mexico.id, solicitudCxP, 400)
await revisarCxP(mexico.id, { ...solicitudCxP, vencimiento: '2026-02-28' }, 400)
const confirmacionCxP = { ...solicitudCxP, vencimiento: '2026-04-01' }
const revisionesCxP = await Promise.all([
  revisarCxP(mexico.id, confirmacionCxP, [200, 409]),
  revisarCxP(mexico.id, { ...confirmacionCxP, clave: randomUUID() }, [200, 409]),
])
assert.deepEqual(revisionesCxP.map(f => f.status).sort(), [200, 409])
const fichaConfirmada = revisionesCxP.find(f => f.status === 200)
assert.equal(fichaConfirmada.saldoConfirmado, '150.25')
assert.equal(fichaConfirmada.historial.length, 1)
assert.equal(fichaConfirmada.historial[0].antes.saldoConfirmado, null)
assert.equal(fichaConfirmada.historial[0].despues.vencimiento, '2026-04-01')
const mismaRevision = fichaConfirmada.historial[0]
assert.equal(mismaRevision.evidencia, solicitudCxP.evidencia)
const conCero = await guardar(captura(prefijo + '-CXP-CERO', { total: '0', lineas: [linea(1, 0, 'Servicio', 'gasto')] }))
assert.equal((await cxp(conCero)).estado, 'sin_importe')
assert.equal((await cxp(conCero)).saldoConfirmado, null)
const comercialHistorica = (await api('/compras?buscar=DTE-01-M001P001-000000000987655')).items[0]
const historicaCxP = await cxp(comercialHistorica.id)
assert.equal(historicaCxP.estado, 'por_conciliar')
const evidenciaHistorica = { ...confirmacionCxP, clave: randomUUID(), revision: historicaCxP.revision,
  revisionCompra: historicaCxP.revisionCompra, vencimiento: '2025-03-01' }
const conciliada = await revisarCxP(comercialHistorica.id, evidenciaHistorica)
assert.equal(conciliada.saldoConfirmado, '21.00')
assert.equal((await revisarCxP(comercialHistorica.id, evidenciaHistorica)).historial.length, 1)

const tagVencimientos = prefijo + '-CXP-VENC'
const casosVencimiento = ['2026-05-01', ...Array(6).fill('2026-05-02'),
  ...Array(6).fill('2026-05-03'), '2026-05-04', null]
const fichasVencimiento = []
for (const [i, vencimiento] of casosVencimiento.entries()) {
  const total = String(201 + i)
  const id = await guardar(captura(tagVencimientos + '-' + i, { total, lineas: [linea(1, total, 'Servicio', 'gasto')] }))
  if (vencimiento) {
    const ficha = await cxp(id)
    await revisarCxP(id, { clave: randomUUID(), revision: ficha.revision, revisionCompra: ficha.revisionCompra,
      estado: 'pago_por_comprobar', motivo: 'Vencimiento documentado en factura.', vencimiento })
  }
  fichasVencimiento.push({ id, vencimiento })
}
const consultaVencimiento = (filtros, status = 200) =>
  api('/cuentas-por-pagar?' + new URLSearchParams({ buscar: tagVencimientos, ...filtros }), { status })
const idsCxP = resultado => resultado.items.map(f => f.compraId).sort((a, b) => a - b)
const esperadas = incluir => fichasVencimiento.filter(f => incluir(f.vencimiento)).map(f => f.id)
assert.equal((await consultaVencimiento({})).total, 15)
assert.deepEqual(idsCxP(await consultaVencimiento({ vencimientoDesde: '2026-05-02', vencimientoHasta: '2026-05-02' })),
  esperadas(v => v === '2026-05-02'))
assert.deepEqual(idsCxP(await consultaVencimiento({ vencimientoDesde: '2026-05-03' })),
  esperadas(v => v !== null && v >= '2026-05-03'))
assert.deepEqual(idsCxP(await consultaVencimiento({ vencimientoHasta: '2026-05-02' })),
  esperadas(v => v !== null && v <= '2026-05-02'))
const rangoVencimiento = { vencimientoDesde: '2026-05-02', vencimientoHasta: '2026-05-03', tamano: '10' }
const paginaUno = await consultaVencimiento(rangoVencimiento)
const paginaDos = await consultaVencimiento({ ...rangoVencimiento, pagina: '2' })
assert.deepEqual([paginaUno.total, paginaDos.total, paginaUno.items.length, paginaDos.items.length], [12, 12, 10, 2])
assert.deepEqual(idsCxP({ items: [...paginaUno.items, ...paginaDos.items] }),
  esperadas(v => v === '2026-05-02' || v === '2026-05-03'))
assert.equal((await consultaVencimiento({ vencimientoDesde: '2026-05-04', vencimientoHasta: '2026-05-02' }, 400)).campo, 'vencimientoDesde')
assert.equal((await consultaVencimiento({ vencimientoHasta: '2026-02-30' }, 400)).campo, 'vencimientoHasta')
assert.equal((await consultaVencimiento({ vencimientoDesde: '05/02/2026' }, 400)).campo, 'vencimientoDesde')
const consultaPruebas = '/cuentas-por-pagar?buscar=DTE-01-M001P001-000000000987654'
assert.equal((await api(consultaPruebas)).total, 0)
assert.equal((await api(consultaPruebas + '&estado=excluida_pruebas')).total, 1)
console.log('CxP por vencimiento: día, límites inclusivos, fechas ausentes, rango inválido y conteo previo a paginación.')

if (process.env.COMPRAS_PRUEBAS_DB) {
  const pg = new URL(process.env.COMPRAS_PRUEBAS_DB)
  assert.equal(pg.hostname, '127.0.0.1')
  assert.equal(pg.pathname, '/cxc_cxp_test')
  const sqlCxP = input => execFileSync(process.env.COMPRAS_PRUEBAS_PSQL, [pg.href, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', '-'],
    { input, encoding: 'utf8' }).trim()
  assert.equal(sqlCxP("SELECT host(inet_server_addr()) || '|' || current_database();"), '127.0.0.1|cxc_cxp_test')
  const numero = prefijo + '-CXP-ATOMICA'
  const aFallar = await vistaManual(captura(numero))
  sqlCxP(`CREATE FUNCTION fallar_cxp_sintetica() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF EXISTS (SELECT 1 FROM compras WHERE id=NEW.compra_id AND numero_control='${numero}') THEN
        RAISE EXCEPTION 'Fallo sintético al crear la ficha financiera';
      END IF;
      RETURN NEW;
    END $$;
    CREATE TRIGGER fallar_cxp_sintetica BEFORE INSERT ON cuentas_por_pagar
      FOR EACH ROW EXECUTE FUNCTION fallar_cxp_sintetica();`)
  try {
    await confirma(aFallar.comprobante, 500)
    assert.equal((await api('/compras?buscar=' + numero)).total, 0)
  } finally {
    sqlCxP('DROP TRIGGER fallar_cxp_sintetica ON cuentas_por_pagar; DROP FUNCTION fallar_cxp_sintetica();')
  }
  assert.equal((await cxp((await confirma(aFallar.comprobante)).compraId)).estado, 'pago_por_comprobar')
}
console.log('CxP: JSON 01/03, contado declarado, ambiente de prueba, moneda extranjera, permisos, concurrencia y rechazo de liquidación ficticia.')

const opciones = await api('/inventario/opciones')
const historicoProducto = opciones.productos.find(x => x.codigo === 'HISTORICO')
const estante = opciones.estantes.find(x => x.codigo === 'HIST-E')
const kardex = async producto => {
  const {status, ...respuesta} = await api('/inventario/kardex?productoId=' + producto)
  return respuesta
}
const conciliaciones = compra => '/inventario/compras/' + compra + '/conciliaciones'
function accion(compra, body, status = 200, token = a) {
  return api(conciliaciones(compra), { body, status, token })
}
const confirmaIngreso = (body, status = 201) => api('/inventario/ingresos', { body, status })
const filaLote = { productoId: historicoProducto.id, estanteId: estante.id, control: 'LOTE', costoUnitario: '2.12345678',
  lote: 'LOTE NUEVO ' + random, caducidad: '2028-02-01' }
const directa = (compraId, compraLineaId, cantidad, unidad = 'Caja') => ({
  clave: randomUUID(), fechaRecepcion: '2026-06-02', compraId, lineas: [{...filaLote, compraLineaId, cantidad, unidad}],
})
const idHistorica = await guardar(captura('HIST-IMPORTANTE-001', { fechaEmision: '2025-02-05', total: '45', lineas: [linea(10, 45)] }))
const [destino] = (await detalle(idHistorica)).lineas
const consulta = await api(conciliaciones(idHistorica))
const [ingreso] = consulta.candidatos
assert.equal(consulta.candidatos.length, 1)
assert.equal(ingreso.lineas[0].cantidad, 6)
assert.equal(ingreso.lineas[0].unidad, null)
assert.equal((await detalle(idHistorica)).estadoRecepcion, 'requiere_revision')
await api(conciliaciones(idHistorica), { token: b, status: 404 })
const vistaOtraEmpresa = await vistaManual(captura('HIST-IMPORTANTE-001', {
  proveedorId: otraEmpresa.id, fechaEmision: '2025-02-05', total: '45', lineas: [linea(10, 45)],
}), 200, b)
const compraOtraEmpresa = (await confirma(vistaOtraEmpresa.comprobante, 201, b)).compraId
assert.deepEqual((await api(conciliaciones(compraOtraEmpresa), { token: b })).candidatos, [])
assert.equal((await confirmaIngreso(directa(idHistorica, destino.id, 4), 409)).codigo, 'COMPRA_INGRESO_POR_REVISAR')
const evidencia = 'Respaldo sintético confirma que cada cantidad está en cajas.'
const asignacion = {ingresoLineaId: ingreso.lineas[0].id, compraLineaId: destino.id, unidad: 'Caja'}
const operacion = { clave: randomUUID(), ingresoId: ingreso.ingresoId, accion: 'conciliar', asignaciones: [asignacion] }
const kardexInicial = await kardex(historicoProducto.id)
assert.equal((await accion(idHistorica, operacion, 409)).codigo, 'CONCILIACION_RESPALDO_INCOMPATIBLE')
await accion(idHistorica, { ...operacion, evidencia, asignaciones: [asignacion, asignacion] }, 400)
const aceptada = { ...operacion, evidencia }
const simultaneas = await Promise.all([
  accion(idHistorica, aceptada, [200, 409]),
  accion(idHistorica, { ...aceptada, clave: randomUUID() }, [200, 409]),
])
assert.deepEqual(simultaneas.map(x => x.status).sort(), [200, 409])
const ganador = simultaneas[0].status === 200 ? aceptada : null
if (ganador) assert.equal((await accion(idHistorica, ganador)).id, simultaneas[0].id)
assert.deepEqual(await kardex(historicoProducto.id), kardexInicial)
assert.equal((await detalle(idHistorica)).lineas[0].pendiente, 4)
await confirmaIngreso(directa(idHistorica, destino.id, 1, 'Unidad'), 400)
assert.equal((await confirmaIngreso(directa(idHistorica, destino.id, 5), 409)).codigo, 'COMPRA_SALDO_INSUFICIENTE')
const recepcion = directa(idHistorica, destino.id, 4)
const ingresoRemanente = await confirmaIngreso(recepcion)
assert.equal((await confirmaIngreso(recepcion, 200)).id, ingresoRemanente.id)
assert.equal((await detalle(idHistorica)).estadoRecepcion, 'recibida')
const kardexCompleto = await kardex(historicoProducto.id)
assert.equal((await accion(idHistorica, {
  clave: randomUUID(), ingresoId: ingreso.ingresoId, accion: 'corregir', motivo: 'Revisión posterior', asignaciones: [],
}, 409)).codigo, 'CONCILIACION_RECEPCIONES_POSTERIORES')
assert.deepEqual(await kardex(historicoProducto.id), kardexCompleto)

const segundoHistorico = prefijo + '-H2'
const completo = await guardar(captura(segundoHistorico, { fechaEmision: '2026-05-02', total: '19', lineas: [linea(10, 19)] }))
const altCompleto = await guardar(captura(segundoHistorico, {
  fechaEmision: '2026-05-03', total: '20', lineas: [linea(10, 20)], seriePeriodo: 'Período julio', evidenciaDistincion: evidencia,
}))
const fisicoCompleto = await confirmaIngreso({
  clave: randomUUID(), fechaRecepcion: '2026-05-15', proveedorId: local.id, tipoDocumentoRespaldo: 'Factura',
  numeroDocumentoRespaldo: segundoHistorico, lineas: [{ ...filaLote, cantidad: 10, unidad: 'Caja' }],
})
const lineaCompleta = (await detalle(completo)).lineas[0]
const alterna = (await detalle(altCompleto)).lineas[0]
const [candidatoCompleto] = (await api(conciliaciones(completo))).candidatos
const compararCompleto = {
  clave: randomUUID(), ingresoId: fisicoCompleto.id, accion: 'conciliar',
  asignaciones: [{ ingresoLineaId: candidatoCompleto.lineas[0].id, compraLineaId: lineaCompleta.id, unidad: 'Caja' }],
}
const sinCambios = await kardex(historicoProducto.id)
const resultadoCompleto = await accion(completo, compararCompleto)
assert.equal((await accion(completo, compararCompleto)).id, resultadoCompleto.id)
assert.equal((await accion(completo, { ...compararCompleto, evidencia }, 409)).codigo, 'CONCILIACION_CLAVE_REUTILIZADA')
assert.equal((await detalle(completo)).lineas[0].pendiente, 0)
assert.equal((await confirmaIngreso(directa(completo, lineaCompleta.id, 1), 409)).codigo, 'COMPRA_SALDO_INSUFICIENTE')
assert.equal((await accion(altCompleto, {
  ...compararCompleto, clave: randomUUID(), evidencia,
  asignaciones: [{...compararCompleto.asignaciones[0], compraLineaId: alterna.id}],
}, 409)).codigo, 'CONCILIACION_INGRESO_VINCULADO')
await accion(completo, { ...compararCompleto, clave: randomUUID(), accion: 'corregir', motivo: 'Retiro de prueba', asignaciones: [] })
const corr = await api(conciliaciones(completo))
assert.equal(corr.historial[0].estado, 'retirada')
assert.equal(corr.historial[1].activo, false)
assert.equal(corr.historial[1].asignaciones[0].cantidad, 10)
assert.equal((await detalle(completo)).lineas[0].pendiente, 10)
assert.deepEqual(await kardex(historicoProducto.id), sinCambios)

const restante = await guardar(captura(prefijo + '-MX-B', {
  proveedorId: extranjero.id, fechaEmision: '2026-03-02', moneda: 'MXN', total: '33', lineas: [linea(10, 33)],
}))
const lineaRestante = (await detalle(restante)).lineas[0]
const carreraSaldo = await Promise.all([
  confirmaIngreso(directa(restante, lineaRestante.id, 6), [201, 409]),
  confirmaIngreso(directa(restante, lineaRestante.id, 5), [201, 409]),
])
assert.deepEqual(carreraSaldo.map(x => x.status).sort(), [201, 409])
assert.equal(carreraSaldo.find(x => x.status === 409).codigo, 'COMPRA_SALDO_INSUFICIENTE')
assert.equal((await detalle(restante)).datos.moneda, 'MXN')
const recibidoUsd = await api('/inventario/ingresos/' + carreraSaldo.find(x => x.status === 201).id)
assert.equal(recibidoUsd.lineas[0].costoUnitario, '2.12345678')
assert.equal((await detalle(restante)).datos.total, 33)

const numeroParcial = prefijo + '-H3-001'
const compraAmbigua = await guardar(captura(numeroParcial, { fechaEmision: '2026-05-06' }))
const [lineaAmbigua] = (await detalle(compraAmbigua)).lineas
const entradaAmbigua = await confirmaIngreso({
  clave: randomUUID(), fechaRecepcion: '2026-05-15', proveedorId: local.id, tipoDocumentoRespaldo: 'Factura',
  numeroDocumentoRespaldo: numeroParcial.slice(0, -4), lineas: [{ ...filaLote, cantidad: 4, unidad: 'Caja' }],
})
const candidatosAmbiguos = await api(conciliaciones(compraAmbigua))
assert.equal(candidatosAmbiguos.candidatos[0].coincidencia, 'probable')
const descartar = {
  clave: randomUUID(), ingresoId: entradaAmbigua.id, accion: 'descartar', motivo: 'Número completo en otro comprobante',
}
assert.equal((await accion(compraAmbigua, {
  ...descartar, accion: 'conciliar', evidencia,
  asignaciones: [{ ingresoLineaId: candidatosAmbiguos.candidatos[0].lineas[0].id, compraLineaId: lineaAmbigua.id, unidad: 'Caja' }],
}, 409)).codigo, 'CONCILIACION_RESPALDO_INCOMPATIBLE')
await accion(compraAmbigua, descartar, 400)
const antesDeDescartar = await kardex(historicoProducto.id)
await accion(compraAmbigua, { ...descartar, evidencia: 'El respaldo completo termina en 099.' })
assert.equal((await api(conciliaciones(compraAmbigua))).historial[0].estado, 'descartada')
assert.deepEqual(await kardex(historicoProducto.id), antesDeDescartar)
await confirmaIngreso(directa(compraAmbigua, lineaAmbigua.id, 1))

const serie = await api('/productos', { body: {
  codigo: prefijo + '-SERIE', nombre: 'Producto de prueba con series', tipoItemCodigo: '1', tipoControlInventario: 'SERIE',
}, status: 201 })
const serializada = await guardar(captura(prefijo + '-SERIES', {
  fechaEmision: '2026-05-07', total: '40', lineas: [linea(4, 22, 'Unidad'), linea(4, 18, 'Unidad')],
}))
const recepcionSeries = await confirmaIngreso({
  clave: randomUUID(), fechaRecepcion: hoyRecepcion, proveedorId: local.id, tipoDocumentoRespaldo: 'Factura',
  numeroDocumentoRespaldo: prefijo + '-SERIES', lineas: [{
    productoId: serie.id, estanteId: estante.id, control: 'SERIE', costoUnitario: '2.3', cantidad: 2,
    unidad: 'Unidad', series: ['UNO-' + random, 'DOS-' + random],
  }],
})
const [l1, l2] = (await detalle(serializada)).lineas
const [candidatoSeries] = (await api(conciliaciones(serializada))).candidatos
assert.equal(candidatoSeries.lineas.length, 2)
const unidad = 'Unidad'
const kSeries = await kardex(serie.id)
const vinculoSeries = {
  clave: randomUUID(), ingresoId: recepcionSeries.id, accion: 'conciliar',
  asignaciones: candidatoSeries.lineas.map(l => ({ ingresoLineaId: l.id, compraLineaId: l1.id, unidad })),
}
await accion(serializada, vinculoSeries)
await accion(serializada, {
  ...vinculoSeries, clave: randomUUID(), accion: 'corregir', motivo: 'Series corresponden a la otra línea',
  asignaciones: vinculoSeries.asignaciones.map(x => ({ ...x, compraLineaId: l2.id })),
})
assert.deepEqual((await detalle(serializada)).lineas.map(x => x.pendiente), [4, 2])
assert.deepEqual(await kardex(serie.id), kSeries)

const numCarrera = prefijo + '-RACE'
const compraConCarrera = await guardar(captura(numCarrera, { fechaEmision: '2026-05-08' }))
const lineaConCarrera = (await detalle(compraConCarrera)).lineas[0]
const previoCarrera = await confirmaIngreso({
  clave: randomUUID(), fechaRecepcion: '2026-05-15', proveedorId: local.id, tipoDocumentoRespaldo: 'Factura',
  numeroDocumentoRespaldo: numCarrera, lineas: [{ ...filaLote, cantidad: 6, unidad: 'Caja' }],
})
const [candidatoCarrera] = (await api(conciliaciones(compraConCarrera))).candidatos
const recepcionConcurrente = directa(compraConCarrera, lineaConCarrera.id, 4)
const [rVincular, rRecibir] = await Promise.all([
  accion(compraConCarrera, { clave: randomUUID(), ingresoId: previoCarrera.id, accion: 'conciliar',
    asignaciones: [{ ingresoLineaId: candidatoCarrera.lineas[0].id, compraLineaId: lineaConCarrera.id, unidad: 'Caja' }] }),
  confirmaIngreso(recepcionConcurrente, [201, 409]),
])
assert.equal(rVincular.status, 200)
if (rRecibir.status === 409) {
  assert.equal(rRecibir.codigo, 'COMPRA_INGRESO_POR_REVISAR')
  await confirmaIngreso(recepcionConcurrente)
}
assert.equal((await detalle(compraConCarrera)).lineas[0].pendiente, 0)
const independiente = await confirmaIngreso({
  clave: randomUUID(), fechaRecepcion: '2026-06-06', lineas: [{ ...filaLote, cantidad: 1 }],
})
assert.equal((await api('/inventario/ingresos/' + independiente.id)).compraId, null)
console.log('Compras API/PostgreSQL: importes exactos en captura, listado y detalle, histórico, proveedor extranjero, permisos, 01 v2/03 v4, duplicados simultáneos, recepción parcial, conciliación concurrente, series, descarte, doble vínculo, corrección, idempotencia y Kardex.')

const rutaEdicion = id => '/compras/' + id + '/edicion'
const fichaEdicion = id => api(rutaEdicion(id))
const editar = (id, body, status = 200, token = a) => api(rutaEdicion(id), { token, body, status, method: 'PUT' })
const cambios = (estado, lineas, extras = {}) => ({
  revision: estado.revision, clave: randomUUID(), motivo: 'Corrección documentada de prueba', lineas, ...extras,
})
const crearProducto = (sufijo, control = 'NINGUNO') => api('/productos', { status: 201, body: {
  codigo: prefijo + '-' + sufijo, nombre: 'Producto de prueba ' + sufijo, tipoItemCodigo: '1', tipoControlInventario: control,
}})
const filaFisica = (producto, compraLineaId, cantidad, extras) => ({
  productoId: producto.id, estanteId: estante.id, control: 'NINGUNO', costoUnitario: '2.12345678',
  compraLineaId, cantidad, unidad: 'Caja', ...extras,
})
const ingresoEdicion = (compraId, lineas) => ({ clave: randomUUID(), fechaRecepcion: hoyRecepcion, compraId, lineas })
const saldoProducto = async producto => Object.values(await api('/inventario/existencias?productoId=' + producto.id))
  .filter(x => typeof x === 'object').reduce((s, x) => s + x.cantidad, 0)
const datosEditables = (c, extras = {}) => ({
  tipo: c.tipo, numeroDocumento: c.numeroDocumento, fechaEmision: c.datos.fechaEmision, moneda: c.datos.moneda,
  total: c.datos.totalExacto, impuestos: c.impuestosExactos, descuentos: c.descuentosExactos, cargos: c.cargosExactos,
  seriePeriodo: c.seriePeriodo, evidenciaDistincion: c.evidenciaDistincion, ...extras,
})

const editarManual = await fichaEdicion(compraExacta.id)
await editar(compraExacta.id, cambios(editarManual, [], { documento: datosEditables(compraExacta, { total: '20.00' }) }), 400)
const manualConMonto = cambios(editarManual, [{ id: compraExacta.lineas[0].id, importe: '70368744177664.02' }], {
  observacion: 'Anotación de prueba', documento: datosEditables(compraExacta, { total: '70368744177664.02' }),
})
const editada = await editar(compraExacta.id, manualConMonto)
assert.equal((await detalle(compraExacta.id)).datos.totalExacto, '70368744177664.02')
assert.equal((await fichaEdicion(compraExacta.id)).historial[0].antes.totalExacto, importeExacto)
const cxpEditada = await cxp(compraExacta.id)
assert.equal(cxpEditada.totalDocumentado, '70368744177664.02')
assert.equal(cxpEditada.estado, 'pago_por_comprobar')
assert.equal(cxpEditada.historial[0].antes.totalDocumentado, importeExacto)
assert.equal(cxpEditada.historial[0].despues.totalDocumentado, '70368744177664.02')
assert.equal((await editar(compraExacta.id, manualConMonto)).edicionId, editada.edicionId)
assert.equal((await editar(compraExacta.id, { ...manualConMonto, motivo: 'Otra solicitud' }, 409)).codigo, 'COMPRA_EDICION_CLAVE_REUTILIZADA')
const estManual = await fichaEdicion(compraExacta.id)
const convertido = await editar(compraExacta.id, cambios(estManual, [{ id: compraExacta.lineas[0].id, destino: 'inventario' }]))
assert.equal((await detalle(compraExacta.id)).estadoRecepcion, 'por_recibir')
assert.deepEqual((await detalle(compraExacta.id)).recepciones, [])
assert.equal((await fichaEdicion(compraExacta.id)).revision, convertido.revision)
await api(rutaEdicion(compraExacta.id), { token: b, status: 404 })
await editar(compraExacta.id, cambios(estManual, []), 404, b)
await api(rutaEdicion(compraExacta.id), { token: sinEmpresa, status: 403 })
const destinoDuplicado = await guardar(captura(prefijo + '-ED-DUP-A', { fechaEmision: '2026-06-26' }))
const editarDuplicado = await guardar(captura(prefijo + '-ED-DUP-B', { fechaEmision: '2026-06-27' }))
const datosDuplicado = await detalle(editarDuplicado)
const bloqueoDuplicado = await editar(editarDuplicado, cambios(await fichaEdicion(editarDuplicado), [], {
  documento: datosEditables(datosDuplicado, { numeroDocumento: (await detalle(destinoDuplicado)).numeroDocumento }),
}), 409)
assert.equal(bloqueoDuplicado.codigo, 'COMPRA_DATOS_DISTINTOS')
assert.equal((await detalle(editarDuplicado)).numeroDocumento, datosDuplicado.numeroDocumento)
const numeroParecido = (await detalle(destinoDuplicado)).numeroDocumento.replaceAll('-', '/')
const parecido = await guardar(captura(numeroParecido, {
  fechaEmision: '2026-06-28', evidenciaDistincion: 'El emisor documenta una numeración distinta con barras.',
}))
const retirarEvidencia = await editar(parecido, cambios(await fichaEdicion(parecido), [], {
  documento: datosEditables(await detalle(parecido), { evidenciaDistincion: null }),
}), 409)
assert.equal(retirarEvidencia.codigo, 'COMPRA_COINCIDENCIA_PROBABLE')
const cambiosConcurrentes = await fichaEdicion(editarDuplicado)
const parEdiciones = await Promise.all([
  editar(editarDuplicado, cambios(cambiosConcurrentes, [], { observacion: 'Primera corrección' }), [200, 409]),
  editar(editarDuplicado, cambios(cambiosConcurrentes, [], { observacion: 'Segunda corrección' }), [200, 409]),
])
assert.deepEqual(parEdiciones.map(x => x.status).sort(), [200, 409])
assert.equal(parEdiciones.find(x => x.status === 409).codigo, 'COMPRA_EDICION_DESACTUALIZADA')
assert.equal((await fichaEdicion(editarDuplicado)).historial.length, 1)

const dteAntes = await detalle(primeroJson)
const edicionDte = await fichaEdicion(primeroJson)
assert.equal(edicionDte.puedeEditarDocumento, false)
await editar(primeroJson, cambios(edicionDte, [], { documento: datosEditables(dteAntes, { total: '21' }) }), 409)
await editar(primeroJson, cambios(edicionDte, [{ id: dteAntes.lineas[0].id, destino: 'gasto' }], { observacion: 'Metadato interno' }))
const dteDespues = await detalle(primeroJson)
assert.deepEqual(dteDespues.datos, dteAntes.datos)
assert.equal(dteDespues.origen, 'json')
assert.equal(dteDespues.version, 4)
assert.equal(dteDespues.lineas[0].destino, 'gasto')

const productoLote = await crearProducto('ED-LOTE', 'LOTE')
const productoVecino = await crearProducto('ED-VECINO')
const mixta = await guardar(captura(prefijo + '-ED-MIX', {
  fechaEmision: '2026-07-01', total: '51', lineas: [linea(10, 26), linea(4, 25)],
}))
const [reclasificar, vecino] = (await detalle(mixta)).lineas
const loteFisico = { control: 'LOTE', lote: 'TRAZA-EDICION', caducidad: '2028-05-03' }
const ingresoMixto = await confirmaIngreso(ingresoEdicion(mixta, [
  filaFisica(productoLote, reclasificar.id, 6, loteFisico), filaFisica(productoVecino, vecino.id, 4),
]))
await confirmaIngreso(ingresoEdicion(mixta, [filaFisica(productoLote, reclasificar.id, 2, loteFisico)]))
await confirmaIngreso(ingresoEdicion(undefined, [filaFisica(productoVecino, undefined, 3)]))
const evaluarMixta = await fichaEdicion(mixta)
const [puedeCompensar, bloqueada] = evaluarMixta.lineas
assert.equal(puedeCompensar.estado, 'requiere_compensacion')
assert.equal(puedeCompensar.cantidadRecibida, 8)
assert.equal(Number(puedeCompensar.cantidadRecibidaExacta), 8)
assert.equal(puedeCompensar.compensaciones.length, 2)
assert.deepEqual(puedeCompensar.compensaciones.map(x => Number(x.cantidadExacta)), [6, 2])
assert.equal(bloqueada.codigo, 'MOVIMIENTO_POSTERIOR')
assert.equal(evaluarMixta.puedeEditarDocumento, false)
const intentoBloqueado = await editar(mixta, cambios(evaluarMixta, [{ id: vecino.id, destino: 'gasto' }], { confirmarCompensacion: true }), 409)
assert.equal(intentoBloqueado.dependencia, 'MOVIMIENTO_POSTERIOR')
const sinConfirmar = await editar(mixta, cambios(evaluarMixta, [{ id: reclasificar.id, destino: 'gasto' }]), 409)
assert.equal(sinConfirmar.codigo, 'COMPRA_COMPENSACION_REQUIERE_CONFIRMACION')
assert.equal(await saldoProducto(productoLote), 8)
const antesVecino = await kardex(productoVecino.id)
const confirmarReversion = cambios(evaluarMixta, [{ id: reclasificar.id, destino: 'gasto' }], { confirmarCompensacion: true })
const parReversion = await Promise.all([editar(mixta, confirmarReversion), editar(mixta, confirmarReversion)])
assert.equal(parReversion[0].edicionId, parReversion[1].edicionId)
assert.equal(await saldoProducto(productoLote), 0)
assert.equal(await saldoProducto(productoVecino), 7)
assert.deepEqual(await kardex(productoVecino.id), antesVecino)
const ingresoConservado = await api('/inventario/ingresos/' + ingresoMixto.id)
assert.deepEqual(ingresoConservado.lineas.map(l => l.compensada), [true, false])
const kardexCompensado = await kardex(productoLote.id)
assert.equal(Number(kardexCompensado.saldoCierre), 0)
assert.deepEqual(kardexCompensado.movimientos.map(l => Number(l.cantidad)).sort((x, y) => x - y), [-6, -2, 2, 6])
assert.ok(kardexCompensado.movimientos.every(l => l.lote === loteFisico.lote && l.costoUnitario === '2.12345678'))
const compensacion = kardexCompensado.movimientos.find(l => l.tipoMovimiento === 'compensacion')
assert.ok(compensacion.id < 0)
const paginaKardex = await api('/inventario/kardex?productoId=' + productoLote.id + '&despuesDe=' + compensacion.id)
assert.ok(!paginaKardex.movimientos.some(l => l.id === compensacion.id))
const auditada = await fichaEdicion(mixta)
assert.equal(auditada.historial[0].actorId, 'compras-a')
assert.equal(auditada.historial[0].antes.lineas[0].destino, 'inventario')
assert.equal(auditada.historial[0].despues.lineas[0].destino, 'gasto')
assert.equal(auditada.lineas[0].codigo, 'REVERSION_PREVIA')
assert.equal((await editar(mixta, cambios(auditada, [{ id: reclasificar.id, destino: 'inventario' }]), 409)).dependencia, 'REVERSION_PREVIA')

const edicionHistorica = await fichaEdicion(serializada)
const sesionSeries = cambios(edicionHistorica, [{ id: l2.id, destino: 'gasto' }], { confirmarCompensacion: true })
await editar(serializada, sesionSeries)
assert.equal(await saldoProducto(serie), 0)
const movimientosSerie = (await kardex(serie.id)).movimientos
for (const n of ['UNO-', 'DOS-']) {
  const movimientos = movimientosSerie.filter(x => x.serie === n + random)
  assert.deepEqual(movimientos.map(x => Number(x.cantidad)), [1, -1])
}
assert.equal((await accion(serializada, {
  ...vinculoSeries, clave: randomUUID(), accion: 'corregir', motivo: 'Intentar corregir la recepción compensada',
  asignaciones: [],
}, 409)).codigo, 'CONCILIACION_LINEA_COMPENSADA')

const productoCarrera = await crearProducto('ED-CARRERA')
const compraCarrera = await guardar(captura(prefijo + '-ED-CARRERA', { fechaEmision: '2026-07-02' }))
const cr = (await detalle(compraCarrera)).lineas[0]
const previoEdicion = await fichaEdicion(compraCarrera)
const [cambioCarrera, recepcionCarrera] = await Promise.all([
  editar(compraCarrera, cambios(previoEdicion, [{ id: cr.id, destino: 'gasto' }], { confirmarCompensacion: true }), [200, 409]),
  confirmaIngreso(ingresoEdicion(compraCarrera, [filaFisica(productoCarrera, cr.id, 10)]), [201, 400]),
])
if (cambioCarrera.status === 200) {
  assert.equal(recepcionCarrera.status, 400)
  assert.equal(await saldoProducto(productoCarrera), 0)
} else {
  assert.equal(cambioCarrera.codigo, 'COMPRA_EDICION_DESACTUALIZADA')
  assert.equal(recepcionCarrera.status, 201)
  assert.equal(await saldoProducto(productoCarrera), 10)
  const confirmarImpacto = await fichaEdicion(compraCarrera)
  assert.equal(confirmarImpacto.lineas[0].cantidadRecibida, 10)
  await editar(compraCarrera, cambios(confirmarImpacto, [{ id: cr.id, destino: 'gasto' }], { confirmarCompensacion: true }))
  assert.equal(await saldoProducto(productoCarrera), 0)
}

const productoCompleto = await crearProducto('ED-TOTAL')
const compraTotal = await guardar(captura(prefijo + '-ED-TOTAL', { fechaEmision: '2026-07-04' }))
const filaTotal = (await detalle(compraTotal)).lineas[0]
await confirmaIngreso(ingresoEdicion(compraTotal, [filaFisica(productoCompleto, filaTotal.id, 10)]))
const edicionTotal = await fichaEdicion(compraTotal)
assert.equal(edicionTotal.lineas[0].cantidadRecibida, 10)
assert.equal((await detalle(compraTotal)).estadoRecepcion, 'recibida')
await editar(compraTotal, cambios(edicionTotal, [{ id: filaTotal.id, destino: 'gasto' }], { confirmarCompensacion: true }))
assert.equal(await saldoProducto(productoCompleto), 0)

const anteriorAlRegistroFiscal = (await fichaEdicion(idHistorica)).lineas[0]
assert.equal(anteriorAlRegistroFiscal.codigo, 'COBERTURA_FISCAL_INCOMPLETA')
assert.match(anteriorAlRegistroFiscal.motivo, /cobertura fiscal completa/)

if (process.env.COMPRAS_PRUEBAS_DB) {
  const db = new URL(process.env.COMPRAS_PRUEBAS_DB)
  assert.equal(db.hostname, '127.0.0.1')
  assert.ok(db.pathname.startsWith('/erp_compras_backend_edicion') || db.pathname === '/cxc_cxp_test')
  const sql = consulta => execFileSync(process.env.COMPRAS_PRUEBAS_PSQL ?? 'psql',
    [db.href, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', '-'],
    { input: Buffer.from(consulta, 'utf8'), encoding: 'utf8', env: { ...process.env, PGCLIENTENCODING: 'UTF8' } }).trim()
  sql("UPDATE empresas SET cartera_habilitada = true WHERE nit_normalizado IN ('00000070000001', '00000070000002')")

  const inicioCobertura = sql("SELECT (desde_utc AT TIME ZONE 'America/El_Salvador')::date FROM cobertura_fiscal_compras")
  for (const [caso, desfase, estadoEsperado] of [
    ['PREVIA', -1, 'bloqueada'], ['APERTURA', 0, 'bloqueada'], ['COMPLETA', 1, 'requiere_compensacion'],
  ]) {
    const fecha = sumarDia(inicioCobertura, desfase)
    const producto = await crearProducto('ED-COBERTURA-' + caso)
    const compra = await guardar(captura(prefijo + '-ED-COBERTURA-' + caso, { fechaEmision: fecha }))
    const linea = (await detalle(compra)).lineas[0]
    const ingreso = await confirmaIngreso({
      ...ingresoEdicion(compra, [filaFisica(producto, linea.id, 10)]), fechaRecepcion: fecha,
    })
    assert.ok(Number.isSafeInteger(ingreso.id))
    assert.equal(sql(`SELECT i.confirmado_en_utc > c.desde_utc FROM ingresos_inventario i
      CROSS JOIN cobertura_fiscal_compras c WHERE i.id = ${ingreso.id}`), 't')
    const estado = await fichaEdicion(compra)
    assert.equal(estado.lineas[0].estado, estadoEsperado)
    const antes = await kardex(producto.id)
    const resultado = await editar(compra, cambios(estado, [{ id: linea.id, destino: 'gasto' }], {
      confirmarCompensacion: true,
    }), desfase <= 0 ? 409 : 200)
    if (desfase <= 0) {
      assert.equal(estado.lineas[0].codigo, 'COBERTURA_FISCAL_INCOMPLETA')
      assert.equal(resultado.dependencia, estado.lineas[0].codigo)
      assert.deepEqual(await kardex(producto.id), antes)
      assert.equal(await saldoProducto(producto), 10)
    } else {
      assert.equal(await saldoProducto(producto), 0)
    }
  }
  console.log('Cobertura fiscal: fecha física previa y día de apertura bloqueados aun con confirmación posterior. Primer día local completo elegible.')

  const fiscal = (tipo, token = a, fecha = hoyRecepcion) => {
    const codigo = randomUUID()
    const documento = {
      identificacion: { ambiente: '00', version: tipo === '01' ? 2 : 4, tipoDte: tipo,
        numeroControl: 'PRUEBA-EDICION-' + codigo.slice(0, 12), codigoGeneracion: codigo.toUpperCase(),
        fecEmi: fecha, horEmi: '08:00:00', tipoMoneda: 'USD' },
      emisor: { nit: token === a ? '00000070000001' : token === b ? '00000070000002' : '00000070001002',
        nombre: 'Emisor de prueba' },
      receptor: { nit: '00000079999999', tipoDocumento: '36', numDocumento: '00000079999999', nombre: 'Receptor de prueba' },
      cuerpoDocumento: [{ numItem: 1, tipoItem: 1, descripcion: 'Pieza de prueba', uniMedida: 59,
        cantidad: 1, precioUni: 7, ventaGravada: 7 }],
      resumen: { totalPagar: 7, montoTotalOperacion: 7, totalLetras: 'SIETE' },
    }
    return api('/dte', { token, body: { documento, condicionPago: 'CONTADO' }, status: 201 })
  }
  const borrarFiscal = (id, token = a) => api('/dte/' + id, { token, method: 'DELETE', status: 204 })

  const productoFiscal = await crearProducto('ED-FISCAL')
  const compraFiscal = await guardar(captura(prefijo + '-ED-FISCAL', { fechaEmision: '2026-07-03' }))
  const l = (await detalle(compraFiscal)).lineas[0]
  await confirmaIngreso(ingresoEdicion(compraFiscal, [filaFisica(productoFiscal, l.id, 10)]))
  const revisionSinUso = await fichaEdicion(compraFiscal)
  const kSinUso = await kardex(productoFiscal.id)
  assert.equal(revisionSinUso.lineas[0].estado, 'requiere_compensacion')

  const bodegaB = await api('/bodegas', { token: b, body: { codigo: prefijo + '-B', nombre: 'Bodega B' }, status: 201 })
  const estanteB = await api('/bodegas/' + bodegaB.id + '/estantes', {
    token: b, body: { codigo: 'B-01', nombre: 'Estante B' }, status: 201,
  })
  const productoB = await api('/productos', { token: b, status: 201, body: {
    codigo: prefijo + '-FISCB', nombre: 'Pieza B', tipoItemCodigo: '1', tipoControlInventario: 'NINGUNO',
  }})
  const vistaB = await vistaManual(captura(prefijo + '-FISCB', { proveedorId: otraEmpresa.id }), 200, b)
  const compraB = (await confirma(vistaB.comprobante, 201, b)).compraId
  const lB = (await api('/compras/' + compraB, { token: b })).lineas[0]
  await api('/inventario/ingresos', { token: b, status: 201, body: ingresoEdicion(compraB, [
    filaFisica(productoB, lB.id, 10, { estanteId: estanteB.id }),
  ]) })
  const notaSola = await fiscal('05', b)
  await borrarFiscal(notaSola.id, b)
  await api('/dte/' + notaSola.id, { token: b, status: 404 })
  const estadoB = await api(rutaEdicion(compraB), { token: b })
  assert.equal(estadoB.lineas[0].codigo, 'TRAZABILIDAD_FISCAL_INCIERTA')
  assert.equal((await editar(compraB, cambios(estadoB, [{ id: lB.id, destino: 'gasto' }], { confirmarCompensacion: true }),
    409, b)).dependencia, 'TRAZABILIDAD_FISCAL_INCIERTA')
  assert.equal((await fichaEdicion(compraFiscal)).revision, revisionSinUso.revision)

  const venta = await fiscal('01')
  assert.ok(Number.isSafeInteger(venta.id))
  sql(`BEGIN; DELETE FROM public.documentos WHERE id = ${venta.id}; ROLLBACK;`)
  await api('/dte/' + venta.id)
  assert.equal(sql('SELECT count(*) FROM public.huellas_fiscales_compras'), '1')
  const estadoVenta = await fichaEdicion(compraFiscal)
  assert.equal(estadoVenta.lineas[0].codigo, 'TRAZABILIDAD_FISCAL_INCIERTA')
  const [edicionDuranteBorrado] = await Promise.all([
    editar(compraFiscal, cambios(estadoVenta, [{ id: l.id, destino: 'gasto' }], { confirmarCompensacion: true }), 409),
    borrarFiscal(venta.id),
  ])
  assert.equal(edicionDuranteBorrado.dependencia, 'TRAZABILIDAD_FISCAL_INCIERTA')
  await api('/dte/' + venta.id, { status: 404 })
  assert.equal((await fichaEdicion(compraFiscal)).revision, estadoVenta.revision)
  assert.equal((await editar(compraFiscal, cambios(revisionSinUso, [{ id: l.id, destino: 'gasto' }], {
    confirmarCompensacion: true,
  }), 409)).codigo, 'COMPRA_EDICION_DESACTUALIZADA')

  const nota = await fiscal('05')
  await borrarFiscal(nota.id)
  await api('/dte/' + nota.id, { status: 404 })
  const trasAmbosBorrados = await fichaEdicion(compraFiscal)
  assert.equal(trasAmbosBorrados.lineas[0].codigo, 'TRAZABILIDAD_FISCAL_INCIERTA')
  assert.equal((await editar(compraFiscal, cambios(trasAmbosBorrados, [{ id: l.id, destino: 'gasto' }], {
    confirmarCompensacion: true,
  }), 409)).dependencia, 'TRAZABILIDAD_FISCAL_INCIERTA')
  assert.equal(await saldoProducto(productoFiscal), 10)
  assert.deepEqual(await kardex(productoFiscal.id), kSinUso)
  assert.equal(sql('SELECT count(*) FROM public.huellas_fiscales_compras'), '2')
  console.log('Venta y nota de crédito, borradas por separado y juntas: bloqueo fiscal persistente, aislamiento y Kardex intacto.')

  const diaSiguiente = sumarDia(hoyRecepcion)
  const productoAlta = await crearProducto('ED-ALTA-FISCAL')
  const compraAlta = await guardar(captura(prefijo + '-ED-ALTA-FISCAL', { fechaEmision: diaSiguiente }))
  const lineaAlta = (await detalle(compraAlta)).lineas[0]
  await confirmaIngreso({
    ...ingresoEdicion(compraAlta, [filaFisica(productoAlta, lineaAlta.id, 10)]), fechaRecepcion: diaSiguiente,
  })
  const previoAlta = await fichaEdicion(compraAlta)
  assert.equal(previoAlta.lineas[0].estado, 'requiere_compensacion')
  const [altaFiscal, edicionDuranteAlta] = await Promise.all([
    fiscal('01', a, diaSiguiente),
    editar(compraAlta, cambios(previoAlta, [{ id: lineaAlta.id, destino: 'gasto' }], {
      confirmarCompensacion: true,
    }), [200, 409]),
  ])
  await borrarFiscal(altaFiscal.id)
  if (edicionDuranteAlta.status === 200) {
    assert.equal(await saldoProducto(productoAlta), 0)
    assert.equal((await fichaEdicion(compraAlta)).lineas[0].codigo, 'REVERSION_PREVIA')
  } else {
    assert.equal(edicionDuranteAlta.codigo, 'COMPRA_EDICION_DESACTUALIZADA')
    assert.equal(await saldoProducto(productoAlta), 10)
    assert.equal((await fichaEdicion(compraAlta)).lineas[0].codigo, 'TRAZABILIDAD_FISCAL_INCIERTA')
  }
  console.log('Alta fiscal y edición concurrentes: se respetó el orden de confirmación y se conservó la evidencia tras borrar el alta.')

  const empresaCorte = Number(sql(`
    INSERT INTO "AspNetUsers" (id,email,normalized_email,email_confirmed,phone_number_confirmed,two_factor_enabled,lockout_enabled,access_failed_count,
      administracion_empresas_innovasal) VALUES
      ('compras-corte-saliente','compras-corte-saliente@example.test','COMPRAS-CORTE-SALIENTE@EXAMPLE.TEST',true,false,false,false,0,null),
      ('compras-corte-entrante','compras-corte-entrante@example.test','COMPRAS-CORTE-ENTRANTE@EXAMPLE.TEST',true,false,false,false,0,null),
      ('compras-corte-operador','compras-corte-operador@example.test','COMPRAS-CORTE-OPERADOR@EXAMPLE.TEST',true,false,false,false,0,true);
    WITH nueva AS (
      INSERT INTO empresas (razon_social,creada_por_id,creada_en_utc,nit_normalizado,administrador_inicial_id)
      VALUES ('Empresa corte sintético','compras-corte-operador',now(),'00000070001001','compras-corte-saliente') RETURNING id
    ), miembro AS (
      INSERT INTO pertenencias_empresa (usuario_id,empresa_id) SELECT 'compras-corte-saliente',id FROM nueva
    )
    INSERT INTO invitaciones_administrador (empresa_id,email,email_normalizado,token_hash,vence_en_utc,solicitada_en_utc,
      solicitada_por_id,fallo_envio,aceptada_en_utc)
    SELECT id,'compras-corte-saliente@example.test','COMPRAS-CORTE-SALIENTE@EXAMPLE.TEST',repeat('a',64),now(),now(),
      'compras-corte-operador',false,now() FROM nueva RETURNING empresa_id;
  `))
  assert.ok(Number.isSafeInteger(empresaCorte) && empresaCorte > 2)
  const tokenSaliente = makeToken('compras-corte-saliente')
  const tokenEntrante = makeToken('compras-corte-entrante')
  const postCorte = (path, body) => api(path, { token: tokenSaliente, body, status: 201 })
  const bodegaCorte = await postCorte('/bodegas', { codigo: 'COMPRAS-CORTE', nombre: 'Bodega de corte sintético' })
  const estanteCorte = await postCorte('/bodegas/' + bodegaCorte.id + '/estantes', { codigo: 'CORTE', nombre: 'Estante de corte' })
  const proveedorCorte = await postCorte('/proveedores', { paisCodigo: 'MX', nombreLegal: 'Proveedor de corte sintético' })
  const productoCorte = await postCorte('/productos', { codigo: 'COMPRAS-CORTE', nombre: 'Pieza de corte',
    tipoItemCodigo: '1', tipoControlInventario: 'NINGUNO' })
  const vistaCorte = await vistaManual(captura(prefijo + '-REV-CORTE', { proveedorId: proveedorCorte.id,
    fechaEmision: diaSiguiente }), 200, tokenSaliente)
  const compraCorte = (await confirma(vistaCorte.comprobante, 201, tokenSaliente)).compraId
  const lineaCorte = (await api('/compras/' + compraCorte, { token: tokenSaliente })).lineas[0]
  await postCorte('/inventario/ingresos', { ...ingresoEdicion(compraCorte, [
    filaFisica(productoCorte, lineaCorte.id, 10, { estanteId: estanteCorte.id }),
  ]), fechaRecepcion: diaSiguiente })
  const documentoCorte = await fiscal('01', tokenEntrante, diaSiguiente)
  assert.ok(Number.isSafeInteger(documentoCorte.id))
  const edicionCorte = token => api(rutaEdicion(compraCorte), { token })
  const kardexCorte = token => api('/inventario/kardex?productoId=' + productoCorte.id, { token })
  const originalCorte = await kardexCorte(tokenSaliente)
  assert.equal((await edicionCorte(tokenSaliente)).lineas[0].estado, 'requiere_compensacion')

  const ejecutable = process.env.COMPRAS_PRUEBAS_PSQL ?? 'psql'
  const argumentos = [db.href, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-v', 'empresa_id=' + empresaCorte,
    '-v', 'entrante_id=compras-corte-entrante', '-v', 'saliente_id=compras-corte-saliente',
    '-v', 'operador_id=compras-corte-operador']
  const entornoPsql = { ...process.env, PGCLIENTENCODING: 'UTF8' }
  const ejecutarCorte = (nombre, ...opciones) => execFileSync(ejecutable,
    [...argumentos, ...opciones, '-f', `Backend/scripts/${nombre}.sql`], { encoding: 'utf8', env: entornoPsql })
  const prevalidacion = ejecutarCorte('prevalidar-corte-cartera')
  const manifiesto = prevalidacion.match(/Manifiesto ([a-f0-9]{32})/)
  assert.ok(/Habilitado t/.test(prevalidacion) && manifiesto, prevalidacion)
  ejecutarCorte('aplicar-corte-cartera', '-v', 'manifiesto_esperado=' + manifiesto[1], '-v', 'confirmar=true')
  const corte = Number(sql('SELECT id FROM cortes_cartera_empresa WHERE empresa_id=' + empresaCorte))
  assert.ok(Number.isSafeInteger(corte) && corte > 0)
  const conCorte = await edicionCorte(tokenEntrante)
  assert.equal(conCorte.lineas[0].codigo, 'TRAZABILIDAD_FISCAL_INCIERTA')

  const proceso = spawn(ejecutable, [...argumentos, '-v', 'corte_id=' + corte, '-v', 'confirmar=true', '-f', '-'],
    { env: entornoPsql, windowsHide: true })
  let salidaCorte = ''
  let errorCorte = ''
  proceso.stdout.on('data', data => { salidaCorte += data.toString() })
  proceso.stderr.on('data', data => { errorCorte += data.toString() })
  const termino = new Promise((resolve, reject) => {
    proceso.once('error', reject)
    proceso.once('close', codigo => codigo === 0 ? resolve() : reject(new Error(errorCorte)))
  })
  const esperar = async condicion => {
    for (let intento = 0; intento < 100; intento++) {
      if (condicion()) return
      await new Promise(resolve => setTimeout(resolve, 30))
    }
    assert.fail('La concurrencia del corte no alcanzó el estado esperado.')
  }
  let resultadoEntrante
  try {
    proceso.stdin.write('SELECT pg_advisory_lock(570167193860411);\n\\echo BLOQUEO_DEL_CORTE\n')
    await esperar(() => salidaCorte.includes('BLOQUEO_DEL_CORTE'))
    const edicionConcurrente = editar(compraCorte, cambios(conCorte, [{ id: lineaCorte.id, destino: 'gasto' }], {
      confirmarCompensacion: true,
    }), 403, tokenEntrante)
    await esperar(() => sql("SELECT EXISTS (SELECT 1 FROM pg_locks WHERE locktype='advisory' AND mode='ShareLock' AND NOT granted)") === 't')
    proceso.stdin.end('\\i Backend/scripts/revertir-corte-cartera.sql\nSELECT pg_advisory_unlock(570167193860411);\n')
    await termino
    resultadoEntrante = await edicionConcurrente
  } finally {
    proceso.stdin.destroy()
  }
  assert.equal(resultadoEntrante.status, 403)
  assert.equal(sql('SELECT empresa_id IS NULL FROM documentos WHERE id=' + documentoCorte.id), 't')
  assert.equal(sql('SELECT count(*) FROM huellas_fiscales_compras WHERE empresa_id=' + empresaCorte), '1')
  const despuesCorte = await edicionCorte(tokenSaliente)
  assert.equal(despuesCorte.lineas[0].codigo, 'TRAZABILIDAD_FISCAL_INCIERTA')
  assert.equal((await editar(compraCorte, cambios(despuesCorte, [{ id: lineaCorte.id, destino: 'gasto' }], {
    confirmarCompensacion: true,
  }), 409, tokenSaliente)).dependencia, 'TRAZABILIDAD_FISCAL_INCIERTA')
  assert.deepEqual(await kardexCorte(tokenSaliente), originalCorte)
  console.log('Corte oficial revertido: el DTE se desvinculó, la empresa conservó su huella y la edición concurrente perdió acceso.')
}
console.log('Edición de compras: auditoría, DTE inmutable, permisos, cantidades, lotes, series, compensación mixta/histórica, Kardex, cobertura histórica y concurrencia.')

if (process.env.CXP_PRUEBAS_NAVEGADOR === '1') {
  const { probarCuentasPorPagarEnEdge } = await import('./CuentasPorPagarBrowser.local.mjs')
  const casos = await Promise.all([1440, 390].map(async ancho => {
    const numero = prefijo + '-CXP-EDGE-' + ancho
    const compraId = await guardar(captura(numero, { moneda: 'EUR', condicionDocumentada: '1',
      fechaEmision: ancho === 1440 ? '2026-03-21' : '2026-03-22' }))
    return { ancho, numero, compraId }
  }))
  await probarCuentasPorPagarEnEdge(apiUrl.origin, a, casos, cxp)
}
