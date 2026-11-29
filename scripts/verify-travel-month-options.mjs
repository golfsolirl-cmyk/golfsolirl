/**
 * Smoke-check dynamic travel month options + past-month rejection.
 * Run: node scripts/verify-travel-month-options.mjs
 */
import assert from 'node:assert/strict'
import {
  assertFormTravelMonthNotPast,
  buildTravelMonthOptions,
  getCurrentYearMonth,
  pastTravelMonthErrorMessage
} from '../shared/travel-month-options.mjs'

const nov29_2026 = new Date('2026-11-29T12:00:00+01:00')
const opts = buildTravelMonthOptions(nov29_2026)
const values = opts.map((o) => o.value)

assert.equal(opts[0]?.value, 'flexible')
assert.ok(values.includes('2026-11'), 'current November 2026 must remain selectable')
assert.ok(!values.includes('2026-10'), 'past October 2026 must be excluded')
assert.ok(!values.includes('2026-03'), 'past March 2026 must be excluded')
assert.ok(values.includes('2027-03'), 'next season March 2027 must be included')
assert.ok(!values.includes('2026-12'), 'December out of season')
assert.ok(!values.includes('2027-01'), 'January out of season')

assert.equal(getCurrentYearMonth(nov29_2026), '2026-11')
assert.equal(pastTravelMonthErrorMessage('2026-03', nov29_2026)?.includes('past months'), true)
assert.equal(pastTravelMonthErrorMessage('2026-11', nov29_2026), null)
assert.equal(pastTravelMonthErrorMessage('flexible', nov29_2026), null)
assert.equal(pastTravelMonthErrorMessage('Flexible', nov29_2026), null)

assert.ok(
  assertFormTravelMonthNotPast({ When: '2026-04', _whenMonth: '2026-04' }, nov29_2026)
)
assert.equal(
  assertFormTravelMonthNotPast({ When: 'Flexible', _whenMonth: 'flexible' }, nov29_2026),
  null
)

console.log('verify-travel-month-options: ok')
console.log(
  'sample options @ 29 Nov 2026:',
  opts.map((o) => o.label).join(' | ')
)
