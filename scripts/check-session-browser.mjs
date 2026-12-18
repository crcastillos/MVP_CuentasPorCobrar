import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const baseURL = process.env.SESSION_BASE_URL ?? 'http://localhost:5173'
const email = process.env.SESSION_TEST_EMAIL
const password = process.env.SESSION_TEST_PASSWORD
const idleMs = Number(process.env.SESSION_IDLE_MS ?? 30 * 60 * 1000)
const warningMs = Number(process.env.SESSION_WARNING_MS ?? 3 * 60 * 1000)
const wallClock = process.env.SESSION_WALL_CLOCK === '1'
const checkRenewal = process.env.SESSION_CHECK_RENEWAL === '1'

assert(email && password, 'Configura SESSION_TEST_EMAIL y SESSION_TEST_PASSWORD para un usuario de prueba.')
assert(idleMs > warningMs && warningMs > 1000, 'Configura los plazos usados por el servidor Vite.')
const browser = await chromium.launch({
  ...(process.env.SESSION_BROWSER_PATH
    ? { executablePath: process.env.SESSION_BROWSER_PATH }
    : { channel: 'msedge' }),
})

const warning = (page) => page.getByRole('alertdialog', { name: 'Tu sesión está por expirar' })
const notice = (page) => page.getByText('Sesión cerrada por inactividad', { exact: true })
const submit = (page) => page.getByRole('button', { name: 'Iniciar sesión', exact: true })
// Cerrar sesión por decisión propia lleva a la portada; el vencimiento, al login.
const portada = (page) => page.getByRole('heading', { level: 1, name: /cuentas por cobrar/ })
const app = (page) => page.getByRole('navigation', { name: 'Módulos' })
const pathname = (request) => new URL(request.url()).pathname

async function signIn(page) {
  await page.goto('/login')
  await page.locator('input[type=email]').fill(email)
  await page.locator('input[type=password]').fill(password)
  const login = page.waitForResponse((response) => pathname(response) === '/api/auth/login')
  await submit(page).click()
  assert.equal((await login).status(), 200)
  await app(page).waitFor()
}

async function expectWarning(page) {
  await warning(page).waitFor({ timeout: idleMs + 5000 })
  assert.match(await warning(page).locator('[data-session-countdown]').innerText(), /^\d{2}:\d{2}$/)
  assert(await warning(page).getByRole('button', { name: 'Continuar sesión' }).isVisible())
  assert(await warning(page).getByRole('button', { name: 'Cerrar sesión' }).isVisible())
}

async function scenario(name, test) {
  const context = await browser.newContext({ baseURL })
  try {
    await test(await context.newPage(), context)
    console.log(`✓ ${name}`)
  } finally {
    await context.close()
  }
}

try {
  if (checkRenewal) {
    await scenario('renovación silenciosa tres minutos antes del vencimiento del access token', async (page) => {
      await page.clock.install()
      await signIn(page)
      const { expiresAt, now } = await page.evaluate(async () => {
        const { getAccessTokenExpiresAt } = await import('/src/infrastructure/http/client.ts')
        return { expiresAt: getAccessTokenExpiresAt(), now: Date.now() }
      })
      await page.clock.fastForward(expiresAt - now - 3 * 60 * 1000 - 5000)
      assert.equal(await warning(page).isVisible(), false)
      await page.keyboard.press('Shift')
      const refresh = page.waitForResponse((response) => pathname(response) === '/api/auth/refresh')
      await page.clock.fastForward(6000)
      assert.equal((await refresh).status(), 200)
      assert(await app(page).isVisible())
      assert.equal(await warning(page).isVisible(), false)
    })
  } else {
    await checkIdle()
  }
  if (!wallClock && !checkRenewal) await checkInteraction()
} finally {
  await browser.close()
}

async function checkIdle() {
  await scenario('aviso y cierre por inactividad', async (page) => {
    await signIn(page)
    const startedAt = performance.now()
    assert.equal(await page.evaluate(() => document.visibilityState), 'visible')
    console.log('Sesión iniciada. Comenzó la espera sin interacción.')
    await expectWarning(page)
    const warnedAt = performance.now() - startedAt
    console.log(`Aviso a ${(warnedAt / 1000).toFixed(2)} s`)
    assert(Math.abs(warnedAt - (idleMs - warningMs)) < 2500, 'Aviso fuera del plazo esperado.')
    const initialCountdown = await warning(page).locator('[data-session-countdown]').innerText()
    await page.waitForFunction((initial) => {
      const countdown = document.querySelector('[data-session-countdown]')
      return countdown && countdown.textContent !== initial
    }, initialCountdown)
    const logout = page.waitForResponse((response) => pathname(response) === '/api/auth/logout', {
      timeout: warningMs + 5000,
    })
    await notice(page).waitFor({ timeout: warningMs + 5000 })
    const closedAt = performance.now() - startedAt
    console.log(`Cierre a ${(closedAt / 1000).toFixed(2)} s`)
    assert(Math.abs(closedAt - idleMs) < 2500, 'Cierre fuera del plazo esperado.')
    await submit(page).waitFor({ timeout: 2500 })
    console.log(`Formulario de ingreso a ${((performance.now() - startedAt) / 1000).toFixed(2)} s`)
    const expiry = await page.evaluate(async () => (await import('/src/infrastructure/http/client.ts')).getAccessTokenExpiresAt())
    assert.equal(expiry, null)
    assert.equal((await logout).status(), 204)
  })
}

