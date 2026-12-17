import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

// La entrada real de Vite usa únicamente respuestas interceptadas en este navegador.
process.env.VITE_API_URL = ''
process.env.TRIBUTO_API_PROXY_TARGET = 'http://127.0.0.1:1'
const { build, preview } = await import('vite')
const output = resolve(process.env.LOGIN_TEST_OUTPUT_DIR ?? 'node_modules/.cache/innovasal-login-web')
await mkdir(output, { recursive: true })
const outDir = resolve(output, 'build')
await build({ logLevel: 'warn', build: { outDir } })
const server = await preview({
  logLevel: 'warn',
  build: { outDir },
  preview: { host: '127.0.0.1', port: 55987, strictPort: true, proxy: {} },
})
let browser
const origin = 'http://127.0.0.1:55987'
const captcha = 'data:image/svg+xml;base64,' + Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="64"><rect width="180" height="64" fill="#e2e8f0"/><text x="48" y="43" font-size="28" fill="#0b2241">AB12</text></svg>',
).toString('base64')

function luminance(rgb) {
  const channels = rgb.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => {
    const x = v / 255
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  })
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
}

function contrast(first, second) {
  const levels = [luminance(first), luminance(second)].sort((a, b) => b - a)
  return (levels[0] + 0.05) / (levels[1] + 0.05)
}

