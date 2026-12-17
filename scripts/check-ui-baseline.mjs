import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crearCuentaConfiguraciones } from './cuenta-configuraciones-test.mjs'

/**
 * Baseline de UI (L0).
 *
 * Captura las pantallas críticas en tres tamaños, mide densidad (controles
 * enfocables visibles), uso del espacio (alto del documento, desbordes) y
 * contraste de texto renderizado. No modifica `src/` ni el comportamiento de
 * la aplicación: solo inicia sesión, siembra datos de ejemplo por la API
 * pública, recorre la SPA y guarda PNG + JSON.
 *
 * Requiere el entorno de aceptación local (`check-cobros-local.ps1 -Baseline`):
 *   COBROS_TEST_FRONTEND_URL, COBROS_TEST_BASE_URL, COBROS_TEST_EMAIL,
 *   COBROS_TEST_PASSWORD, COBROS_TEST_CHROMIUM.
 */

const requeridas = [
  'COBROS_TEST_FRONTEND_URL',
  'COBROS_TEST_BASE_URL',
  'COBROS_TEST_EMAIL',
  'COBROS_TEST_PASSWORD',
  'COBROS_TEST_CHROMIUM',
]
const faltantes = requeridas.filter((nombre) => !process.env[nombre])
if (faltantes.length) {
  console.error(`Faltan variables de entorno: ${faltantes.join(', ')}`)
  console.error('Ejecuta: ./scripts/check-cobros-local.ps1 -Baseline')
  process.exit(1)
}

const frontend = new URL(process.env.COBROS_TEST_FRONTEND_URL)
const api = new URL(process.env.COBROS_TEST_BASE_URL)
if (frontend.hostname !== '127.0.0.1' || api.hostname !== '127.0.0.1') {
  throw new Error('El baseline solo se ejecuta contra frontend y API locales (127.0.0.1).')
}

const credenciales = {
  email: process.env.COBROS_TEST_EMAIL,
  password: process.env.COBROS_TEST_PASSWORD,
}
const marca = 'Línea base UI'
const raiz = fileURLToPath(new URL('..', import.meta.url))
const sello = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const salida = process.env.UI_BASELINE_OUT
  ? join(process.env.UI_BASELINE_OUT, sello)
  : join(raiz, 'Documentacion', 'UI', 'baseline', sello)

const hoy = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/El_Salvador',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date())

const avisos = []
const metricas = []
const capturas = []
const verificaciones = []

function avisar(mensaje) {
  avisos.push(mensaje)
  console.warn(`  ! ${mensaje}`)
}

async function apiFetch(path, { method = 'GET', body, token, esperado = 200 } = {}) {
  const respuesta = await fetch(new URL(path, api), {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  })
  const texto = await respuesta.text()
  const permitidos = [esperado].flat()
  assert.ok(
    permitidos.includes(respuesta.status),
    `${method} ${path}: ${respuesta.status} ${texto.slice(0, 300)}`,
  )
  return texto ? JSON.parse(texto) : null
}

const redondear = (valor) => Math.round(valor * 100) / 100

