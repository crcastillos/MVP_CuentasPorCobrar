import assert from 'node:assert/strict'
import {
  addDays,
  calculateDaysFromDueDate,
  calculateDueDateFromDays,
  daysBetween,
  getSundayAlternatives,
  isSunday,
  normalizeIsoDate,
  validateCreditDays,
  validateDueDate,
} from '../src/domain/payments/paymentTerms'
import {
  formatIsoDateLong,
  formatIsoDateShort,
  paymentTermsSummary,
} from '../src/presentation/payments/paymentTermsDisplay'

let count = 0

function test(name: string, check: () => void) {
  check()
  count++
  console.log(`✓ ${name}`)
}

test('suma días desde la fecha de emisión', () => {
  assert.equal(calculateDueDateFromDays('2026-11-01', '30'), '2026-12-01')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
})

test('calcula días entre emisión y vencimiento', () => {
  assert.equal(daysBetween('2026-11-01', '2026-12-01'), 30)
  assert.equal(calculateDaysFromDueDate('2026-11-02', '2026-12-06'), 34)
  assert.equal(calculateDaysFromDueDate('2026-11-02', '2026-11-02'), null)
})

test('valida días de crédito como entero positivo', () => {
  assert.equal(validateCreditDays('30').dias, 30)
  assert.equal(validateCreditDays(' 30 ').dias, 30)
  for (const invalid of ['', '0', '-1', '1.5', 'abc', '36501']) {
    assert.equal(validateCreditDays(invalid).dias, null, invalid)
  }
})

test('rechaza fechas de vencimiento iguales o anteriores a la emisión', () => {
  assert.match(validateDueDate('2026-11-01', '2026-11-02') ?? '', /posterior/)
  assert.match(validateDueDate('2026-11-02', '2026-11-02') ?? '', /posterior/)
  assert.equal(validateDueDate('2026-11-03', '2026-11-02'), null)
})

test('valida el calendario y no usa la zona horaria local', () => {
  assert.equal(normalizeIsoDate('2026-02-30'), null)
  assert.equal(normalizeIsoDate('2028-02-29'), '2028-02-29')
  assert.equal(formatIsoDateShort('2026-12-06'), '06/12/2026')
  assert.match(formatIsoDateLong('2026-12-06'), /domingo/i)
})

test('detecta domingos y calcula alternativas dinámicas', () => {
  assert.equal(isSunday('2026-12-06'), true)
  assert.equal(isSunday('2026-12-07'), false)

  const alternatives = getSundayAlternatives('2026-12-06', '2026-11-02')
  assert.equal(alternatives.friday, '2026-12-04')
  assert.equal(alternatives.monday, '2026-12-07')
  assert.equal(alternatives.fridayValid, true)
  assert.equal(alternatives.mondayValid, true)
})

test('deshabilita el viernes anterior si no es posterior a la emisión', () => {
  const alternatives = getSundayAlternatives('2026-12-06', '2026-12-05')
  assert.equal(alternatives.friday, '2026-12-04')
  assert.equal(alternatives.fridayValid, false)
  assert.equal(alternatives.mondayValid, true)
})

test('mantiene los días efectivos al elegir una alternativa', () => {
  const fridayDays = daysBetween('2026-11-02', '2026-12-04')
  const mondayDays = daysBetween('2026-11-02', '2026-12-07')
  assert.equal(fridayDays, 32)
  assert.equal(mondayDays, 35)
  assert.equal(addDays('2026-11-02', fridayDays!), '2026-12-04')
  assert.equal(addDays('2026-11-02', mondayDays!), '2026-12-07')
})

test('resume la condición para las tarjetas de consulta', () => {
  assert.equal(
    paymentTermsSummary({ condicionPago: null, fechaVencimiento: null, diasCredito: null }),
    'Pendiente de asignación',
  )
  assert.equal(
    paymentTermsSummary({ condicionPago: 'CONTADO', fechaVencimiento: null, diasCredito: null }),
    'Contado',
  )
  assert.equal(
    paymentTermsSummary({ condicionPago: 'CREDITO', fechaVencimiento: '2026-12-06', diasCredito: 34 }),
    'Crédito · vence 06/12/2026 (34 días)',
  )
})

console.log(`\n${count} verificaciones de condiciones de pago completadas.`)
