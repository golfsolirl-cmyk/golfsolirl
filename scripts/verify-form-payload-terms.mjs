/**
 * Reproduce the live terms bug: itinerary payloads exceeded MAX 40 keys and
 * dropped `_termsAccepted`. Assert sanitize keeps terms + raised limit.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const src = readFileSync(path.join(__dirname, '../server/enquiry-service.mjs'), 'utf8')

assert.match(src, /MAX_FORM_PAYLOAD_KEYS = 80/)
assert.match(src, /FORM_PAYLOAD_PRIORITY_KEYS/)
assert.match(src, /'_termsAccepted'/)
assert.match(src, /assertFormTravelMonthNotPast/)

// Simulate sanitize priority behaviour (mirrors enquiry-service logic).
const MAX = 80
const PRIORITY = ['_termsAccepted', '_termsAcceptedAt', 'When', '_whenMonth']
const fieldsRaw = {}
for (let i = 0; i < 55; i++) fieldsRaw[`Day field ${i}`] = `v${i}`
fieldsRaw._termsAccepted = 'yes'
fieldsRaw._termsAcceptedAt = '2026-11-29T12:00:00.000Z'
fieldsRaw.When = '2026-03'
fieldsRaw._whenMonth = '2026-03'

const fields = {}
let count = 0
const write = (k, v) => {
  if (fields[k] != null || count >= MAX) return
  fields[k] = v
  count += 1
}
for (const key of PRIORITY) {
  if (Object.prototype.hasOwnProperty.call(fieldsRaw, key)) write(key, fieldsRaw[key])
}
for (const [k, v] of Object.entries(fieldsRaw)) write(k, v)

assert.equal(fields._termsAccepted, 'yes')
assert.ok(count <= MAX)
assert.ok(Object.keys(fields).length > 40, 'itinerary-sized payloads must be allowed')

console.log('verify-form-payload-terms: ok', { keptKeys: Object.keys(fields).length })