function documentoEjemplo({ total, receptor, numero, indice }) {
  const gravada = redondear(total / 1.13)
  const iva = redondear(total - gravada)
  const primera = redondear(gravada * 0.6)
  const segunda = redondear(gravada - primera)
  return {
    identificacion: {
      version: 4,
      ambiente: '01',
      tipoDte: '03',
      tipoModelo: 1,
      tipoOperacion: 1,
      numeroControl: numero,
      codigoGeneracion: randomUUID().toUpperCase(),
      fecEmi: hoy,
      horEmi: '09:30:00',
      tipoMoneda: 'USD',
    },
    emisor: {
      nit: '0614-010100-101-1',
      nrc: '1234567',
      nombre: 'INNOVASAL, S.A. de C.V.',
      nombreComercial: 'INNOVASAL',
      codActividad: '82990',
      descActividad: 'Otras actividades de apoyo a las empresas',
      direccion: {
        departamento: '06',
        municipio: '14',
        distrito: '01',
        complemento: 'Calle Principal #1, San Salvador',
      },
      telefono: '2222-2222',
      correo: 'facturacion@example.test',
    },
    receptor: {
      nit: `0614-01010${indice}-101-${indice}`,
      nrc: `76543${indice}-1`,
      nombre: receptor,
      codActividad: '46100',
      descActividad: 'Venta al por mayor',
      direccion: {
        departamento: '06',
        municipio: '14',
        distrito: '02',
        complemento: 'Avenida Secundaria #2, San Salvador',
      },
      telefono: '2333-3333',
      correo: 'cliente@example.test',
    },
    cuerpoDocumento: [
      {
        numItem: 1,
        tipoItem: 1,
        cantidad: 1,
        codigo: 'SRV-001',
        descripcion: 'Servicio de consultoría',
        uniMedida: 59,
        precioUni: primera,
        montoDescu: 0,
        ventaNoSuj: 0,
        ventaExenta: 0,
        ventaGravada: primera,
        tributos: ['20'],
        ivaItem: redondear(primera * 0.13),
      },
      {
        numItem: 2,
        tipoItem: 1,
        cantidad: 1,
        codigo: 'SRV-002',
        descripcion: 'Soporte técnico mensual',
        uniMedida: 59,
        precioUni: segunda,
        montoDescu: 0,
        ventaNoSuj: 0,
        ventaExenta: 0,
        ventaGravada: segunda,
        tributos: ['20'],
        ivaItem: redondear(segunda * 0.13),
      },
    ],
    resumen: {
      totalNoSuj: 0,
      totalExenta: 0,
      totalGravada: gravada,
      subTotalVentas: gravada,
      descuNoSuj: 0,
      descuExenta: 0,
      descuGravada: 0,
      totalDescu: 0,
      tributos: [{ codigo: '20', descripcion: 'IVA 13%', valor: iva }],
      subTotal: gravada,
      ivaPerci: 0,
      ivaRete: 0,
      reteRenta: 0,
      montoTotalOperacion: total,
      totalPagar: total,
      totalLetras: 'MONTO EN LETRAS DE PRUEBA',
      condicionOperacion: 1,
    },
  }
}

async function limpiarSemilla(token) {
  const listado = await apiFetch(
    `/api/dte?cliente=${encodeURIComponent(marca)}&pageSize=50`,
    { token },
  )
  for (const item of listado.items ?? []) {
    await apiFetch(`/api/dte/${item.id}`, { method: 'DELETE', token })
  }
  return listado.items?.length ?? 0
}

async function sembrar() {
  const { accessToken } = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: credenciales,
  })
  const eliminados = await limpiarSemilla(accessToken)
  const configuracion = await crearCuentaConfiguraciones(body => apiFetch('/api/users', {
    method: 'POST', token: accessToken, esperado: 201, body,
  }))

  const definiciones = [
    { etiqueta: 'Contado', total: 282.5, credito: false },
    { etiqueta: 'Crédito', total: 282.5, credito: true, dias: 30 },
    { etiqueta: 'Crédito corto', total: 145, credito: true, dias: 15 },
  ]

  const creados = []
  for (const [indice, definicion] of definiciones.entries()) {
    const numero = `BASE-03-${String(indice + 1).padStart(3, '0')}`
    const documento = documentoEjemplo({
      total: definicion.total,
      receptor: `${marca} · ${definicion.etiqueta}`,
      numero,
      indice: indice + 1,
    })
    const guardado = await apiFetch('/api/dte', {
      method: 'POST',
      token: accessToken,
      esperado: 201,
      body: {
        documento,
        condicionPago: definicion.credito ? 'CREDITO' : 'CONTADO',
        ...(definicion.credito ? { modalidad: 'DIAS', diasCredito: definicion.dias ?? 30 } : {}),
      },
    })
    creados.push({
      id: guardado.id,
      numeroControl: guardado.numeroControl ?? numero,
      condicion: definicion.credito ? 'CREDITO' : 'CONTADO',
      etiqueta: definicion.etiqueta,
      archivo: documento,
    })
  }
  return { eliminados, creados, configuracion }
}

