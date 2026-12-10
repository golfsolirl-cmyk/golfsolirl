/**
 * Staff quote fields must survive a signed-in guest update.
 * Run: node scripts/verify-commercial-field-lock.mjs
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  INTEREST_TICKET_FROZEN_KEYS,
  expectedGrossMatchesQuote,
  interestTicketClientUpdateAllowed,
  profileOwnsEnquiryReference,
  transferBelongsToPackageOwner
} from '../shared/commercial-field-lock.mjs'

const quoted = {
  id: 't1',
  owner_id: 'guest',
  category: 'golf_courses',
  status: 'open',
  created_at: '2026-12-01T00:00:00.000Z',
  admin_quote_eur: 1800,
  client_quote_eur: 1800,
  price_offer_status: 'priced',
  price_sent_at: '2026-12-01T00:00:00.000Z',
  customer_accepted_at: null,
  accepted_amount_eur: null,
  payment_reminder_sent_at: null,
  price_paid_at: null,
  price_paid_by: null,
  price_cancelled_at: null
}

assert.equal(
  interestTicketClientUpdateAllowed(quoted, { ...quoted, client_last_read_at: '2026-12-10T00:00:00.000Z' }),
  true
)
assert.equal(interestTicketClientUpdateAllowed(quoted, { ...quoted, status: 'closed' }), true)
assert.equal(interestTicketClientUpdateAllowed(quoted, { ...quoted, admin_quote_eur: 1 }), false)
assert.equal(interestTicketClientUpdateAllowed(quoted, { ...quoted, admin_quote_eur: null }), false)
assert.equal(
  interestTicketClientUpdateAllowed(quoted, { ...quoted, price_offer_status: 'paid', price_paid_at: '2026-12-10' }),
  false
)
assert.equal(interestTicketClientUpdateAllowed(quoted, { ...quoted, status: 'answered' }), false)
assert.equal(interestTicketClientUpdateAllowed(quoted, { ...quoted, status: 'closed', admin_quote_eur: 1 }), false)

assert.equal(expectedGrossMatchesQuote(undefined, 4800), true)
assert.equal(expectedGrossMatchesQuote(4800, 4800), true)
assert.equal(expectedGrossMatchesQuote('4800.00', 4800), true)
assert.equal(expectedGrossMatchesQuote(1, 4800), false)
assert.equal(expectedGrossMatchesQuote('nope', 4800), false)

assert.equal(
  profileOwnsEnquiryReference({
    referenceId: 'GSI-MINE',
    profileEmail: 'a@golf.test',
    enquiryEmail: 'a@golf.test'
  }),
  true
)
assert.equal(
  profileOwnsEnquiryReference({
    referenceId: 'GSI-THEIRS',
    profileEmail: 'a@golf.test',
    accountReferenceId: 'GSI-MINE',
    enquiryEmail: 'victim@golf.test'
  }),
  false
)
assert.equal(
  profileOwnsEnquiryReference({
    referenceId: 'GSI-PENDING',
    profileEmail: 'a@golf.test',
    enquiryEmail: 'a@golf.test'
  }),
  false
)
assert.equal(
  profileOwnsEnquiryReference({
    referenceId: 'GSI-MINE',
    profileEmail: 'other@golf.test',
    accountReferenceId: 'GSI-MINE',
    enquiryEmail: 'victim@golf.test'
  }),
  true
)

const owner = '11111111-1111-4111-8111-111111111111'
const other = '22222222-2222-4222-8222-222222222222'
assert.equal(transferBelongsToPackageOwner({ client_user_id: owner }, owner, { email: 'a@golf.test' }), true)
assert.equal(transferBelongsToPackageOwner({ client_user_id: other }, owner, { email: 'a@golf.test' }), false)
assert.equal(
  transferBelongsToPackageOwner({ client_user_id: null, client_email: 'a@golf.test' }, owner, { email: 'A@golf.test' }),
  true
)
assert.equal(
  transferBelongsToPackageOwner({ client_user_id: null, client_email: 'victim@golf.test' }, owner, { email: 'a@golf.test' }),
  false
)

const migration = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../supabase/migrations/20261210120000_lock_client_commercial_fields.sql'),
  'utf8'
)
for (const key of INTEREST_TICKET_FROZEN_KEYS) {
  assert.match(migration, new RegExp(`new\\.${key} is distinct from old\\.${key}`))
}
assert.match(migration, /adminQuote/)
assert.match(migration, /enquiryReferenceId/)
assert.match(migration, /gsol\.interest_ticket_status_sync/)
assert.match(migration, /package_builds_client_commercial_lock/)

console.log('verify-commercial-field-lock: ok')
