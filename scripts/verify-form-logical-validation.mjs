/**
 * Smoke-check shared form logical validation helpers.
 * Run: node scripts/verify-form-logical-validation.mjs
 */
import assert from 'node:assert/strict'
import {
  INVALID_DATE_RANGE_CODE,
  PAST_TRAVEL_DATE_CODE,
  assertLogicalEnquiryFields,
  classifyTravelDatePair,
  reconcileTravelEndDate,
  validateGroupSizeValue,
  validatePersonNamePart
} from '../shared/form-logical-validation.mjs'

const fixedNow = new Date('2026-11-30T12:00:00+01:00')

const inverted = classifyTravelDatePair('2026-12-01', '2026-11-30', fixedNow)
assert.equal(inverted.ok, false)
assert.equal(inverted.code, INVALID_DATE_RANGE_CODE)

const pastPair = classifyTravelDatePair('2026-11-01', '2026-11-05', fixedNow)
assert.equal(pastPair.ok, false)
assert.equal(pastPair.code, PAST_TRAVEL_DATE_CODE)

const pastSingle = classifyTravelDatePair('2026-11-20', '', fixedNow)
assert.equal(pastSingle.ok, false)
assert.equal(pastSingle.code, PAST_TRAVEL_DATE_CODE)

const reconciled = reconcileTravelEndDate('2026-12-10', '2026-12-05', fixedNow)
assert.equal(reconciled.adjusted, true)
assert.equal(reconciled.end, '2026-12-10')

const digitsName = validatePersonNamePart('John2', 'First name')
assert.equal(digitsName.ok, false)

const zeroGroup = validateGroupSizeValue('0')
assert.equal(zeroGroup.ok, false)

const decimalGroup = validateGroupSizeValue('4.5')
assert.equal(decimalGroup.ok, false)

const roundsOverDays = assertLogicalEnquiryFields(
  {
    _travelDateFrom: '2026-12-01',
    _travelDateTo: '2026-12-02',
    Rounds: '5'
  },
  fixedNow
)
assert.equal(roundsOverDays.ok, false)
assert.match(String(roundsOverDays.message), /rounds/i)

const okPair = classifyTravelDatePair('2026-12-01', '2026-12-05', fixedNow)
assert.equal(okPair.ok, true)

console.log('verify-form-logical-validation: ok')