async function checkInteraction() {
  await scenario('Continuar sesión renueva y reinicia el plazo', async (page) => {
    await signIn(page)
    await expectWarning(page)
    const refresh = page.waitForResponse((response) => pathname(response) === '/api/auth/refresh')
    await warning(page).getByRole('button', { name: 'Continuar sesión' }).click()
    assert.equal((await refresh).status(), 200)
    await warning(page).waitFor({ state: 'hidden' })
    assert(await app(page).isVisible())
    const restartedAt = performance.now()
    await expectWarning(page)
    assert(performance.now() - restartedAt >= idleMs - warningMs - 2000)
    const logout = page.waitForResponse((response) => pathname(response) === '/api/auth/logout')
    await warning(page).getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
    await portada(page).waitFor()
    assert.equal((await logout).status(), 204)
    assert.equal(await notice(page).isVisible(), false)
  })

  await scenario('actividad real reinicia el plazo y la interacción durante el aviso renueva', async (page) => {
    await signIn(page)
    await page.waitForTimeout(Math.floor((idleMs - warningMs) / 2))
    const activityAt = performance.now()
    await page.keyboard.press('Shift')
    await expectWarning(page)
    assert(performance.now() - activityAt >= idleMs - warningMs - 2000)
    const refresh = page.waitForResponse((response) => pathname(response) === '/api/auth/refresh')
    await page.keyboard.press('Shift')
    assert.equal((await refresh).status(), 200)
    await warning(page).waitFor({ state: 'hidden' })
    assert(await app(page).isVisible())
  })

  await scenario('restauración simultánea y cierre entre pestañas aunque logout falle por red', async (page, context) => {
    await signIn(page)
    const other = await context.newPage()
    let restorations = 0
    for (const tab of [page, other]) {
      tab.on('request', (request) => {
        if (pathname(request) === '/api/auth/refresh') restorations++
      })
    }
    await Promise.all([page.reload(), other.goto('/')])
    await Promise.all([app(page).waitFor(), app(other).waitFor()])
    assert.equal(restorations, 2)
    let release
    const delayed = new Promise((resolve) => { release = resolve })
    await context.route('**/api/auth/logout', async (route) => {
      await delayed
      await route.abort()
    })
    try {
      await expectWarning(page)
      await warning(page).getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
      await portada(page).waitFor()
      await portada(other).waitFor()
      for (const tab of [page, other]) {
        const expiry = await tab.evaluate(async () => (await import('/src/infrastructure/http/client.ts')).getAccessTokenExpiresAt())
        assert.equal(expiry, null)
      }
    } finally {
      release()
    }
  })

  await scenario('la primera interacción posterior al vencimiento no prolonga la sesión', async (page) => {
    await page.clock.install()
    await signIn(page)
    const now = await page.evaluate(() => Date.now())
    await page.clock.setSystemTime(now + idleMs + 1000)
    await page.keyboard.press('Shift')
    await notice(page).waitFor()
    assert(await submit(page).isVisible())
  })

  await scenario('dos respuestas 401 comparten un refresh, luego un fallo de red cierra sesión', async (page) => {
    await signIn(page)
    let protectedRequests = 0
    let refreshes = 0
    await page.route('**/api/users/me', (route) => {
      protectedRequests++
      return protectedRequests <= 2 ? route.fulfill({ status: 401 }) : route.continue()
    })
    page.on('request', (request) => {
      if (pathname(request) === '/api/auth/refresh') refreshes++
    })
    const users = await page.evaluate(async () => {
      const { getMe } = await import('/src/infrastructure/http/auth.ts')
      return Promise.all([getMe(), getMe()])
    })
    assert.deepEqual(users.map((user) => user.email), [email, email])
    assert.equal(protectedRequests, 4)
    assert.equal(refreshes, 1)
    await page.getByRole('button', { name: email }).click()
    await page.getByRole('menuitem', { name: 'Mi perfil', exact: true }).click()
    const renewal = page.getByText(/Próxima renovación del acceso en/)
    await renewal.waitFor()
    assert.match(await renewal.innerText(), /\d{2}:\d{2}/)

    await page.route('**/api/users/me', (route) => route.fulfill({ status: 401 }))
    await page.route('**/api/auth/refresh', (route) => route.abort())
    const expiry = await page.evaluate(async () => {
      const { getMe } = await import('/src/infrastructure/http/auth.ts')
      const { getAccessTokenExpiresAt } = await import('/src/infrastructure/http/client.ts')
      await getMe().catch(() => {})
      return getAccessTokenExpiresAt()
    })
    assert.equal(expiry, null)
    await submit(page).waitFor()
    assert.equal(refreshes, 2)
  })
}
