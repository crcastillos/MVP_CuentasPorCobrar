import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { closeSync, openSync, readFileSync } from 'node:fs'
import { mkdtemp } from 'node:fs/promises'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import { chromium } from 'playwright-core'
import { verificarCorteCartera } from './check-corte-cartera.mjs'

const pg = process.env.EMPRESAS_TEST_POSTGRES_BIN ?? 'C:/Program Files/PostgreSQL/17/bin'
const edge = process.env.EMPRESAS_TEST_CHROMIUM ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const soloApi = process.argv.includes('--solo-api')
const esquemaDirecto = process.argv.includes('--esquema-directo')
const configuracion = process.env.EMPRESAS_TEST_CONFIGURATION ?? (esquemaDirecto ? 'Release' : 'Debug')
const work = await mkdtemp(resolve('node_modules', '.empresas-test-'))
const data = join(work, 'pg')
const pgLog = join(work, 'postgres.log')
const apiProject = 'Backend/TributoSV.Api'
const migration = '20261208051036_AgregarAdministracionEmpresasInnovasal'
const ambiente = Object.fromEntries(Object.entries(process.env).filter(([nombre]) => !/^PG/i.test(nombre)))
const dbName = 'cobros_acceptance_empresas'

async function puertoLocal() {
  const servidor = createServer()
  await new Promise((ok, fallo) => servidor.once('error', fallo).listen(0, '127.0.0.1', ok))
  const { port } = servidor.address()
  await new Promise((ok, fallo) => servidor.close(error => error ? fallo(error) : ok()))
  return port
}

const pgPort = await puertoLocal()
const apiPort = await puertoLocal()
const webPort = await puertoLocal()
const base = `http://127.0.0.1:${apiPort}`
const web = `http://127.0.0.1:${webPort}`
const dbRoot = `postgresql://postgres@127.0.0.1:${pgPort}/postgres?sslmode=disable`
const dbUrl = `postgresql://postgres@127.0.0.1:${pgPort}/${dbName}?sslmode=disable`
const connection = `Host=127.0.0.1;Port=${pgPort};Database=${dbName};Username=postgres;SSL Mode=Disable;Timeout=5`
const credenciales = (nombre) => ({ email: `${nombre}@example.test`, password: `Prueba-${randomUUID()}-8!` })
const legado = credenciales('legado')
const interna = credenciales('innovasal')
const empresaA = credenciales('empresa-a')
const empresaB = credenciales('empresa-b')
const reserva = credenciales('reserva')
const env = {
  ...ambiente,
  PGCLIENTENCODING: 'UTF8',
  ConnectionStrings__DefaultConnection: connection,
  ASPNETCORE_ENVIRONMENT: 'Pruebas',
  DOTNET_ENVIRONMENT: 'Pruebas',
  Jwt__Secret: randomUUID() + randomUUID(),
  Admin__Email: legado.email,
  Admin__Password: legado.password,
  Invitaciones__Origen: web,
  Logging__LogLevel__Default: 'Warning',
  COBROS_TEST_BASE_URL: base,
  COBROS_TEST_DATABASE_URL: dbUrl,
  COBROS_TEST_PSQL: join(pg, 'psql.exe'),
  COBROS_TEST_EMAIL: legado.email,
  COBROS_TEST_PASSWORD: legado.password,
  TRIBUTO_API_PROXY_TARGET: base,
  VITE_API_URL: web,
}

function ejecutar(exe, args, opciones = {}) {
  return execFileSync(exe, args, { env, encoding: 'utf8', timeout: 120_000, stdio: 'inherit', ...opciones })
}

function sql(texto, destino = dbUrl) {
  return ejecutar(join(pg, 'psql.exe'), [destino, '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-f', '-'], {
    input: texto, stdio: ['pipe', 'pipe', 'inherit'],
  }).trim()
}

function iniciar(exe, args, nombre, cwd) {
  const log = join(work, nombre + '.log')
  const salida = openSync(log, 'w')
  try {
    return { log, hijo: spawn(exe, args, { cwd, env, windowsHide: true, stdio: ['ignore', salida, salida] }) }
  } finally {
    closeSync(salida)
  }
}

async function listo(servicio, url) {
  for (let intento = 0; intento < 45; intento++) {
    if (servicio.hijo.exitCode !== null) throw new Error(readFileSync(servicio.log, 'utf8'))
    const respuesta = await fetch(url, { signal: AbortSignal.timeout(1000) }).catch(() => null)
    if (respuesta?.ok) return
    await esperar(350)
  }
  throw new Error(`Sin respuesta de ${url}. ${readFileSync(servicio.log, 'utf8')}`)
}

async function solicitar(path, { token, datos, estado = 200, method = datos ? 'POST' : 'GET' } = {}) {
  const res = await fetch(base + path, {
    method, signal: AbortSignal.timeout(15_000),
    headers: { ...(token && { Authorization: 'Bearer ' + token }), ...(datos && { 'Content-Type': 'application/json' }) },
    body: datos ? JSON.stringify(datos) : undefined,
  })
  const texto = await res.text()
  assert.ok([estado].flat().includes(res.status), `${method} ${path} devolvió ${res.status} ${texto.slice(0, 400)}`)
  return { status: res.status, body: texto ? JSON.parse(texto) : null }
}

