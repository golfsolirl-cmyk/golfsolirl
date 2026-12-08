/**
 * Full-upfront flag stays put once a transfer is quoted or part-paid.
 * Run: node scripts/verify-transfer-full-upfront-lock.mjs
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { clientUpdateMustKeepNextAvailableDriver } from '../shared/transfer-full-upfront-lock.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const sql = readFileSync(
  join(root, 'supabase/migrations/20261208120000_transfer_bookings_lock_full_upfront_flag.sql'),
  'utf8'
)

assert.equal(
  clientUpdateMustKeepNextAvailableDriver({ admin_price_eur: 1000, payment_status: 'unpaid' }),
  true,
  'a payable full quote cannot be switched to a deposit by the guest'
)
assert.equal(
  clientUpdateMustKeepNextAvailableDriver({ admin_price_eur: 0.5, payment_status: 'unpaid' }),
  true
)
assert.equal(
  clientUpdateMustKeepNextAvailableDriver({ admin_price_eur: 0.49, payment_status: 'unpaid' }),
  false,
  'below the payable minimum the planner may still set ASAP vs a timed pickup'
)
assert.equal(clientUpdateMustKeepNextAvailableDriver({ admin_price_eur: null, payment_status: 'unpaid' }), false)
assert.equal(clientUpdateMustKeepNextAvailableDriver({ payment_status: 'unpaid' }), false)
assert.equal(
  clientUpdateMustKeepNextAvailableDriver({ admin_price_eur: null, payment_status: 'deposit' }),
  true,
  'a recorded deposit cannot be rewritten into a different pay shape'
)
assert.equal(clientUpdateMustKeepNextAvailableDriver({ admin_price_eur: 0, payment_status: 'paid' }), true)
assert.equal(clientUpdateMustKeepNextAvailableDriver({ payment_status: ' PAID ' }), true)

assert.match(sql, /new\.next_available_driver := old\.next_available_driver/)
assert.match(sql, /coalesce\(old\.admin_price_eur, 0\) >= 0\.5/)
assert.match(sql, /coalesce\(old\.payment_status, 'unpaid'\) is distinct from 'unpaid'/)
assert.match(sql, /revoke all on function public\.transfer_bookings_payment_columns_privileged_only\(\)/)
assert.match(sql, /new\.amount_received_eur := old\.amount_received_eur/)
assert.match(sql, /new\.payment_status := old\.payment_status/)

console.log('verify-transfer-full-upfront-lock: ok')
