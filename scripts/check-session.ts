import assert from 'node:assert/strict'
import {
  ACCESS_REFRESH_LEAD_MS,
  IDLE_TIMEOUT_MS,
  WARNING_BEFORE_MS,
  formatCountdown,
  hasExpired,
  nextAccessRefreshDelayMs,
  remainingMs,
  shouldShowWarning,
} from '../src/application/session/session'

let count = 0

function test(name: string, check: () => void) {
  check()
  count++
  console.log(`✓ ${name}`)
}

test('formatea la cuenta regresiva como mm:ss', () => {
  assert.equal(formatCountdown(0), '00:00')
  assert.equal(formatCountdown(59_999), '01:00')
  assert.equal(formatCountdown(90_000), '01:30')
  assert.equal(formatCountdown(3 * 60 * 1000), '03:00')
  assert.equal(formatCountdown(30 * 60 * 1000), '30:00')
})

test('valores por defecto: 30 min de inactividad y aviso a 3 min', () => {
  assert.equal(IDLE_TIMEOUT_MS, 30 * 60 * 1000)
  assert.equal(WARNING_BEFORE_MS, 3 * 60 * 1000)
  assert.equal(ACCESS_REFRESH_LEAD_MS, 3 * 60 * 1000)
})

test('calcula el tiempo restante sin negativos', () => {
  assert.equal(remainingMs(Date.now() - 1000), 0)
  const remaining = remainingMs(Date.now() + 5000)
  assert.ok(remaining > 4000 && remaining <= 5000, String(remaining))
})

test('detecta la ventana de aviso', () => {
  assert.equal(shouldShowWarning(Date.now() + WARNING_BEFORE_MS - 1000), true)
  assert.equal(shouldShowWarning(Date.now() + WARNING_BEFORE_MS + 1000), false)
})

test('detecta la expiración del plazo de inactividad', () => {
  assert.equal(hasExpired(Date.now() - 1000), true)
  assert.equal(hasExpired(Date.now() + 1000), false)
})

test('calcula el retardo de renovación proactiva del access token', () => {
  const target = Date.now() + ACCESS_REFRESH_LEAD_MS + 5000
  const delay = nextAccessRefreshDelayMs(target)
  assert.ok(Math.abs(delay - 5000) <= 50, String(delay))
  assert.equal(nextAccessRefreshDelayMs(Date.now() + 1000), 0)
})

console.log(`\n${count} verificaciones de sesión completadas.`)
