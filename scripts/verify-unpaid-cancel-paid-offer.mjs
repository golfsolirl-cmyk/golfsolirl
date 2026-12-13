/**
 * A transfer whose price offer is already paid must not be cancelled as unpaid.
 */
import assert from 'node:assert/strict'
import {
  isUnpaidCancelDue,
  priceOfferAlreadySettled,
  transferPaymentPatchForPaidOffer
} from '../shared/transfer-paid-offer-settlement.mjs'

const now = new Date('2026-12-13T11:00:00.000Z')
const old = '2026-12-01T11:00:00.000Z'

const unpaidPending = {
  payment_status: 'unpaid',
  status: 'pending',
  admin_price_eur: 420,
  created_at: old,
  unpaid_deadline_at: '2026-12-10T11:00:00.000Z'
}

assert.equal(isUnpaidCancelDue(unpaidPending, now), true)
assert.equal(priceOfferAlreadySettled(unpaidPending), false)

assert.equal(
  isUnpaidCancelDue({ ...unpaidPending, price_paid_at: '2026-12-12T09:00:00.000Z', price_offer_status: 'paid' }, now),
  false
)
assert.equal(isUnpaidCancelDue({ ...unpaidPending, price_offer_status: 'paid' }, now), false)
assert.equal(isUnpaidCancelDue({ ...unpaidPending, price_offer_status: 'refunded' }, now), false)
assert.equal(
  isUnpaidCancelDue({ ...unpaidPending, price_paid_at: '2026-12-12T09:00:00.000Z', price_offer_status: 'refunded' }, now),
  false
)

const full = transferPaymentPatchForPaidOffer(
  { payment_status: 'unpaid', admin_price_eur: 420 },
  { amount_eur: 420 }
)
assert.equal(full?.payment_status, 'paid')
assert.equal(full?.amount_received_eur, 420)
assert.equal(full?.payment_source, 'manual')

const deposit = transferPaymentPatchForPaidOffer(
  { payment_status: 'unpaid', admin_price_eur: 500 },
  { amount_eur: 100 }
)
assert.equal(deposit?.payment_status, 'deposit')
assert.equal(deposit?.amount_received_eur, 100)
assert.equal(deposit?.deposit_percent, 20)

assert.equal(
  transferPaymentPatchForPaidOffer({ payment_status: 'paid', admin_price_eur: 420 }, { amount_eur: 420 }),
  null
)
assert.equal(
  transferPaymentPatchForPaidOffer(
    { payment_status: 'deposit', admin_price_eur: 500, payment_source: 'stripe' },
    { amount_eur: 100 }
  ),
  null
)

const finishDeposit = transferPaymentPatchForPaidOffer(
  { payment_status: 'deposit', admin_price_eur: 500, payment_source: 'stripe' },
  { amount_eur: 500 }
)
assert.equal(finishDeposit?.payment_status, 'paid')
assert.equal(finishDeposit?.amount_received_eur, 500)
assert.equal(finishDeposit?.payment_source, undefined)

console.log('verify-unpaid-cancel-paid-offer: ok')