try {
  browser = await chromium.launch({
    executablePath: process.env.LOGIN_TEST_BROWSER_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
    args: ['--no-first-run'],
  })
  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
    const calls = []
    const unexpected = []
    const submissions = {}
    let acceptPassword = false
    let finishPasswordAttempt
    const passwordPending = new Promise(resolve => { finishPasswordAttempt = resolve })
    const expiresAt = new Date(Date.now() + 3600000).toISOString()
    const empresa = { id: 48, razonSocial: 'Distribuidora de Prueba, S.A. de C.V.', nit: '00000000000000' }
    await context.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.origin !== origin) {
        // El agente de seguridad de Windows puede inyectar este recurso.
        // Se bloquea igualmente y nunca se envía al exterior.
        if (url.hostname === 'me.kis.v2.scr.kaspersky-labs.com') return route.abort()
        unexpected.push(url.origin)
        return route.abort()
      }
      if (!url.pathname.startsWith('/api/')) return route.continue()
      calls.push(url.pathname)
      if (route.request().method() === 'POST') submissions[url.pathname] = route.request().postDataJSON()
      if (url.pathname === '/api/auth/login' && !acceptPassword) await passwordPending
      const responses = {
        '/api/auth/refresh': { status: 401, json: { detail: 'Sin sesión de prueba.' } },
        '/api/auth/captcha': { status: 200, json: { challengeId: 'captcha-prueba', image: captcha } },
        '/api/auth/login': acceptPassword
          ? { status: 200, json: { accessToken: 'sesion-sintetica', expiresAt } }
          : { status: 400, json: { detail: 'No se pudo iniciar sesión.' } },
        '/api/auth/login-otp': { status: 400, json: { detail: 'Código inválido o expirado.' } },
        '/api/auth/otp': { status: 200, json: { message: 'Si la cuenta está habilitada, recibirás un código.' } },
        '/api/auth/password/request-reset': { status: 200, json: { message: 'Si la cuenta está habilitada, recibirás un código.' } },
        '/api/auth/password/reset': { status: 204 },
        '/api/auth/logout': { status: 204 },
        '/api/users/me': { status: 200, json: { id: 'sintetico', email: 'operaciones@example.test', roles: [] } },
        '/api/users/me/acceso': { status: 200, json: { empresa, carteraEmpresa: true, presupuestos: true,
          administracionInnovasal: true, configuraciones: true, soloRevisionPresupuestos: false, legado: false } },
        '/api/auth/session': { status: 200, json: { accessTokenExpiresAt: expiresAt, accessTokenRemainingSeconds: 3600,
          serverTimeUtc: new Date().toISOString() } },
      }
      const response = responses[url.pathname]
      if (!response) {
        unexpected.push(url.pathname)
        return route.abort()
      }
      return route.fulfill(response)
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const shot = async state => {
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(250)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, 'Desbordamiento horizontal')
      await page.screenshot({ path: resolve(output, `login-${name}-${state}.png`) })
    }
    // La portada despliega el acceso en un panel, sin cambiar de ruta.
    await page.goto(origin)
    await page.getByRole('heading', { level: 1, name: /cuentas por cobrar/ }).waitFor()
    const abrir = page.getByRole('banner').getByRole('button', { name: 'Iniciar sesión' })
    await abrir.click()
    const panel = page.getByRole('dialog', { name: 'Iniciar sesión' })
    await panel.waitFor()
    assert.equal(new URL(page.url()).pathname, '/')
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'login-email', 'Foco inicial en el correo')
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]'))), true, 'Foco atrapado')
    }
    await page.waitForTimeout(350)
    await page.screenshot({ path: resolve(output, `portada-panel-${name}.png`) })
    await page.keyboard.press('Escape')
    await panel.waitFor({ state: 'detached' })
    assert.equal(await abrir.evaluate(el => el === document.activeElement), true, 'El foco vuelve al botón')
    await abrir.click()
    await panel.getByRole('button', { name: 'Código (OTP)' }).click()
    await panel.getByAltText('CAPTCHA').waitFor()
    await panel.getByRole('button', { name: 'Olvidé mi contraseña' }).click()
    await page.getByRole('dialog', { name: 'Recuperar contraseña' }).waitFor()
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
    acceptPassword = true
    await abrir.click()
    await page.locator('#login-email').fill('operaciones@example.test')
    await page.locator('#login-password').fill('ClaveDePrueba123')
    await panel.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
    await page.getByRole('heading', { name: 'Menú principal', exact: true }).waitFor()
    assert.equal(new URL(page.url()).pathname, '/')
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).pointerEvents), 'auto', 'El panel no deja la app bloqueada')
    await page.getByRole('button', { name: /^Mi cuenta/ }).click()
    await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click()
    await abrir.waitFor()
    assert.equal(new URL(page.url()).pathname, '/', 'Al cerrar sesión se vuelve a la portada')
    // La ruta directa conserva la pantalla completa y sus comprobaciones.
    acceptPassword = false
    calls.length = 0
    await page.goto(origin + '/login')
    await page.getByRole('heading', { name: 'Iniciar sesión' }).waitFor()
    await shot('password')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'login-email')
    assert.equal(await page.locator('#login-email').evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'), true)
    const colors = await page.getByRole('button', { name: 'Iniciar sesión' }).evaluate(el => {
      const style = getComputedStyle(el)
      return [style.color, style.backgroundColor]
    })
    assert.ok(contrast(...colors) >= 4.5, 'Contraste del botón principal')
    const fieldColors = await page.locator('#login-email').evaluate(el => {
      const style = getComputedStyle(el)
      return [style.borderColor, style.backgroundColor, style.outlineColor]
    })
    assert.ok(contrast(fieldColors[0], fieldColors[1]) >= 3, 'Contraste del borde del campo')
    assert.ok(contrast(fieldColors[2], fieldColors[1]) >= 3, 'Contraste del foco')
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    const email = page.locator('#login-email')
    assert.equal(await email.getAttribute('aria-invalid'), 'true')
    assert.equal(await email.evaluate(el => el === document.activeElement), true)
    await page.locator('#login-email-error').getByText('Ingresa tu correo electrónico.').waitFor()
    assert.ok(!calls.includes('/api/auth/login'))
    await email.fill('usuario')
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    await page.locator('#login-email-error').getByText('Ingresa un correo electrónico válido.').waitFor()
    await shot('validacion')
    await page.getByRole('button', { name: 'Código (OTP)' }).click()
    assert.equal(await page.locator('#otp-email').getAttribute('aria-invalid'), null)
    await page.getByRole('button', { name: 'Contraseña', exact: true }).click()
    assert.equal(await email.getAttribute('aria-invalid'), null)
    await page.locator('#login-email').fill('usuario@ejemplo.test')
    assert.equal(await email.getAttribute('aria-invalid'), null)
    const password = page.getByLabel('Contraseña', { exact: true })
    assert.equal(await password.getAttribute('type'), 'password')
    await password.pressSequentially('ClaveDePrueba123')
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    const pending = page.getByRole('button', { name: 'Procesando…' })
    await pending.waitFor()
    assert.equal(await pending.isDisabled(), true)
    finishPasswordAttempt()
    await page.getByRole('alert').filter({ hasText: 'No se pudo iniciar sesión.' }).waitFor()
    assert.deepEqual(submissions['/api/auth/login'], { email: 'usuario@ejemplo.test', password: 'ClaveDePrueba123' })
    await page.getByRole('button', { name: 'Código (OTP)' }).click()
    await page.getByAltText('CAPTCHA').waitFor()
    await page.locator('#otp-email').fill('')
    await shot('otp-solicitud')
    await page.locator('#otp-email').fill('usuario@ejemplo.test')
    await page.locator('#otp-captcha').fill('AB12')
    await page.getByRole('button', { name: 'Enviar código' }).click()
    const otp = page.getByLabel('Código de 8 dígitos', { exact: true })
    await otp.waitFor()
    await shot('otp-ingreso')
    assert.equal(await otp.getAttribute('autocomplete'), 'one-time-code')
    assert.equal(await otp.getAttribute('inputmode'), 'numeric')
    await otp.focus()
    assert.equal(await otp.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el.closest('[data-input-otp-container]')).outlineWidth === '3px'), true)
    await otp.pressSequentially('12')
    assert.equal(await otp.inputValue(), '12')
    await otp.press('Backspace')
    assert.equal(await otp.inputValue(), '1')
    await otp.press('Control+a')
    await otp.evaluate(el => {
      const clipboardData = new DataTransfer()
      clipboardData.setData('text/plain', '1234-5678')
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }))
    })
    assert.equal(await otp.inputValue(), '12345678')
    assert.equal(await page.locator('.login-otp-text').innerText(), '12345678')
    await otp.press('End')
    await otp.press('Backspace')
    assert.equal(await otp.inputValue(), '1234567')
    await otp.press('8')
    assert.equal(await otp.inputValue(), '12345678')
    await page.keyboard.press('Tab')
    assert.equal(await page.getByRole('button', { name: 'Iniciar sesión' }).evaluate(el => el === document.activeElement), true)
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    await page.getByRole('alert').filter({ hasText: 'Código inválido o expirado.' }).waitFor()
    assert.deepEqual(submissions['/api/auth/login-otp'], { email: 'usuario@ejemplo.test', otp: '12345678' })
    await page.getByRole('button', { name: 'Pedir otro código' }).click()
    await page.getByAltText('CAPTCHA').waitFor()
    await page.getByRole('button', { name: 'Olvidé mi contraseña' }).click()
    await page.getByAltText('CAPTCHA').waitFor()
    await shot('recuperacion')
    await page.locator('#recovery-email').fill('usuario@ejemplo.test')
    await page.locator('#recovery-captcha').fill('AB12')
    await page.getByRole('button', { name: 'Enviar código' }).click()
    await page.locator('#recovery-otp').waitFor()
    await shot('recuperacion-codigo')
    assert.equal(await page.locator('#recovery-otp').getAttribute('autocomplete'), 'one-time-code')
    await page.locator('#recovery-otp').fill('12345678')
    await page.locator('#recovery-password').fill('ClaveNueva123')
    await page.getByRole('button', { name: 'Restablecer contraseña' }).click()
    await page.getByRole('status').filter({ hasText: 'Contraseña actualizada.' }).waitFor()
    await page.getByRole('heading', { name: 'Iniciar sesión' }).waitFor()
    assert.equal(submissions['/api/auth/password/reset'].otp, '12345678')
    if (name === 'mobile') {
      await page.setViewportSize({ width: 320, height: 740 })
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, 'Desbordamiento a 320 px')
      await page.screenshot({ path: resolve(output, 'login-mobile-320.png') })
      await page.setViewportSize({ width, height })
    }
    acceptPassword = true
    await page.locator('#login-email').fill('operaciones@example.test')
    await page.locator('#login-password').fill('ClaveDePrueba123')
    await page.getByRole('button', { name: 'Iniciar sesión' }).click()
    await page.getByRole('heading', { name: 'Menú principal', exact: true }).waitFor()
    await page.getByRole('main').getByText(empresa.razonSocial, { exact: true }).waitFor()
    const menu = page.getByRole('navigation', { name: 'Módulos del menú principal' })
    // Los accesos rápidos no son tarjetas de módulo: cada tarjeta se llama «Abrir <módulo>».
    const tarjetas = menu.locator('[data-slot="card"] > button[data-slot="button"]')
    const modules = await tarjetas.evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')?.replace(/^Abrir /, '')))
    assert.deepEqual(modules, ['Ventas', 'Cuentas por cobrar', 'Compras', 'Bodega', 'Administración INNOVASAL', 'Configuraciones'])
    assert.equal(await menu.getByText('Entrar', { exact: true }).count(), 0, 'Las tarjetas ya no repiten «Entrar»')
    await menu.getByRole('button', { name: 'Abrir Ventas', exact: true }).waitFor()
    assert.equal(await menu.locator('[data-slot="card"] > button[data-slot="button"]').count(), 6)
    assert.equal(await page.locator('.login-screen').count(), 0)
    assert.equal(new URL(page.url()).pathname, '/', 'Con sesión, la aplicación vive en /')
    if (name === 'desktop') await page.setViewportSize({ width, height: 960 })
    await page.mouse.move(width - 1, 1)
    await page.screenshot({ path: resolve(output, `menu-${name}.png`), fullPage: true, animations: 'disabled' })
    await page.getByRole('button', { name: /^Mi cuenta/ }).click()
    await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click()
    await abrir.waitFor()
    assert.equal(new URL(page.url()).pathname, '/', 'Al cerrar sesión se vuelve a la portada')
    assert.deepEqual(unexpected, [], 'Solicitudes inesperadas')
    assert.deepEqual(errors, [], 'Errores de página')
    assert.ok(calls.includes('/api/auth/captcha') && calls.includes('/api/auth/otp') && calls.includes('/api/auth/password/request-reset'))
    console.log(`${name}: login, carga, errores, OTP, recuperación, foco, contraste y menú verificados`)
    await context.close()
  }
} finally {
  await browser?.close()
  await server.close()
}
