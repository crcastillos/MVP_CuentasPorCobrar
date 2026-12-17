import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { createServer } from 'node:net'
import { setTimeout as esperar } from 'node:timers/promises'
import { chromium } from 'playwright-core'

const socket = createServer()
await new Promise((ok, fallo) => socket.once('error', fallo).listen(0, '127.0.0.1', ok))
const { port } = socket.address()
await new Promise(ok => socket.close(ok))
const base = `http://127.0.0.1:${port}`
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  env: { ...process.env, VITE_API_URL: base, TRIBUTO_API_PROXY_TARGET: 'http://127.0.0.1:1' },
  stdio: 'ignore', windowsHide: true,
})

const directorio = 'node_modules/.empresas-combos'
const actividad = 'Evaluación técnica de instalaciones eléctricas y gestión de mantenimiento para establecimientos de producción'
const distritoLargo = 'Árbol'.repeat(24)
const catalogos = {
  tipos: [{ codigo: '1', nombre: 'Natural' }, { codigo: '2', nombre: 'Jurídica' }],
  actividades: [{ codigo: '00120', nombre: actividad }, { codigo: '00200', nombre: 'Otro rubro' }],
  departamentos: [{ codigo: '01', nombre: 'Departamento de prueba' }, { codigo: '02', nombre: 'Segundo departamento' }],
  municipios: [{ codigo: '03', nombre: 'Municipio principal', departamento: '01', distritos: ['04'] },
    { codigo: '05', nombre: 'Otro municipio', departamento: '01', distritos: ['06'] }],
  distritos: [{ codigo: '04', nombre: distritoLargo, departamento: '01' },
    { codigo: '06', nombre: 'Distrito vecino', departamento: '01' }],
}
const raiz = '/api/administracion-innovasal/empresas'
let browser

async function verificarGeometria(locator) {
  const geometria = await locator.evaluate(elemento => {
    const caja = elemento.getBoundingClientRect()
    const centro = document.elementFromPoint(caja.left + caja.width / 2, caja.top + caja.height / 2)
    const panel = elemento.closest('[role="dialog"]')
    const formulario = panel?.querySelector('form')
    return {
      visible: elemento.contains(centro),
      dentro: caja.left >= 0 && caja.right <= innerWidth + 1 && caja.top >= 0 && caja.bottom <= innerHeight + 1,
      sinScroll: document.documentElement.scrollWidth <= innerWidth &&
        formulario?.scrollWidth <= formulario?.clientWidth + 1,
    }
  })
  assert.deepEqual(geometria, { visible: true, dentro: true, sinScroll: true })
}

