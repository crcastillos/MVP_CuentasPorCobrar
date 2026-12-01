import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomInt, randomUUID } from 'node:crypto'

assert(process.env.SESSION_API_BASE_URL, 'Configura SESSION_API_BASE_URL para una API local de prueba.')
const baseURL = new URL(process.env.SESSION_API_BASE_URL)
assert(['localhost', '127.0.0.1', '[::1]'].includes(baseURL.hostname), 'Usa una API y base de datos de prueba locales.')
const adminEmail = process.env.SESSION_TEST_EMAIL
const adminPassword = process.env.SESSION_TEST_PASSWORD
assert(adminEmail && adminPassword, 'Configura las credenciales de un administrador de prueba.')

function call(path, { method = 'GET', data, headers = {} } = {}) {
  return fetch(new URL(path, baseURL), {
    method,
    headers: data ? { ...headers, 'Content-Type': 'application/json' } : headers,
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(15000),
  })
}

async function login(email, password) {
  const response = await call('/api/auth/login', { method: 'POST', data: { email, password } })
  assert.equal(response.status, 200, 'Inicio de sesión de prueba')
  const cookie = response.headers.get('set-cookie')
  assert.match(cookie, /; path=\/api\/auth/i)
  assert.match(cookie, /; httponly/i)
  assert.match(cookie, /; samesite=strict/i)
  assert.equal(Number(cookie.match(/; max-age=(\d+)/i)?.[1]), 7 * 24 * 60 * 60)
  return { bearer: `Bearer ${(await response.json()).accessToken}`, cookie: cookie.split(';')[0] }
}

function refresh(cookie) {
  return call('/api/auth/refresh', { method: 'POST', headers: { Cookie: cookie } })
}

async function expectRevoked(...sessions) {
  const responses = await Promise.all(sessions.map((session) => refresh(session.cookie)))
  assert.deepEqual(responses.map((response) => response.status), sessions.map(() => 401))
}

function provisionTestOtp(userId, purpose, databaseURL, psql) {
  const otp = String(randomInt(100_000_000)).padStart(8, '0')
  const hash = createHash('sha256').update(otp).digest('hex').toUpperCase()
  execFileSync(psql, [
    '-X', '-q', '-d', databaseURL, '-v', 'ON_ERROR_STOP=1',
    '-v', `user_id=${userId}`, '-v', `code_hash=${hash}`, '-v', `purpose=${purpose}`,
  ], {
    input: "INSERT INTO one_time_codes (user_id, code_hash, purpose, created_at, expires_at, attempts)\n" +
      "VALUES (:'user_id', :'code_hash', :'purpose', now(), now() + interval '5 minutes', 0);\n",
  })
  return otp
}

const admin = await login(adminEmail, adminPassword)
const adminHeaders = { Authorization: admin.bearer }
const email = `session-check-${randomUUID()}@example.test`
const password = 'SessionFixture2026!'
const created = await call('/api/users', {
  method: 'POST',
  headers: adminHeaders,
  data: { email, password, nombreCompleto: 'Pruebas de sesión', role: 'Usuario' },
})
assert.equal(created.status, 201)
const { id: userId } = await created.json()
const first = await login(email, password)
const second = await login(email, password)

const session = await call('/api/auth/session', {
  headers: { Authorization: first.bearer, Cookie: first.cookie },
})
assert.equal(session.status, 200)
const info = await session.json()
assert(info.accessTokenRemainingSeconds >= 1750 && info.accessTokenRemainingSeconds <= 1800)
assert(info.refreshTokenRemainingSeconds >= 604750 && info.refreshTokenRemainingSeconds <= 604800)
assert(Date.parse(info.serverTimeUtc) < Date.parse(info.accessTokenExpiresAt))
assert(Date.parse(info.accessTokenExpiresAt) < Date.parse(info.refreshTokenExpiresAt))
console.log('✓ estado de sesión, vigencias y atributos de la cookie')

const concurrent = await Promise.all([refresh(first.cookie), refresh(first.cookie)])
assert.deepEqual(concurrent.map((response) => response.status).sort(), [200, 401])
const rotated = concurrent.find((response) => response.status === 200)
const successor = rotated.headers.get('set-cookie').split(';')[0]
assert.equal((await refresh(successor)).status, 401)
const independent = await refresh(second.cookie)
assert.equal(independent.status, 200)
console.log('✓ dos renovaciones del mismo token tienen un solo sucesor y la revocación se limita a su familia')

const current = await login(email, password)
const logout = await call('/api/auth/logout', { method: 'POST', headers: { Cookie: current.cookie } })
assert.equal(logout.status, 204)
assert.match(logout.headers.get('set-cookie'), /expires=Thu, 01 Jan 1970/i)
await expectRevoked(current)
const updatedAdmin = await refresh(admin.cookie)
assert.equal(updatedAdmin.status, 200)
const staleLogout = await call('/api/auth/logout', { method: 'POST', headers: { Cookie: admin.cookie } })
assert.equal(staleLogout.status, 204)
const adminSuccessor = updatedAdmin.headers.get('set-cookie').split(';')[0]
assert.equal((await refresh(adminSuccessor)).status, 401)
console.log('✓ la API revoca en logout y vence la cookie')

const beforeRole = await login(email, password)
const anotherBeforeRole = { cookie: independent.headers.get('set-cookie').split(';')[0] }
const roleChange = await call(`/api/users/${userId}/role`, {
  method: 'PATCH',
  headers: adminHeaders,
  data: { role: 'Admin' },
})
assert.equal(roleChange.status, 200)
await expectRevoked(beforeRole, anotherBeforeRole)
console.log('✓ el cambio de rol revoca sesiones activas')

const databaseURL = process.env.SESSION_DATABASE_URL
if (databaseURL) {
  const database = new URL(databaseURL)
  assert(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname), 'Usa PostgreSQL local de prueba.')
  const psql = process.env.SESSION_PSQL_PATH ?? 'psql'
  const beforeChange = await login(email, password)
  const changedPassword = 'SessionChanged2026!'
  const changed = await call('/api/users/me/change-password', {
    method: 'POST',
    headers: { Authorization: beforeChange.bearer },
    data: { otp: provisionTestOtp(userId, 'ChangePassword', databaseURL, psql), newPassword: changedPassword },
  })
  assert.equal(changed.status, 204)
  await expectRevoked(beforeChange)

  const beforeReset = await login(email, changedPassword)
  const resetPassword = 'SessionReset2026!'
  const reset = await call('/api/auth/password/reset', {
    method: 'POST',
    data: { email, otp: provisionTestOtp(userId, 'ResetPassword', databaseURL, psql), newPassword: resetPassword },
  })
  assert.equal(reset.status, 204)
  await expectRevoked(beforeReset)
  await login(email, resetPassword)
  console.log('✓ cambiar y restablecer contraseña revoca sesiones y actualiza las credenciales')

  const otpLogin = await call('/api/auth/login-otp', {
    method: 'POST',
    data: { email, otp: provisionTestOtp(userId, 'Login', databaseURL, psql) },
  })
  assert.equal(otpLogin.status, 200)
  assert.match(otpLogin.headers.get('set-cookie'), /; httponly/i)
  assert((await otpLogin.json()).accessToken)
  console.log('✓ el ingreso por OTP emite la sesión')
} else {
  console.log('Pruebas de contraseña omitidas. Configura SESSION_DATABASE_URL para usar códigos de prueba.')
}