async function esperarRed(page, texto) {
  await page.getByText(texto, { exact: false }).first().waitFor({ timeout: 20000 })
}

async function intentar(etiqueta, accion) {
  try {
    await accion()
    return true
  } catch (error) {
    avisar(`${etiqueta}: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`)
    return false
  }
}

const medirEnPagina = () => {
  const esVisible = (elemento) => {
    const rect = elemento.getBoundingClientRect()
    const estilo = getComputedStyle(elemento)
    return (
      rect.width > 1 &&
      rect.height > 1 &&
      estilo.visibility !== 'hidden' &&
      estilo.display !== 'none' &&
      estilo.opacity !== '0' &&
      !elemento.closest('[inert]') &&
      elemento.getAttribute('aria-hidden') !== 'true'
    )
  }

  const selectorEnfocables =
    'a[href],button,input:not([type="hidden"]),select,textarea,[tabindex]:not([tabindex="-1"])'
  const enfocables = [...document.querySelectorAll(selectorEnfocables)].filter((elemento) => {
    if (elemento.disabled || elemento.getAttribute('aria-disabled') === 'true') return false
    return esVisible(elemento)
  })
  const enPantalla = enfocables.filter((elemento) => {
    const rect = elemento.getBoundingClientRect()
    return rect.top < window.innerHeight && rect.bottom > 0
  })

  const primerItem = [...document.querySelectorAll('main ul li')].find(
    (elemento) => !elemento.closest('[role="dialog"]') && esVisible(elemento),
  )
  const primerResultadoTop = primerItem ? Math.round(primerItem.getBoundingClientRect().top) : null

  // Contenedores con scroll propio fuera de diálogos: mide el scroll anidado de la lista.
  const scrollsAnidados = [...document.querySelectorAll('main *')].filter((elemento) => {
    if (elemento.closest('[role="dialog"]') || !esVisible(elemento)) return false
    const estilo = getComputedStyle(elemento)
    return (
      (estilo.overflowY === 'auto' || estilo.overflowY === 'scroll') &&
      elemento.scrollHeight > elemento.clientHeight + 1
    )
  }).length

  // En pantallas con diálogo, el documento no crece: mide el scroll interno del modal.
  const dialogo = document.querySelector('[role="dialog"]')
  let altoDialogo = null
  let excesoScrollModal = 0
  if (dialogo) {
    altoDialogo = Math.round(dialogo.getBoundingClientRect().height)
    for (const elemento of dialogo.querySelectorAll('*')) {
      const estilo = getComputedStyle(elemento)
      if (
        (estilo.overflowY === 'auto' || estilo.overflowY === 'scroll') &&
        elemento.scrollHeight > elemento.clientHeight
      ) {
        excesoScrollModal = Math.max(excesoScrollModal, elemento.scrollHeight - elemento.clientHeight)
      }
    }
  }

  const parsear = (valor) => {
    const coincidencia = valor.match(/rgba?\(([^)]+)\)/)
    if (!coincidencia) return null
    const partes = coincidencia[1].split(',').map((parte) => Number(parte.trim()))
    return { r: partes[0], g: partes[1], b: partes[2], a: partes[3] ?? 1 }
  }
  const lineal = (canal) => {
    const c = canal / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const luminancia = ({ r, g, b }) =>
    0.2126 * lineal(r) + 0.7152 * lineal(g) + 0.0722 * lineal(b)
  const contraste = (frente, fondo) => {
    const a = luminancia(frente)
    const b = luminancia(fondo)
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  }
  const fondoDe = (elemento) => {
    let actual = elemento
    while (actual && actual !== document.documentElement) {
      const estilo = getComputedStyle(actual)
      if (estilo.backgroundImage && estilo.backgroundImage !== 'none') return null
      const color = parsear(estilo.backgroundColor)
      if (color && color.a > 0.95) return color
      actual = actual.parentElement
    }
    return { r: 255, g: 255, b: 255, a: 1 }
  }

  const pares = new Map()
  let textosRevisados = 0
  let textosBajoContraste = 0
  const elementos = [...document.querySelectorAll('body *')].slice(0, 4000)
  for (const elemento of elementos) {
    if (elemento.closest('svg')) continue
    // Los controles deshabilitados están exentos de contraste (WCAG 1.4.3).
    if (elemento.closest('button:disabled, [disabled], [aria-disabled="true"]')) continue
    const textoPropio = [...elemento.childNodes]
      .filter((nodo) => nodo.nodeType === 3 && nodo.textContent.trim().length > 0)
      .map((nodo) => nodo.textContent.trim())
      .join(' ')
    if (!textoPropio || textoPropio.length > 120) continue
    if (!esVisible(elemento)) continue
    const estilo = getComputedStyle(elemento)
    const frente = parsear(estilo.color)
    const fondo = fondoDe(elemento)
    if (!frente || !fondo) continue
    const tamaño = Number.parseFloat(estilo.fontSize)
    const peso = Number.parseInt(estilo.fontWeight, 10) || 400
    const grande = tamaño >= 24 || (tamaño >= 18.66 && peso >= 700)
    const umbral = grande ? 3 : 4.5
    const ratio = contraste(frente, fondo)
    textosRevisados += 1
    if (ratio + 0.01 < umbral) {
      textosBajoContraste += 1
      const fondoTexto = `rgb(${fondo.r}, ${fondo.g}, ${fondo.b})`
      const clave = `${estilo.color}|${fondoTexto}|${tamaño}`
      const registro = pares.get(clave) ?? {
        color: estilo.color,
        fondo: fondoTexto,
        tamano: tamaño,
        umbral,
        ratio: Math.round(ratio * 100) / 100,
        cantidad: 0,
        ejemplo: textoPropio.slice(0, 60),
      }
      registro.cantidad += 1
      pares.set(clave, registro)
    }
  }
  const unicos = [...pares.values()].sort((a, b) => a.ratio - b.ratio)

  // Contraste no textual: color del icono frente al fondo en controles sin texto.
  const iconos = new Map()
  for (const control of document.querySelectorAll('button, a, [role="button"]')) {
    if (!esVisible(control) || control.disabled) continue
    if ((control.textContent ?? '').trim().length > 0) continue
    const estilo = getComputedStyle(control)
    const frente = parsear(estilo.color)
    const fondoIcono = fondoDe(control)
    if (!frente || !fondoIcono) continue
    const ratioIcono = contraste(frente, fondoIcono)
    if (ratioIcono + 0.01 < 3) {
      const clave = `${estilo.color}|${fondoIcono.r},${fondoIcono.g},${fondoIcono.b}`
      const registro = iconos.get(clave) ?? {
        color: estilo.color,
        fondo: `rgb(${fondoIcono.r}, ${fondoIcono.g}, ${fondoIcono.b})`,
        ratio: Math.round(ratioIcono * 100) / 100,
        cantidad: 0,
      }
      registro.cantidad += 1
      iconos.set(clave, registro)
    }
  }
  const iconosBajoContraste = [...iconos.values()].sort((a, b) => a.ratio - b.ratio)

  // Nombre accesible mínimo de los controles de formulario visibles.
  const controles = [...document.querySelectorAll('input:not([type="hidden"]),select,textarea')].filter(esVisible)
  const controlesSinNombre = []
  for (const control of controles) {
    const aria = (control.getAttribute('aria-label') ?? '').trim()
    const referenciado = (control.getAttribute('aria-labelledby') ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
      .join(' ')
      .trim()
    const etiquetas = control.labels?.length
      ? [...control.labels].map((etiqueta) => etiqueta.textContent.trim()).join(' ').trim()
      : ''
    const titulo = (control.getAttribute('title') ?? '').trim()
    if (!aria && !referenciado && !etiquetas && !titulo) {
      controlesSinNombre.push({
        etiqueta: control.tagName.toLowerCase(),
        tipo: control.getAttribute('type') ?? '',
        pista: control.getAttribute('placeholder') ?? '',
      })
    }
  }

  return {
    titulo: document.title,
    ruta: location.pathname + location.search,
    altoDocumento: document.documentElement.scrollHeight,
    altoVentana: window.innerHeight,
    desbordeHorizontal: document.documentElement.scrollWidth > window.innerWidth + 1,
    anchoDocumento: document.documentElement.scrollWidth,
    enfocablesTotales: enfocables.length,
    enfocablesEnPantalla: enPantalla.length,
    primerResultadoTop,
    scrollsAnidados,
    altoDialogo,
    excesoScrollModal,
    textosRevisados,
    fallosContraste: unicos.length,
    textosBajoContraste,
    controlesFormulario: controles.length,
    controlesSinNombre,
    iconosBajoContraste: iconosBajoContraste.length,
    peoresIconos: iconosBajoContraste.slice(0, 8),
    peoresContrastes: unicos.slice(0, 12),
    saltosDeLinea: Math.max(0, Math.round(document.documentElement.scrollHeight / window.innerHeight * 10) / 10 - 1),
  }
}

const viewports = [
  {
    nombre: 'escritorio',
    ancho: 1360,
    alto: 900,
    capturas: [
      'login',
      'login-otp',
      'menu',
      'leer-vacio',
      'leer-archivos',
      'registrados-lista',
      'registrados-ficha',
      'reportes-hub',
      'reporte-general',
      'reporte-cartera',
      'configuraciones',
      'configuraciones-formas',
      'clientes',
      'perfil',
      'perfil-password',
      'perfil-smtp',
    ],
  },
  {
    nombre: 'tablet',
    ancho: 1024,
    alto: 768,
    capturas: ['menu', 'leer-archivos', 'registrados-lista', 'registrados-ficha', 'reporte-general'],
  },
  {
    nombre: 'movil',
    ancho: 390,
    alto: 844,
    capturas: [
      'login',
      'login-otp',
      'menu',
      'leer-archivos',
      'registrados-lista',
      'registrados-ficha',
      'reportes-hub',
    ],
  },
  {
    nombre: 'compacto',
    ancho: 320,
    alto: 640,
    capturas: ['login', 'menu', 'leer-archivos', 'registrados-lista', 'registrados-ficha'],
  },
]

function crearCapturador(page, viewport) {
  let indice = 0
  return async function capturar(clave, destino = page) {
    if (!viewport.capturas.includes(clave)) return
    indice += 1
    const nombre = `${viewport.nombre}-${String(indice).padStart(2, '0')}-${clave}`
    try {
      await destino.evaluate(() => document.fonts.ready)
      await destino.waitForTimeout(300)
      await destino.screenshot({ path: join(salida, `${nombre}.png`) })
      const medida = await destino.evaluate(medirEnPagina)
      metricas.push({ clave, viewport: viewport.nombre, archivo: `${nombre}.png`, ...medida })
      capturas.push({ clave, viewport: viewport.nombre, archivo: `${nombre}.png` })
      console.log(
        `  · ${nombre}: ${medida.enfocablesEnPantalla}/${medida.enfocablesTotales} enfocables` +
          `, alto ${medida.altoDocumento}px, anidados ${medida.scrollsAnidados}` +
          `, sin nombre ${medida.controlesSinNombre.length}, iconos ${medida.iconosBajoContraste}` +
          (medida.altoDialogo ? `, modal ${medida.altoDialogo}px (+${medida.excesoScrollModal})` : '') +
          `, contraste ${medida.fallosContraste} fallos`,
      )
    } catch (error) {
      avisar(`${clave} (${viewport.nombre}): ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}

async function recorrer(page, capturar, semilla, viewportNombre) {
  const credito = semilla.creados.find((item) => item.condicion === 'CREDITO') ?? semilla.creados[0]
  const contado = semilla.creados.find((item) => item.condicion === 'CONTADO') ?? semilla.creados[0]

  await page.goto(new URL('/login', frontend).href, { waitUntil: 'domcontentloaded' })
  await page.locator('#login-email').waitFor({ timeout: 20000 })
  await capturar('login')

  await page.getByRole('button', { name: 'Código (OTP)', exact: true }).click()
  await page.waitForTimeout(400)
  await capturar('login-otp')
  await page.getByRole('tab', { name: 'Contraseña', exact: true }).click()

  await page.locator('#login-email').fill(credenciales.email)
  await page.locator('#login-password').fill(credenciales.password)
  await page.locator('button[type=submit]').click()
  await page.getByRole('main').getByRole('button', { name: 'Abrir Cuentas por cobrar', exact: true }).waitFor({ timeout: 20000 })

  // Verificación de teclado del menú de cuenta: flecha abajo abre y enfoca, Escape cierra y devuelve el foco.
  await page.getByRole('button', { name: /^Mi cuenta:/ }).focus()
  await page.keyboard.press('ArrowDown')
  await page.waitForTimeout(250)
  const menuFoco = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? null)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(250)
  const menuEscape = await page.evaluate(() => ({
    expandido: document.activeElement?.getAttribute('aria-expanded') ?? null,
    texto: document.activeElement?.textContent?.trim() ?? null,
  }))
  verificaciones.push({ viewport: viewportNombre, menuFoco, menuEscape })

  await capturar('menu')

  await page.getByRole('main').getByRole('button', { name: 'Abrir Cuentas por cobrar', exact: true }).click()
  await page.getByRole('heading', { name: 'Leer DTE' }).waitFor({ timeout: 20000 })
  await capturar('leer-vacio')

  await intentar('carga de archivos JSON', async () => {
    const entradas = page.locator('input[type="file"]')
    await entradas.first().setInputFiles(
      [contado, credito].map((item) => ({
        name: `${item.numeroControl}.json`,
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(item.archivo, null, 2), 'utf8'),
      })),
    )
    await page.getByRole('button', { name: 'Cargar', exact: true }).click({ timeout: 8000 })
    await esperarRed(page, 'Comprobante de Crédito Fiscal')
    await page
      .waitForFunction(() => !document.body.innerText.includes('Generando la representación gráfica'), null, {
        timeout: 20000,
      })
      .catch(() => avisar('el PDF de la carga no terminó de generarse antes de la captura'))
    await page.waitForTimeout(500)
  })
  await capturar('leer-archivos')

  await page.getByRole('button', { name: 'DTE Registrados', exact: true }).click()
  await page.getByPlaceholder('Nombre o NIT').waitFor({ timeout: 20000 })
  await intentar('filtro por cliente de prueba', async () => {
    await page.getByPlaceholder('Nombre o NIT').fill(marca)
    await esperarRed(page, credito.numeroControl)
    await page.waitForTimeout(900)
  })
  await capturar('registrados-lista')

  // Foco de un FormDialog (diálogo de saldo): debe entrar en el diálogo y volver al disparador.
  await intentar('foco del diálogo de saldo', async () => {
    const botonSaldo = page.getByRole('button', { name: /^Ver saldo de / }).first()
    if (!(await botonSaldo.count())) return
    await botonSaldo.click()
    const dialogoSaldo = page.getByRole('dialog', { name: 'Resumen de la venta' })
    await dialogoSaldo.waitFor({ timeout: 20000 })
    const focoDialogo = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? null)
    await page.keyboard.press('Escape')
    await dialogoSaldo.waitFor({ state: 'hidden', timeout: 5000 })
    await page.waitForTimeout(300)
    const focoCierre = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? null)
    verificaciones.push({ viewport: viewportNombre, focoDialogo, focoCierre })
  })

  await intentar('apertura de la ficha', async () => {
    await page.getByRole('button').filter({ hasText: credito.numeroControl }).first().click()
    await esperarRed(page, 'Saldo pendiente')
    await page.waitForTimeout(900)
  })
  await capturar('registrados-ficha')

  await page.getByRole('tab', { name: 'Reportes', exact: true }).click()
  await page.getByRole('heading', { name: 'Reportes' }).waitFor({ timeout: 20000 })
  await capturar('reportes-hub')

  await intentar('resumen general', async () => {
    await page.getByRole('button', { name: /Resumen general de ventas/ }).click()
    const dialogo = page.getByRole('region', { name: 'Resumen general de ventas' })
    await dialogo.waitFor({ timeout: 20000 })
    await page.waitForTimeout(1200)
    await capturar('reporte-general')
    await dialogo.getByRole('button', { name: 'Volver a reportes', exact: true }).click()
    await dialogo.waitFor({ state: 'hidden' })
  })

  await intentar('reporte de cartera', async () => {
    await page.getByRole('button').filter({ hasText: 'Saldos, vencimientos, abonos y ajustes por documento.' }).first().click()
    const dialogo = page.getByRole('region', { name: 'Cuentas por cobrar' })
    await dialogo.waitFor({ timeout: 20000 })
    await page.waitForTimeout(1200)
    await capturar('reporte-cartera')
    await dialogo.getByRole('button', { name: 'Volver a reportes', exact: true }).click()
    await dialogo.waitFor({ state: 'hidden' })
  })

  await page.getByRole('navigation', { name: 'Ruta de navegación' }).getByRole('button', { name: 'Inicio', exact: true }).click()
  const configuracion = await page.context().browser().newPage({
    viewport: page.viewportSize(), timezoneId: 'America/El_Salvador',
    ...(viewportNombre === 'movil' ? { isMobile: true, hasTouch: true } : {}),
  })
  try {
    await configuracion.goto(new URL('/login', frontend).href)
    await configuracion.locator('#login-email').fill(semilla.configuracion.email)
    await configuracion.locator('#login-password').fill(semilla.configuracion.password)
    await configuracion.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
    await configuracion.getByRole('main').getByRole('button', { name: 'Abrir Configuraciones', exact: true }).click()
    await configuracion.getByRole('heading', { name: 'Configuraciones' }).waitFor()
    await capturar('configuraciones', configuracion)
    await intentar('formas de pago', async () => {
      await configuracion.getByRole('button', { name: 'Formas de pago', exact: true }).click()
      await esperarRed(configuracion, '01 · Billetes y monedas')
      await capturar('configuraciones-formas', configuracion)
    })
  } finally {
    await configuracion.close()
  }
  await page.getByRole('main').getByRole('button', { name: 'Abrir Clientes', exact: true }).click()
  await page.getByRole('heading', { name: 'Clientes' }).waitFor({ timeout: 20000 })
  await page.waitForTimeout(900)
  await capturar('clientes')

  await page.getByRole('navigation', { name: 'Ruta de navegación' }).getByRole('button', { name: 'Inicio', exact: true }).click()
  await intentar('mi perfil', async () => {
    await page.getByRole('button', { name: /^Mi cuenta:/ }).click()
    await page.getByRole('menuitem', { name: 'Mi perfil', exact: true }).click()
    const dialogo = page.getByRole('dialog', { name: 'Mi perfil' })
    await dialogo.waitFor({ timeout: 20000 })
    await page.waitForTimeout(900)
    const modalFoco = await page.evaluate(() => ({
      etiqueta: document.activeElement?.getAttribute('aria-label') ?? null,
      texto: document.activeElement?.textContent?.trim() ?? null,
    }))
    await capturar('perfil')
    await dialogo.getByRole('tab', { name: 'Contraseña', exact: true }).click()
    await page.waitForTimeout(500)
    await capturar('perfil-password')
    const pestanaSmtp = dialogo.getByRole('button', { name: 'SMTP', exact: true })
    if (await pestanaSmtp.count()) {
      await pestanaSmtp.click()
      await page.waitForTimeout(900)
      await capturar('perfil-smtp')
    }
    await page.keyboard.press('Escape')
    await dialogo.waitFor({ state: 'hidden', timeout: 5000 })
    await page.waitForTimeout(250)
    const modalCierre = await page.evaluate(() => ({
      etiqueta: document.activeElement?.getAttribute('aria-label') ?? null,
      expandido: document.activeElement?.getAttribute('aria-expanded') ?? null,
      texto: document.activeElement?.textContent?.trim() ?? null,
    }))
    verificaciones.push({ viewport: viewportNombre, modalFoco, modalCierre })
  })
}

async function main() {
  await mkdir(salida, { recursive: true })
  console.log(`Baseline de UI → ${salida}`)

  const semilla = await sembrar()
  console.log(
    `Semilla: ${semilla.creados.length} documentos (${semilla.eliminados} previos eliminados).`,
  )

  const { chromium } = await import('playwright-core')
  const navegador = await chromium.launch({
    executablePath: process.env.COBROS_TEST_CHROMIUM,
    headless: true,
  })

  try {
    for (const viewport of viewports) {
      console.log(`Viewport ${viewport.nombre} (${viewport.ancho}×${viewport.alto})`)
      const contexto = await navegador.newContext({
        timezoneId: 'America/El_Salvador',
        viewport: { width: viewport.ancho, height: viewport.alto },
        ...(viewport.nombre === 'movil' ? { isMobile: true, hasTouch: true } : {}),
      })
      const page = await contexto.newPage()
      page.setDefaultTimeout(15000)
      try {
        await recorrer(page, crearCapturador(page, viewport), semilla, viewport.nombre)
      } catch (error) {
        avisar(
          `recorrido ${viewport.nombre} interrumpido: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`,
        )
      } finally {
        await contexto.close()
      }
    }
  } finally {
    await navegador.close()
  }

  const resumen = {
    lote: 'L0',
    generadoEn: new Date().toISOString(),
    fecha: hoy,
    entorno: { frontend: frontend.href, api: api.href },
    semilla: {
      marca,
      documentos: semilla.creados.map(({ id, numeroControl, condicion, etiqueta }) => ({
        id,
        numeroControl,
        condicion,
        etiqueta,
      })),
    },
    totalCapturas: capturas.length,
    capturas,
    metricas,
    verificaciones,
    avisos,
  }

  await writeFile(join(salida, 'resumen.json'), JSON.stringify(resumen, null, 2), 'utf8')

  const escritorio = metricas.filter((m) => m.viewport === 'escritorio')
  if (escritorio.length) {
    const columnas = escritorio
      .map(
        (m) =>
          `${m.clave.padEnd(24)} enfocables ${String(m.enfocablesEnPantalla).padStart(3)}` +
          ` / ${String(m.enfocablesTotales).padStart(3)}  alto ${String(m.altoDocumento).padStart(5)}` +
          `  contraste ${String(m.fallosContraste).padStart(2)}`,
      )
      .join('\n')
    console.log(`\nResumen escritorio:\n${columnas}`)
  }

  console.log(
    `\nListo: ${capturas.length} capturas, ${metricas.length} mediciones, ${avisos.length} avisos.`,
  )
  console.log(`Resumen: ${join(salida, 'resumen.json')}`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
