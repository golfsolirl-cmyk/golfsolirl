/**
 * Itinerary Builder submissions must survive form-payload sanitizing.
 * The default plan sends 47 fields and appends `_termsAccepted` last.
 * A 40-key cap dropped that flag and the API rejected every /plan-your-trip send.
 *
 * Run: node scripts/verify-itinerary-enquiry-payload.mjs
 */
import assert from 'node:assert/strict'
import { register } from 'node:module'

register(new URL('./ts-ext-loader.mjs', import.meta.url), import.meta.url)

const { buildItineraryEnquiryBody } = await import('../src/lib/itinerary-builder/submit-payload.ts')
const { createEmptyItineraryPlan } = await import('../src/lib/itinerary-builder/types.ts')
const { MAX_FORM_PAYLOAD_KEYS, sanitizeFormPayload } = await import('../shared/enquiry-form-payload.mjs')

const build = (overrides) => {
  const plan = { ...createEmptyItineraryPlan(), ...overrides }
  return buildItineraryEnquiryBody({
    plan,
    fullName: 'Pat Murphy',
    email: 'pat@example.com',
    phoneWhatsApp: '+353871234567',
    bestTimeToCall: 'Any time',
    spamGuard: { honeypot: '', formOpenedAt: Date.now() - 10000 }
  })
}

const assertPayloadIntact = (label, body) => {
  const rawKeys = Object.keys(body.formPayload.fields)
  assert.ok(rawKeys.length > 40, `${label}: expected the builder to exceed the old 40-key cap`)
  assert.ok(rawKeys.length <= MAX_FORM_PAYLOAD_KEYS, `${label}: ${rawKeys.length} keys exceed cap ${MAX_FORM_PAYLOAD_KEYS}`)
  assert.equal(rawKeys.at(-5), '_termsAccepted', `${label}: terms flag must stay at the end of the client payload`)

  const sanitized = sanitizeFormPayload(body.formPayload)
  assert.ok(sanitized)
  assert.equal(sanitized.fields._termsAccepted, 'yes')
  assert.equal(sanitized.fields._itineraryBuilder, 'yes')
  assert.equal(Object.keys(sanitized.fields).length, rawKeys.length, `${label}: sanitizer dropped fields`)
  const dayKeys = Object.keys(sanitized.fields).filter((k) => /^Day \d+/.test(k))
  assert.equal(dayKeys.length, body.days.length, `${label}: day rows dropped`)
  console.log(`${label}: kept ${rawKeys.length} fields, ${body.days.length} days, terms=yes`)
}

const weekend = build({ groupKind: 'mates' })
assert.equal(weekend.days.length, 4)
assertPayloadIntact('default long weekend', weekend)

const longest = build({
  groupKind: 'society',
  duration: 'custom',
  customNights: 14,
  extraNights: 7,
  notes: 'Birthday dinner on the Friday',
  courseMode: 'pick',
  courses: ['Valderrama', 'Finca Cortesin']
})
assert.equal(longest.days.length, 17)
assertPayloadIntact('longest plan', longest)

const small = sanitizeFormPayload({
  form: 'quote',
  fields: {
    Page: ' /quote ',
    Golfers: 8,
    'Already booked': false,
    '  ': 'ignored',
    _termsAccepted: 'yes'
  }
})
assert.deepEqual(small, {
  form: 'quote',
  fields: {
    Page: '/quote',
    Golfers: '8',
    'Already booked': 'no',
    _termsAccepted: 'yes'
  }
})

const overflow = {}
for (let i = 0; i < 90; i += 1) overflow[`extra-${i}`] = 'x'
overflow._termsAccepted = 'yes'
overflow._termsAcceptedAt = '2026-11-29T11:00:00.000Z'
overflow._gdprNoticeAcknowledgedAt = '2026-11-29T11:00:00.000Z'
const capped = sanitizeFormPayload({ form: 'itinerary_builder', fields: overflow })
assert.ok(capped)
assert.equal(Object.keys(capped.fields).length, MAX_FORM_PAYLOAD_KEYS)
assert.equal(capped.fields._termsAccepted, 'yes')
assert.equal(capped.fields['extra-0'], 'x')
assert.equal(capped.fields['extra-76'], 'x')
assert.equal(capped.fields['extra-77'], undefined)
console.log(`overflow: pinned terms inside ${MAX_FORM_PAYLOAD_KEYS} keys`)

assert.equal(sanitizeFormPayload(null), null)
assert.equal(sanitizeFormPayload({ form: '', fields: { A: 'b' } }), null)

console.log('itinerary enquiry payload cap: ok')