const iniciarSesion = async (datos) => (await solicitar('/api/auth/login', { datos })).body.accessToken
const ruta = '/api/administracion-innovasal/empresas'
const acceso = async (token) => (await solicitar('/api/users/me/acceso', { token })).body
const datosFiscales = {
  tipoPersona: '1', actividad: null, departamento: '01', municipio: '13', distrito: '03',
  complemento: 'Colonia sintética\nCalle de prueba, número 10', telefono: '22220000', correoFiscal: 'fiscal@example.test',
}
const correosCuenta = new Map()
const alta = (token, nit, razonSocial, administradorId, estado, extras = {}) =>
  solicitar(ruta, { token, datos: { ...datosFiscales, nit, razonSocial, administradorId,
    administradorEmail: correosCuenta.get(administradorId), ...extras }, estado })
const literal = (valor) => "'" + valor.replaceAll("'", "''") + "'"
const ef = ['--no-build', '--configuration', configuracion, '--project', 'Backend/TributoSV.Infrastructure',
  '--startup-project', apiProject]
const ctl = join(pg, 'pg_ctl.exe')
let postgres = false
let api
let vite
let browser
let smtp
const mensajes = new Map()
const rechazarCorreo = new Set()

function prepararSmtp() {
  return createServer(socket => {
    socket.setEncoding('utf8')
    socket.write('220 localhost SMTP de pruebas\r\n')
    let buffer = ''
    let destino = ''
    let cuerpo = null
    socket.on('data', chunk => {
      buffer += chunk
      let fin
      while ((fin = buffer.indexOf('\r\n')) !== -1) {
        const linea = buffer.slice(0, fin)
        buffer = buffer.slice(fin + 2)
        if (cuerpo !== null) {
          if (linea !== '.') { cuerpo.push(linea); continue }
          const mensaje = cuerpo.join('\r\n')
          const pagina = mensaje.split('\r\n\r\n').slice(1).join('\r\n\r\n')
          const texto = /Content-Transfer-Encoding: base64/i.test(mensaje)
            ? Buffer.from(pagina, 'base64').toString('utf8')
            : pagina.replaceAll('=\r\n', '').replace(/=([0-9A-F]{2})/g, (_, codigo) => String.fromCharCode(parseInt(codigo, 16)))
          if (rechazarCorreo.has(destino)) socket.write('554 fallo sintético\r\n')
          else {
            mensajes.set(destino, texto)
            socket.write('250 aceptado localmente\r\n')
          }
          cuerpo = null
        } else if (linea.startsWith('RCPT TO:')) {
          destino = linea.match(/<([^>]+)>/)?.[1]
          socket.write('250 OK\r\n')
        } else if (linea === 'DATA') {
          cuerpo = []
          socket.write('354 Continúe\r\n')
        } else if (linea === 'QUIT') socket.end('221 cierre\r\n')
        else socket.write('250 localhost\r\n')
      }
    })
  })
}

function iniciarApi() {
  return iniciar('dotnet', [`bin/${configuracion}/net10.0/TributoSV.Api.dll`, '--urls', base], 'api', apiProject)
}

async function iniciarUI(usuario) {
  const page = await browser.newPage()
  await page.goto(web + '/login')
  await page.locator('#login-email').fill(usuario.email)
  await page.locator('#login-password').fill(usuario.password)
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
  return page
}

