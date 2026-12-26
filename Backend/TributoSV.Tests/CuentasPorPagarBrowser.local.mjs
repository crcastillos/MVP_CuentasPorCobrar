import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'

export async function conEdgeComprasLocal(base, token, recorrer, dist = 'dist') {
  assert.equal(base, 'http://127.0.0.1:55647')
  const expira = new Date(Date.now() + 900000).toISOString()
  const sesion = {
    '/api/auth/refresh': { accessToken: token, expiresAt: expira },
    '/api/auth/session': { serverTimeUtc: new Date().toISOString(), accessTokenExpiresAt: expira, accessTokenRemainingSeconds: 900 },
    '/api/users/me': { id: 'compras-a', email: 'compras-a@example.test', nombreCompleto: 'Operación sintética', roles: [] },
  }
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, base)
      if (url.pathname.startsWith('/api/')) {
        const partes = []
        for await (const parte of req) partes.push(parte)
        const respuesta = sesion[url.pathname] ? Response.json(sesion[url.pathname]) : await fetch(base + url.pathname + url.search, {
          method: req.method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': req.headers['content-type'] ?? 'application/json' },
          body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(partes),
        })
        return res.writeHead(respuesta.status, { 'Content-Type': respuesta.headers.get('Content-Type') }).end(Buffer.from(await respuesta.arrayBuffer()))
      }
      const ruta = url.pathname === '/' ? '/index.html' : url.pathname
      if (ruta !== '/index.html' && !/^\/assets\/[\w.-]+$/.test(ruta)) return res.writeHead(404).end()
      const tipo = /\.m?js$/.test(ruta) ? 'text/javascript' : ruta.endsWith('.css') ? 'text/css'
        : ruta.endsWith('.html') ? 'text/html' : 'application/octet-stream'
      res.writeHead(200, { 'Content-Type': tipo }).end(readFileSync(dist + ruta))
    } catch { res.writeHead(500).end() }
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const origen = 'http://127.0.0.1:' + server.address().port
  let browser
  try {
    browser = await chromium.launch({ channel: 'msedge' })
    await recorrer(browser, origen)
  } finally {
    await browser?.close()
    server.close()
  }
}

export async function probarCuentasPorPagarEnEdge(base, token, casos, cxp, verificarListado) {
  const carpeta = 'node_modules/.cache/evidencia-erp-05-02'
  mkdirSync(carpeta, { recursive: true })
  await conEdgeComprasLocal(base, token, async (browser, origen) => {
    for (const { ancho, numero, compraId } of casos) {
      const page = await browser.newPage({ viewport: { width: ancho, height: 900 }, serviceWorkers: 'block' })
      page.setDefaultTimeout(10000)
      await page.route('**/*', route => new URL(route.request().url()).origin === origen ? route.continue() : route.abort())
      await page.goto(origen)
      await page.getByRole('navigation', { name: 'Módulos del menú principal' })
        .getByRole('button', { name: /^(Abrir )?Compras$/ }).click()
      await page.getByRole('navigation', { name: 'Accesos de Compras' })
        .getByRole('button', { name: /^(Abrir )?Cuentas por pagar$/ }).click()
      const listado = page.getByRole(ancho >= 768 ? 'table' : 'list', { name: 'Cuentas por pagar' })
      if (verificarListado) await verificarListado(page, listado, carpeta, ancho)
      await page.getByRole('searchbox', { name: 'Buscar por proveedor o documento' }).fill(numero)
      const fila = listado.getByRole(ancho >= 768 ? 'row' : 'listitem').filter({ hasText: numero })
      await fila.getByText('Pago por comprobar', { exact: true }).waitFor()
      await fila.getByRole('button', { name: 'Proveedor sintético local' }).click()
      await page.getByRole('button', { name: 'Revisar situación' }).click()
      const dialogo = page.getByRole('dialog')
      await dialogo.getByRole('combobox', { name: 'Situación financiera' }).click()
      await dialogo.getByRole('option', { name: 'Pendiente confirmado' }).click()
      await dialogo.getByRole('button', { name: 'Revisar datos' }).click()
      await dialogo.getByText('Indica el respaldo del saldo pendiente.', { exact: true }).waitFor()
      await dialogo.getByLabel(/Respaldo o referencia/).fill('ESTADO-PROVEEDOR-0008')
      await dialogo.getByLabel(/Motivo de revisión/).fill('Saldo confirmado para prueba local.')
      await dialogo.getByRole('button', { name: 'Revisar datos' }).click()
      await dialogo.getByRole('heading', { name: 'Confirma la revisión' }).waitFor()
      await dialogo.getByRole('button', { name: 'Guardar revisión' }).click()
      await page.getByText('Situación financiera actualizada.', { exact: true }).waitFor()
      const historial = page.getByRole('list', { name: 'Historial de situación financiera' })
      await historial.getByText('Respaldo: ESTADO-PROVEEDOR-0008', { exact: true }).waitFor()
      const actual = await cxp(compraId)
      assert.equal(actual.estado, 'pendiente_confirmado')
      assert.equal(actual.saldoConfirmado, '25.00')
      assert.equal(actual.moneda, 'EUR')
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      await page.screenshot({ path: carpeta + '/cuenta-' + ancho + '.png' })
      await page.close()
      console.log('Edge ' + ancho + ' px: menú, consulta, respaldo obligatorio, saldo en EUR e historial persistido.')
    }
  })
}