try {
  await mkdir(directorio, { recursive: true })
  for (let intento = 0; ; intento++) {
    const respuesta = await fetch(base, { signal: AbortSignal.timeout(1000) }).catch(() => null)
    if (respuesta?.ok) break
    assert.ok(intento < 40 && vite.exitCode === null, 'Vite local no inició.')
    await esperar(250)
  }
  browser = await chromium.launch({
    channel: 'msedge',
    args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  })
  for (const width of [360, 390, 1280]) {
    const tactil = width < 500
    const contexto = await browser.newContext({ viewport: { width, height: tactil ? 740 : 900 }, hasTouch: tactil })
    try {
      const page = await contexto.newPage()
      page.setDefaultTimeout(8000)
      const altas = []
      const consultas = []
      const expiresAt = new Date(Date.now() + 3_600_000).toISOString()
      await page.route('**/api/**', async route => {
        const request = route.request()
        const path = new URL(request.url()).pathname
        switch (path) {
          case '/api/auth/login': return route.fulfill({ json: { accessToken: 'sintetico', expiresAt } })
          case '/api/users/me/acceso': return route.fulfill({ json: { administracionInnovasal: true, legado: false, empresa: null } })
          case '/api/auth/session': return route.fulfill({ json: { accessTokenExpiresAt: expiresAt, accessTokenRemainingSeconds: 3600 } })
          case raiz + '/catalogos-fiscales': return route.fulfill({ json: catalogos })
          case raiz + '/previsualizar': {
            const { administradorEmail: email } = request.postDataJSON()
            consultas.push(email)
            if (email === 'empresa@example.test' || email === 'alternativa@example.test') {
              return route.fulfill({ json: { id: email === 'empresa@example.test' ? 'admin-prueba' : 'admin-alternativo',
                email, nombreCompleto: null } })
            }
            return route.fulfill({ status: 409, json: { codigo: 'EMPRESA_CUENTA_NO_ELEGIBLE' } })
          }
          case raiz:
            if (request.method() === 'POST') altas.push(request.postDataJSON())
            return route.fulfill({ json: request.method() === 'POST' ? { razonSocial: 'Empresa sintética' } : [] })
          default: return route.fulfill({ status: 401, json: {} })
        }
      })
      // El primer arranque de Vite compila bajo demanda y tarda más que una acción.
      await page.goto(base + '/login', { timeout: 60000 })
      await page.locator('#login-email').fill('interna@example.test')
      await page.locator('#login-password').fill('Credencial-sintetica')
      await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
      await page.getByRole('main').getByRole('button', { name: 'Abrir Administración INNOVASAL', exact: true }).click()
      await page.getByRole('button', { name: 'Registrar empresa' }).click()
      const dialogo = page.getByRole('dialog', { name: 'Nueva empresa' })
      const combo = name => dialogo.getByRole('combobox', { name, exact: true })
      const elegir = async (label, buscar, nombre, captura = false) => {
        const control = combo(label)
        if (tactil) await control.tap()
        else { await control.focus(); await page.keyboard.press('Enter') }
        const campo = dialogo.getByRole('combobox', { name: `Buscar ${label.toLowerCase()}` })
        if (tactil) await campo.fill(buscar)
        else await campo.pressSequentially(buscar)
        const desplegable = dialogo.locator('[data-slot="popover-content"]')
        const opcion = desplegable.getByRole('option', { name: nombre, exact: true })
        await opcion.waitFor()
        await desplegable.getByRole('option').nth(1).waitFor({ state: 'hidden' })
        await verificarGeometria(desplegable)
        await verificarGeometria(opcion)
        if (captura) await page.screenshot({ path: `${directorio}/abierto-${width}.png` })
        if (tactil) await opcion.tap()
        else {
          assert.equal(await desplegable.getByRole('option').count(), 1)
          await campo.press('Enter')
          assert.equal(await control.evaluate(el => el === document.activeElement), true)
        }
        assert.equal(await control.getAttribute('title'), nombre)
        await verificarGeometria(control)
      }
      await elegir('Tipo de persona', 'juridica', '(2) Jurídica')
      await elegir('Actividad económica', 'evaluacion tecnica', `(00120) ${actividad}`, true)
      await page.screenshot({ path: `${directorio}/seleccionado-${width}.png` })
      await elegir('Actividad económica', 'evaluación técnica', `(00120) ${actividad}`)
      await elegir('Actividad económica', '00120', `(00120) ${actividad}`)
      await elegir('Departamento', '02', '(02) Segundo departamento')
      assert.equal(await combo('Municipio').getAttribute('aria-disabled'), 'false')
      assert.equal(await combo('Distrito').getAttribute('aria-disabled'), 'true')
      await elegir('Departamento', '01', '(01) Departamento de prueba')
      await elegir('Municipio', '03', '(03) Municipio principal')
      await elegir('Distrito', 'arbol', `(04) ${distritoLargo}`)
      await elegir('Municipio', '05', '(05) Otro municipio')
      assert.match(await combo('Distrito').innerText(), /Selecciona una opción/)
      await elegir('Distrito', '06', '(06) Distrito vecino')
      await elegir('Departamento', '02', '(02) Segundo departamento')
      assert.match(await combo('Municipio').innerText(), /Selecciona una opción/)
      assert.match(await combo('Distrito').innerText(), /Selecciona una opción/)
      await elegir('Departamento', '01', '(01) Departamento de prueba')
      await elegir('Municipio', '03', '(03) Municipio principal')
      await elegir('Distrito', '04', `(04) ${distritoLargo}`)
      if (!tactil) {
        await combo('Distrito').press('Alt+ArrowDown')
        await dialogo.getByRole('combobox', { name: /^Buscar/ }).press('Escape')
        assert.equal(await dialogo.isVisible(), true)
        assert.equal(await combo('Distrito').getAttribute('aria-expanded'), 'false')
      }
      const domicilio = dialogo.getByLabel(/^Domicilio fiscal\s*\*?$/)
      const direccion = 'Colonia de prueba\nCalle principal, número 10'
      await domicilio.fill(direccion)
      assert.deepEqual(await domicilio.evaluate(el => ({
        etiqueta: el.tagName, anchoCompleto: Math.abs(el.clientWidth - el.closest('fieldset').clientWidth) <= 2,
        filas: el.rows, longitud: el.maxLength, requerido: el.required,
      })), { etiqueta: 'TEXTAREA', anchoCompleto: true, filas: 3, longitud: 500, requerido: true })
      for (const [label, valor] of [
        ['Razón social', 'Empresa sintética'], ['NIT', '000000123'], ['NRC', '00123'],
        ['Teléfono', '22220000'],
      ]) await dialogo.getByLabel(label, { exact: false }).fill(valor)
      await combo('Identificador fiscal registrado').click()
      await page.locator('[role="option"][data-valor="NIT"]').click()
      assert.equal(await dialogo.getByRole('button', { name: 'Buscar cuenta' }).count(), 0)
      const cuenta = dialogo.getByLabel(/^Correo del administrador\s*\*?$/)
      await cuenta.fill('empresa@example.test')
      const correo = dialogo.getByLabel(/^Correo fiscal\s*\*?$/)
      const registrar = dialogo.getByRole('button', { name: 'Registrar empresa' })
      for (const invalido of ['sin-arroba', 'nombre usuario@example.test',
        'uno@example.test,dos@example.test', 'Nombre <persona@example.test>']) {
        await correo.fill(invalido)
        await registrar.click()
        await dialogo.getByRole('alert').filter({ hasText: /una sola dirección de correo válida/ }).waitFor()
        assert.equal(await correo.getAttribute('aria-invalid'), 'true')
        assert.equal(altas.length, 0)
        assert.equal(consultas.length, 0)
      }
      await domicilio.scrollIntoViewIfNeeded()
      await page.screenshot({ path: `${directorio}/domicilio-correo-${width}.png` })
      await correo.fill('fiscal@example.test')
      for (const noElegible of ['ausente@example.test', 'sin-confirmar@example.test', 'asignada@example.test']) {
        await cuenta.fill(noElegible)
        await registrar.click()
        await dialogo.getByRole('alert').filter({ hasText: /cuenta confirmada, habilitada para empresas y sin empresa asignada/ }).waitFor()
        assert.equal(consultas.at(-1), noElegible)
        assert.equal(altas.length, 0)
        assert.equal(await domicilio.inputValue(), direccion)
        assert.equal(await correo.inputValue(), 'fiscal@example.test')
        assert.equal(await dialogo.getByLabel('Razón social').inputValue(), 'Empresa sintética')
      }
      await cuenta.fill('alternativa@example.test')
      assert.equal(consultas.length, 3)
      await registrar.click()
      await dialogo.getByRole('checkbox', { name: /alternativa@example.test/ }).waitFor()
      assert.equal(await registrar.isEnabled(), false)
      assert.equal(altas.length, 0)
      await cuenta.fill('empresa@example.test')
      assert.equal(await dialogo.getByRole('checkbox').count(), 0)
      assert.equal(consultas.length, 4)
      await registrar.click()
      const confirmar = dialogo.getByRole('checkbox', { name: /empresa@example.test/ })
      await confirmar.waitFor()
      await confirmar.check()
      assert.equal(altas.length, 0)
      await registrar.click()
      await page.getByText('Se registró Empresa sintética', { exact: false }).waitFor()
      assert.equal(altas.length, 1)
      const { tipoPersona, actividad: codigoActividad, departamento, municipio, distrito, identificadorFiscal } = altas[0]
      assert.deepEqual([tipoPersona, codigoActividad, departamento, municipio, distrito, identificadorFiscal],
        ['2', '00120', '01', '03', '04', 'NIT'])
      assert.equal(altas[0].complemento, direccion)
      assert.equal(altas[0].correoFiscal, 'fiscal@example.test')
      assert.equal(altas[0].administradorId, 'admin-prueba')
      console.log(`OK ${width}px: combos, domicilio, correo único y administrador confirmado sin botón Buscar cuenta.`)
    } finally {
      await contexto.close()
    }
  }
} finally {
  try { await browser?.close() } finally { vite.kill() }
}