try {
  ejecutar('dotnet', ['build', apiProject + '/TributoSV.Api.csproj', '--configuration', configuracion,
    '--no-restore', '-m:1', '-nr:false', '-p:UseSharedCompilation=false'])
  ejecutar(join(pg, 'initdb.exe'), ['-D', data, '-U', 'postgres', '-A', 'trust', '--encoding=UTF8', '--no-locale'])
  ejecutar(ctl, ['-D', data, '-l', pgLog, '-o', `-h 127.0.0.1 -p ${pgPort} -c shared_buffers=16MB`, '-w', 'start'])
  postgres = true
  assert.equal(resolve(sql('SHOW data_directory;', dbRoot)), resolve(data))
  sql(`CREATE DATABASE ${dbName};`, dbRoot)
  assert.equal(sql('SELECT current_database();'), dbName)
  if (esquemaDirecto) {
    const esquema = join(work, 'esquema.sql')
    ejecutar('dotnet', ['ef', 'dbcontext', 'script', '--output', esquema, ...ef])
    sql(readFileSync(esquema, 'utf8'))
    sql(`INSERT INTO "CAT029" (codigo, nombre, activo, fuente, created_at, updated_at)
      VALUES ('1', 'Natural', TRUE, 'Prueba local', now(), now()), ('2', 'Jurídica', TRUE, 'Prueba local', now(), now());`)
  } else {
    ejecutar('dotnet', ['ef', 'database', 'update', migration, '--connection', connection, ...ef])
  }
  sql(`
    INSERT INTO "AspNetUsers" (id, email_confirmed, phone_number_confirmed, two_factor_enabled,
      lockout_enabled, access_failed_count${esquemaDirecto ? ', reservada_para_empresa' : ''})
      VALUES ('historica-fixture', FALSE, FALSE, FALSE, FALSE, 0${esquemaDirecto ? ', FALSE' : ''});
    INSERT INTO empresas (nit_normalizado, razon_social, creada_por_id, administrador_inicial_id, creada_en_utc${esquemaDirecto ? ', cartera_habilitada' : ''})
      VALUES ('000009999', 'Empresa histórica sintética', 'historica-fixture', 'historica-fixture', '2026-01-01T00:00:00Z'${esquemaDirecto ? ', FALSE' : ''});
    INSERT INTO pertenencias_empresa (usuario_id, empresa_id)
      SELECT 'historica-fixture', id FROM empresas WHERE nit_normalizado = '000009999';
  `)
  if (!esquemaDirecto) {
    ejecutar('dotnet', ['ef', 'database', 'update', '--connection', connection, ...ef])
    ejecutar('dotnet', ['ef', 'migrations', 'has-pending-model-changes', ...ef])
  }
  assert.equal(sql(`SELECT razon_social, nit_normalizado, tipo_persona IS NULL, nrc_normalizado IS NULL,
    usuario_id FROM empresas JOIN pertenencias_empresa ON empresa_id = id WHERE nit_normalizado = '000009999';`),
  'Empresa histórica sintética|000009999|t|t|historica-fixture')

  smtp = prepararSmtp()
  await new Promise((ok, fallo) => smtp.once('error', fallo).listen(0, '127.0.0.1', ok))
  sql(`INSERT INTO smtp_settings (id, host, port, use_ssl, username, password_encrypted, from_name, from_email, updated_at)
    VALUES (1, '127.0.0.1', ${smtp.address().port}, FALSE, '', '', 'Prueba', 'remitente@example.test', now());`)
  api = iniciarApi()
  await listo(api, base + '/health')
  const tokenLegado = await iniciarSesion(legado)
  await solicitar(ruta, { estado: 401 })
  await solicitar(ruta, { token: tokenLegado, estado: 403 })
  await solicitar(ruta + '/administrador-elegible', { token: tokenLegado, datos: { email: interna.email }, estado: 403 })
  await alta(tokenLegado, '000000001', 'Bloqueada', 'cualquiera', 403)
  const crearCuenta = async (datos, role, reservada = true) => {
    const cuenta = (await solicitar('/api/users', { token: tokenLegado, datos: { ...datos, role }, estado: 201 })).body
    correosCuenta.set(cuenta.id, cuenta.email)
    if (reservada) sql(`UPDATE "AspNetUsers" SET reservada_para_empresa = TRUE WHERE id = ${literal(cuenta.id)};`)
    return cuenta
  }
  const operador = await crearCuenta(interna, 'Usuario', false)
  const adminA = await crearCuenta(empresaA, 'Usuario')
  const adminB = await crearCuenta(empresaB, 'Usuario')
  const alternativa = await crearCuenta(reserva, 'Usuario')
  const adminDui = await crearCuenta(credenciales('solo-dui'), 'Usuario')
  const adminAmbos = await crearCuenta(credenciales('ambos'), 'Usuario')
  const adminJuridica = await crearCuenta(credenciales('juridica'), 'Usuario')
  const tokenInterno = await iniciarSesion(interna)
  await solicitar(ruta, { token: tokenInterno, estado: 403 })
  assert.equal(sql(`
    UPDATE "AspNetUsers" SET administracion_empresas_innovasal = TRUE
    WHERE id = ${literal(operador.id)} AND email_confirmed RETURNING id;
  `), operador.id)
  assert.deepEqual(await acceso(tokenInterno), { administracionInnovasal: true, configuraciones: true, legado: false, empresa: null, carteraEmpresa: false })
  const selects = ruta + '/catalogos-fiscales'
  await solicitar(selects, { token: tokenLegado, estado: 403 })
  const { body: catalogos } = await solicitar(selects, { token: tokenInterno })
  assert.deepEqual(catalogos.tipos.map(x => [x.codigo, x.nombre]), [['1', 'Natural'], ['2', 'Jurídica']])
  datosFiscales.actividad = catalogos.actividades[0].codigo
  for (const correoFiscal of ['sin-arroba', 'nombre usuario@example.test',
    'uno@example.test, dos@example.test', 'Dos <dos@example.test>']) {
    const invalido = await alta(tokenInterno, '000000001', 'Correo inválido', adminA.id, 400, { correoFiscal })
    assert.equal(invalido.body.campo, 'correoFiscal')
    assert.match(invalido.body.detail, /una sola dirección de correo válida/)
  }
  assert.equal(sql("SELECT COUNT(*) FROM empresas WHERE nit_normalizado = '000000001';"), '0')
  await alta(tokenInterno, '000000001', 'Distrito ajeno', adminA.id, 400, { distrito: '01' })
  await alta(tokenInterno, '000000001', 'NRC requerido', adminA.id, 400, { tipoPersona: '2' })
  await solicitar('/api/dte', { token: tokenInterno, estado: 403 })
  await solicitar('/api/users', { token: tokenInterno, estado: 403 })
  await alta(tokenInterno, 'a000000001', 'NIT inválido', adminA.id, 400)
  await alta(tokenInterno, '000000001', 'Cuenta interna', operador.id, 409)
  const rutaCandidatura = ruta + '/administrador-elegible'
  await solicitar(rutaCandidatura, { token: tokenInterno, datos: { email: 'ausente@example.test' }, estado: 404 })
  const pendiente = await crearCuenta(credenciales('sin-confirmar'), 'Usuario')
  sql(`UPDATE "AspNetUsers" SET email_confirmed = FALSE WHERE id = ${literal(pendiente.id)};`)
  await solicitar(rutaCandidatura, { token: tokenInterno, datos: { email: pendiente.email }, estado: 409 })
  const tokenA = await iniciarSesion(empresaA)
  const tokenB = await iniciarSesion(empresaB)

  const candidatura = await solicitar(ruta + '/administrador-elegible', { token: tokenInterno, datos: { email: empresaA.email } })
  assert.equal(candidatura.body.id, adminA.id)
  let internaUI
  if (!soloApi) {
    vite = iniciar('node', ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(webPort), '--strictPort'], 'vite')
    await listo(vite, web)
    browser = await chromium.launch({ executablePath: edge, headless: true, args: ['--disable-background-networking'] })
    internaUI = await iniciarUI(interna)
    await internaUI.getByRole('main').getByRole('button', { name: 'Abrir Administración INNOVASAL', exact: true }).click()
    await internaUI.getByRole('heading', { name: 'Empresas', exact: true }).waitFor()
  }
  async function altaValidada(nit, nombre, cuenta, extras = {}) {
    if (!internaUI) return alta(tokenInterno, nit, nombre, cuenta.id, 201, { administradorEmail: cuenta.email, ...extras })
    const juridica = extras.tipoPersona === '2'
    async function seleccionar(etiqueta, codigo) {
      await internaUI.getByRole('combobox', { name: etiqueta, exact: true }).click()
      await internaUI.getByRole('combobox', { name: `Buscar ${etiqueta.toLowerCase()}` }).fill(codigo)
      await internaUI.getByRole('option').filter({ hasText: `(${codigo})` }).click()
    }
    await internaUI.getByRole('button', { name: 'Registrar empresa' }).click()
    await seleccionar('Tipo de persona', extras.tipoPersona ?? '1')
    if (nit) await internaUI.getByLabel(/^NIT/).fill(nit)
    if (extras.dui) await internaUI.getByLabel(/^DUI/).fill(extras.dui)
    if (extras.nrc) await internaUI.getByLabel(/^NRC/).fill(extras.nrc)
    if (extras.identificadorFiscal) {
      await internaUI.getByLabel('Identificador fiscal registrado').click()
      await internaUI.locator(`[role="option"][data-valor="${extras.identificadorFiscal}"]`).click()
    }
    await internaUI.getByLabel(juridica ? 'Razón social' : 'Nombre completo').fill(nombre)
    await seleccionar('Actividad económica', datosFiscales.actividad)
    await seleccionar('Departamento', datosFiscales.departamento)
    await seleccionar('Municipio', datosFiscales.municipio)
    await seleccionar('Distrito', datosFiscales.distrito)
    await internaUI.getByLabel(/^Domicilio fiscal\s*\*?$/).fill(datosFiscales.complemento)
    await internaUI.getByLabel('Teléfono').fill(datosFiscales.telefono)
    await internaUI.getByLabel(/^Correo fiscal\s*\*?$/).fill(datosFiscales.correoFiscal)
    await internaUI.getByLabel(/^Correo del administrador\s*\*?$/).fill(cuenta.email)
    assert.equal(await internaUI.getByRole('button', { name: 'Buscar cuenta' }).count(), 0)
    await internaUI.getByRole('button', { name: 'Registrar empresa' }).click()
    const confirmar = internaUI.getByRole('checkbox')
    await confirmar.waitFor()
    if (cuenta.id === null) {
      assert.match(await confirmar.evaluate(el => el.closest('label')?.textContent), /Se enviará una invitación a/)
      assert.equal(mensajes.has(cuenta.email), false)
    }
    const registrar = internaUI.getByRole('button', { name: 'Registrar empresa' })
    assert.equal(await registrar.isEnabled(), false)
    await confirmar.check()
    await registrar.click()
    await internaUI.getByRole('cell', { name: nombre }).waitFor()
  }
  await altaValidada('0000-00001', 'Empresa sintética A', adminA, { identificadorFiscal: 'NIT' })
  await solicitar(rutaCandidatura, { token: tokenInterno, datos: { email: empresaA.email }, estado: 409 })
  assert.equal(sql("SELECT complemento FROM empresas WHERE nit_normalizado = '000000001';").replaceAll('\r\n', '\n'), datosFiscales.complemento)
  assert.equal(sql("SELECT correo_fiscal FROM empresas WHERE nit_normalizado = '000000001';"), datosFiscales.correoFiscal)
  console.log('OK API: correo único, casos inválidos sin alta y domicilio con salto de línea.')
  await altaValidada(null, 'Natural solo DUI', adminDui, { dui: '00000003-0', identificadorFiscal: 'DUI' })
  await altaValidada('000000031', 'Natural con ambos', adminAmbos, { dui: '00000003-2' })
  await altaValidada('00000000000133', 'Jurídica de prueba', adminJuridica,
    { tipoPersona: '2', nrc: '0000-10', identificadorFiscal: 'NIT' })
  assert.equal(sql("SELECT dui_normalizado, identificador_fiscal, nit_normalizado IS NULL FROM empresas WHERE razon_social = 'Natural solo DUI';"), '000000030|DUI|t')
  assert.equal(sql("SELECT nit_normalizado, dui_normalizado, identificador_fiscal IS NULL FROM empresas WHERE razon_social = 'Natural con ambos';"), '000000031|000000032|t')
  assert.equal(sql("SELECT nrc_normalizado, correo_fiscal FROM empresas WHERE razon_social = 'Jurídica de prueba';"), '000010|fiscal@example.test')

  const duplicadas = await Promise.all([
    alta(tokenInterno, '0000-00002', 'Empresa sintética B', adminB.id, [201, 409]),
    alta(tokenInterno, '000 000 002', 'Empresa sintética B', alternativa.id, [201, 409]),
  ])
  const creada = duplicadas.find(res => res.status === 201)?.body
  assert.ok(creada)
  assert.equal(duplicadas.find(res => res.status === 409)?.body.codigo, 'EMPRESA_NIT_DUPLICADO')
  const perdedora = creada.administradorInicialId === adminB.id ? alternativa : adminB
  await alta(tokenInterno, null, 'DUI repetido', perdedora.id, 409, { dui: '000 000 030' })
  await alta(tokenInterno, '000000032', 'Identificación cruzada', perdedora.id, 409)
  const nuevoCandidato = await crearCuenta(credenciales('reserva-nrc'), 'Usuario')
  const repetidasNrc = await Promise.all([
    alta(tokenInterno, '000000041', 'NRC concurrente A', perdedora.id, [201, 409], { tipoPersona: '2', nrc: '000-011' }),
    alta(tokenInterno, '000000042', 'NRC concurrente B', nuevoCandidato.id, [201, 409], { tipoPersona: '2', nrc: '000011' }),
  ])
  assert.equal(repetidasNrc.filter(x => x.status === 201).length, 1)
  assert.equal(repetidasNrc.find(x => x.status === 409)?.body.codigo, 'EMPRESA_NRC_DUPLICADO')
  const sinAsignar = repetidasNrc[0].status === 201 ? nuevoCandidato : perdedora
  await alta(tokenInterno, '000000043', 'NRC repetido', sinAsignar.id, 409, { tipoPersona: '2', nrc: '000010' })
  const nuevaCuenta = await crearCuenta(credenciales('reserva-cruce'), 'Usuario')
  const cruzadas = await Promise.all([
    alta(tokenInterno, '000000045', 'Cruce NIT', sinAsignar.id, [201, 409]),
    alta(tokenInterno, null, 'Cruce DUI', nuevaCuenta.id, [201, 409], { dui: '000-000045' }),
  ])
  assert.equal(cruzadas.filter(x => x.status === 201).length, 1)
  assert.equal(cruzadas.find(x => x.status === 409)?.body.codigo, 'EMPRESA_IDENTIFICACION_EN_CONFLICTO')
  const tokenGanadora = creada.administradorInicialId === adminB.id ? tokenB : await iniciarSesion(reserva)
  const duplicadaCuenta = await alta(tokenInterno, '000000003', 'Cuenta repetida', creada.administradorInicialId, 409)
  assert.equal(duplicadaCuenta.body.codigo, 'EMPRESA_CUENTA_NO_ELEGIBLE')
  assert.equal((await acceso(tokenA)).empresa.nit, '000000001')
  assert.equal((await acceso(tokenGanadora)).empresa.nit, '000000002')
  const registros = (await solicitar(ruta, { token: tokenInterno })).body
  assert.equal(registros.length, 8)
  assert.ok(registros.filter(x => x.nit !== '000009999').every(x => x.creadaPorId === operador.id && Date.parse(x.creadaEnUtc)))
  assert.equal(sql('SELECT COUNT(*) FROM pertenencias_empresa;'), '8')
  for (const token of [tokenA, tokenGanadora]) {
    for (const path of [ruta, selects, '/api/clientes', '/api/dte', '/api/reportes/cuentas-por-cobrar', '/api/catalogos/maestros', '/api/admin/smtp', '/api/users']) {
      await solicitar(path, { token, estado: 403 })
    }
    await alta(token, '000000003', 'No autorizada', perdedora.id, 403)
    await solicitar('/api/auth/session', { token })
  }
  if (!soloApi) {
    const clienteUI = await iniciarUI(empresaA)
    await clienteUI.getByRole('heading', { name: 'Empresa sintética A' }).waitFor()
    assert.equal(await clienteUI.getByRole('main').getByRole('button', { name: 'Abrir Administración INNOVASAL', exact: true }).count(), 0)
    assert.equal(await clienteUI.getByRole('main').getByRole('button', { name: 'Abrir Cuentas por cobrar', exact: true }).count(), 0)
    const legadoUI = await iniciarUI(legado)
    await legadoUI.getByRole('main').getByRole('button', { name: 'Abrir Cuentas por cobrar', exact: true }).waitFor()
    assert.equal(await legadoUI.getByRole('main').getByRole('button', { name: 'Abrir Administración INNOVASAL', exact: true }).count(), 0)
    console.log('OK alta en la SPA y visibilidad por tipo de cuenta.')
  }

  const adminProtegido = await crearCuenta(credenciales('admin-protegido'), 'Admin')
  const cuentaLegada = await crearCuenta(credenciales('cuenta-legada'), 'Usuario', false)
  const bloqueada = await crearCuenta(credenciales('cuenta-bloqueada'), 'Usuario')
  sql(`UPDATE "AspNetUsers" SET lockout_end = now() + interval '1 hour' WHERE id = ${literal(bloqueada.id)};`)
  for (const protegida of [adminProtegido, cuentaLegada, bloqueada, pendiente, operador, adminA]) {
    await alta(tokenInterno, '000000080', 'No debe persistir', protegida.id, 409)
  }
  assert.equal(sql("SELECT COUNT(*) FROM empresas WHERE nit_normalizado = '000000080';"), '0')
  assert.equal(sql(`SELECT reservada_para_empresa FROM "AspNetUsers" WHERE id = ${literal(cuentaLegada.id)};`), 'f')

  const emailInvitado = 'invitado!area@example.test'
  const consulta = ruta + '/previsualizar'
  const estadoEmpresa = async nit => (await solicitar(ruta, { token: tokenInterno })).body.find(x => x.nit === nit)
  const payload = { ...datosFiscales, nit: '000000081', razonSocial: 'Empresa por invitación', administradorEmail: emailInvitado }
  const vistaPrevia = await solicitar(consulta, { token: tokenInterno, datos: payload })
  assert.deepEqual(vistaPrevia.body, { id: null, email: emailInvitado, nombreCompleto: null })
  assert.equal(await estadoEmpresa(payload.nit), undefined)
  assert.equal(mensajes.size, 0)
  rechazarCorreo.add(emailInvitado)
  await altaValidada(payload.nit, payload.razonSocial, { email: emailInvitado, id: null })
  const empresaInvitada = await estadoEmpresa(payload.nit)
  assert.equal(empresaInvitada.invitacion.estado, 'falloEnvio')
  assert.equal(empresaInvitada.administradorInicialId, null)
  assert.equal(sql(`SELECT COUNT(*) FROM "AspNetUsers" WHERE email = ${literal(emailInvitado)};`), '0')
  assert.equal(sql(`SELECT COUNT(*) FROM pertenencias_empresa WHERE empresa_id = ${empresaInvitada.id};`), '0')
  await alta(tokenInterno, '000000082', 'Invitación duplicada', null, 409, { administradorEmail: emailInvitado })
  await solicitar('/api/users', { token: tokenLegado, datos: { ...credenciales('invitado!area'), role: 'Usuario' }, estado: 409 })
  const reenviar = ruta + `/${empresaInvitada.id}/invitacion/reenviar`
  for (const token of [tokenA, tokenLegado]) await solicitar(reenviar, { token, method: 'POST', estado: 403 })

  rechazarCorreo.delete(emailInvitado)
  if (internaUI) {
    const fila = internaUI.getByRole('row').filter({ hasText: payload.razonSocial })
    await fila.getByText('Falló el envío').waitFor()
    await fila.getByRole('button', { name: 'Reenviar invitación' }).click()
    await fila.getByText('Invitación pendiente').waitFor()
  } else {
    assert.equal((await solicitar(reenviar, { token: tokenInterno, method: 'POST' })).body.estado, 'pendiente')
  }
  const enlaceRecibido = () => {
    const enlace = mensajes.get(emailInvitado)?.match(/https?:\/\/[^"\s]+\/aceptar-invitacion#token=[A-Za-z0-9_-]+/)?.[0]
    assert.ok(enlace, 'Se esperaba un enlace capturado por SMTP local.')
    assert.ok(new URL(enlace).origin === web, 'El enlace debe usar el origen configurado.')
    return enlace
  }
  const tokenDelEnlace = enlace => new URLSearchParams(new URL(enlace).hash.slice(1)).get('token')
  const previo = tokenDelEnlace(enlaceRecibido())
  const rutaInvitacion = '/api/invitaciones-administrador'
  const operacion = (accion, token, estado = 200) => solicitar(rutaInvitacion + '/' + accion, { datos: { token }, estado })
  const sha = valor => createHash('sha256').update(valor).digest('hex').toUpperCase()
  assert.ok(sql(`SELECT token_hash FROM invitaciones_administrador WHERE empresa_id = ${empresaInvitada.id};`) === sha(previo))
  await solicitar(reenviar, { token: tokenInterno, method: 'POST', estado: 409 })
  await solicitar(rutaInvitacion + '/aceptar', { estado: 405 })
  assert.equal((await operacion('consultar', previo)).body.email, emailInvitado)
  sql(`UPDATE invitaciones_administrador SET vence_en_utc = now() - interval '1 minute',
    solicitada_en_utc = now() - interval '2 days' WHERE empresa_id = ${empresaInvitada.id};`)
  assert.equal((await estadoEmpresa(payload.nit)).invitacion.estado, 'vencida')
  await operacion('aceptar', previo, 404)
  await solicitar(reenviar, { token: tokenInterno, method: 'POST' })
  const nuevoEnlace = enlaceRecibido()
  const nuevoToken = tokenDelEnlace(nuevoEnlace)
  assert.ok(nuevoToken !== previo)
  await operacion('consultar', previo, 404)
  await operacion('aceptar', previo, 404)
  if (browser) {
    const paginas = await Promise.all([browser.newPage(), browser.newPage()])
    for (const pagina of paginas) {
      await pagina.goto(nuevoEnlace)
      await pagina.getByText(emailInvitado, { exact: false }).waitFor()
      assert.equal(new URL(pagina.url()).hash, '')
    }
    assert.equal((await estadoEmpresa(payload.nit)).administradorInicialId, null)
    const resultados = await Promise.all(paginas.map(async pagina => {
      const respuesta = pagina.waitForResponse(x => x.url().endsWith(rutaInvitacion + '/aceptar') && x.request().method() === 'POST')
      await pagina.getByRole('button', { name: 'Aceptar invitación' }).click()
      const recibida = await respuesta
      assert.equal(recibida.headers()['set-cookie'], undefined)
      return recibida.status()
    }))
    assert.deepEqual(resultados.sort(), [200, 404])
    await Promise.any(paginas.map(pagina => pagina.getByRole('link', { name: 'Ir a iniciar sesión' }).waitFor()))
  } else {
    const resultados = await Promise.all([
      operacion('aceptar', nuevoToken, [200, 404]), operacion('aceptar', nuevoToken, [200, 404]),
    ])
    assert.deepEqual(resultados.map(x => x.status).sort(), [200, 404])
  }
  await operacion('aceptar', nuevoToken, 404)
  await solicitar(reenviar, { token: tokenInterno, method: 'POST', estado: 409 })
  const aceptada = await estadoEmpresa(payload.nit)
  assert.equal(aceptada.invitacion.estado, 'aceptada')
  assert.equal(sql(`SELECT email_confirmed, password_hash IS NULL, reservada_para_empresa
    FROM "AspNetUsers" WHERE id = ${literal(aceptada.administradorInicialId)};`), 't|t|t')
  assert.equal(sql(`SELECT COUNT(*) FROM "AspNetUserRoles" WHERE user_id = ${literal(aceptada.administradorInicialId)};`), '0')
  assert.equal(sql(`SELECT empresa_id FROM pertenencias_empresa WHERE usuario_id = ${literal(aceptada.administradorInicialId)};`), String(aceptada.id))
  const otp = '81723016'
  sql(`INSERT INTO one_time_codes (user_id, code_hash, purpose, created_at, expires_at, attempts)
    VALUES (${literal(aceptada.administradorInicialId)}, ${literal(sha(otp))}, 'Login', now(), now() + interval '5 minutes', 0);`)
  const tokenInvitado = (await solicitar('/api/auth/login-otp', { datos: { email: emailInvitado, otp } })).body.accessToken
  const accesoInvitado = await acceso(tokenInvitado)
  assert.equal(accesoInvitado.empresa.id, aceptada.id)
  assert.equal(accesoInvitado.legado, false)
  assert.equal(accesoInvitado.administracionInnovasal, false)
  await solicitar(ruta, { token: tokenInvitado, estado: 403 })
  await solicitar('/api/dte', { token: tokenInvitado, estado: 403 })
  const bitacora = readFileSync(api.log, 'utf8')
  assert.ok(!bitacora.includes(previo) && !bitacora.includes(nuevoToken), 'La bitácora no debe incluir enlaces ni tokens.')
  console.log('OK invitación: reserva, SMTP fallido y reenvío, enlace configurado, expiración, uso único concurrente y acceso por OTP.')
  await reiniciarApi()
  const { tokenEmpresa, tokenAjeno } = await verificarCorteCartera({
    solicitar, sql, crearCuenta, credenciales, iniciarSesion, iniciarUI, acceso, tokenInterno, operador,
    salida: aceptada, tokenSaliente: tokenInvitado, segunda: (await acceso(tokenA)).empresa, tokenSegunda: tokenA,
    navegador: browser, base,
    psql: (archivo, variables) => ejecutar(join(pg, 'psql.exe'), [
      dbUrl, '-X', '-qAt', ...Object.entries(variables).flatMap(([nombre, valor]) => ['-v', `${nombre}=${valor}`]),
      '-f', `Backend/scripts/${archivo}.sql`,
    ], { stdio: ['ignore', 'pipe', 'pipe'] }),
  })
  const cobros = '/api/catalogos/cobros'
  const maestro = '/api/catalogos/maestros/CAT019'
  const catalogosAdmin = (await solicitar(cobros + '/administracion', { token: tokenInterno })).body
  const forma = catalogosAdmin.formas.find(x => x.codigo === '01')
  const editarForma = cobros + `/formas/${forma.id}/disponibilidad`
  const importacion = { archivo: 'prueba.md', contenido: '# CAT-019\n| Código | ACTIVIDADES ECONÓMICAS |\n| --- | --- |\n| TEST003 | Actividad importada de prueba |' }
  const banco = (await solicitar(cobros + '/bancos', { token: tokenInterno, datos: { nombre: 'Banco de permisos' , activo: true } })).body
  const rutaBanco = cobros + `/bancos/${banco.id}`
  const operaciones = [
    [cobros + '/administracion', 'GET'], [editarForma, 'PUT', { activo: false }],
    [cobros + '/bancos', 'POST', { nombre: 'Banco bloqueado', activo: true }],
    [rutaBanco, 'PUT', { nombre: 'Banco editado', activo: true }], [rutaBanco, 'DELETE'],
    [maestro + '/encabezado', 'PUT', { titulo: 'Sin permiso', descripcion: 'Prueba' }],
    [maestro + '/registros', 'POST', { codigo: 'TEST002', nombre: 'Registro sintético' }],
    [maestro + '/importacion/previsualizacion', 'POST', importacion], [maestro + '/importacion', 'POST', importacion],
    ['/api/catalogos/importar', 'POST', { nombre: 'formas_pago', items: [{ codigo: '01', nombre: 'Prueba' }] }],
  ]
  for (const cuenta of [tokenEmpresa, tokenLegado, tokenAjeno]) {
    await solicitar(cobros, { token: cuenta })
    await solicitar(maestro, { token: cuenta })
    for (const [path, method, datos] of operaciones) await solicitar(path, { token: cuenta, method, datos, estado: 403 })
  }
  for (const path of ['/api/dte', '/api/clientes', '/api/dte/1/cobros', '/api/reportes/cuentas-por-cobrar',
    '/api/users', '/api/admin/smtp']) await solicitar(path, { token: tokenInterno, estado: 403 })
  await solicitar(editarForma, { token: tokenInterno, method: 'PUT', datos: { activo: false }, estado: 204 })
  assert.ok(!(await solicitar(cobros, { token: tokenEmpresa })).body.formas.some(x => x.id === forma.id))
  await solicitar(editarForma, { token: tokenInterno, method: 'PUT', datos: { activo: forma.activo }, estado: 204 })
  await solicitar(rutaBanco, { token: tokenInterno, method: 'PUT', datos: { nombre: 'Banco actualizado', activo: true } })
  await solicitar(rutaBanco, { token: tokenInterno, method: 'DELETE', estado: 204 })
  await solicitar(maestro + '/registros', { token: tokenInterno, datos: { codigo: 'TEST002', nombre: 'Registro sintético' } })
  await solicitar(maestro + '/importacion/previsualizacion', { token: tokenInterno, datos: importacion })
  const importada = await solicitar(maestro + '/importacion', { token: tokenInterno, datos: importacion })
  assert.equal(importada.body.nuevos, 1)
  await solicitar('/api/catalogos/importar', { token: tokenInterno, datos: operaciones.at(-1)[2], estado: 409 })
  if (internaUI) {
    await internaUI.getByRole('navigation', { name: 'Ruta de navegación' }).getByRole('button', { name: 'Inicio', exact: true }).click()
    assert.equal(await internaUI.getByRole('main').getByRole('button', { name: 'Abrir Cuentas por cobrar', exact: true }).count(), 0)
    assert.equal(await internaUI.getByRole('main').getByRole('button', { name: 'Abrir Clientes', exact: true }).count(), 0)
    await internaUI.getByRole('main').getByRole('button', { name: 'Abrir Administración INNOVASAL', exact: true }).waitFor()
    await internaUI.getByRole('main').getByRole('button', { name: 'Abrir Configuraciones', exact: true }).click()
    const abrir = nombre => internaUI.getByRole('button', { name: nombre, exact: true }).click()
    const cerrar = () => abrir('Cerrar')
    await abrir('Formas de pago')
    await abrir('Desactivar Billetes y monedas')
    await internaUI.getByRole('button', { name: 'Activar Billetes y monedas', exact: true }).waitFor()
    await abrir('Activar Billetes y monedas')
    await internaUI.getByRole('button', { name: 'Desactivar Billetes y monedas', exact: true }).waitFor()
    await cerrar()
    await abrir('Instituciones bancarias')
    await abrir('Agregar institución')
    await internaUI.locator('#banco-nombre').fill('Banco de Edge')
    await abrir('Guardar')
    await internaUI.getByRole('button', { name: 'Entendido' }).click()
    await internaUI.getByText('Banco de Edge', { exact: true }).waitFor()
    await cerrar()
    await abrir('Catálogos maestros')
    const catalogo = (await solicitar('/api/catalogos/maestros', { token: tokenInterno })).body.find(x => x.codigo === 'CAT019')
    await abrir('Editar encabezado de ' + catalogo.titulo)
    await internaUI.locator('#maestro-descripcion').fill('Descripción comprobada en Edge')
    await abrir('Guardar')
    await internaUI.getByText('Descripción comprobada en Edge', { exact: true }).waitFor()
    await cerrar()
  } else {
    await solicitar(maestro + '/encabezado', { token: tokenInterno, method: 'PUT',
      datos: { titulo: 'Actividades de prueba', descripcion: 'Configuraciones' } })
  }
  console.log('OK Configuraciones: administración interna y lectura operacional separadas, con escrituras e importación verificadas.')
  sql(`UPDATE "AspNetUsers" SET administracion_empresas_innovasal = FALSE WHERE id = ${literal(operador.id)};`)
  await solicitar(ruta, { token: tokenInterno, estado: 403 })
  await solicitar('/api/dte', { token: tokenInterno, estado: 403 })
  console.log('OK permisos, revocación, auditoría, concurrencia y aislamiento entre dos empresas.')

  // El escenario histórico de cobros usa valores predeterminados de sus migraciones.
  if (!esquemaDirecto) {
    await reiniciarApi()
    ejecutar('node', ['scripts/check-cobros-api.mjs', '--historico'])
    sql("UPDATE formas_pago SET nombre = 'Giro bancario' WHERE codigo = '14';")
    ejecutar('node', ['scripts/check-cobros-api.mjs'])
  }
} finally {
  await browser?.close()
  smtp?.close()
  for (const proceso of [vite, api]) proceso?.hijo.kill()
  if (postgres) ejecutar(ctl, ['-D', data, '-m', 'fast', '-w', 'stop'])
}

async function reiniciarApi() {
  const anterior = once(api.hijo, 'exit')
  api.hijo.kill()
  await anterior
  api = iniciarApi()
  await listo(api, base + '/health')
}
