/**
 * Smoke checks for shared price-offer helpers (no DB).
 */
import assert from 'node:assert/strict'
import {
  PRICE_OFFER_ADMIN_FILTERS,
  PRICE_OFFER_CANCEL_HOURS,
  PRICE_OFFER_REMINDER_HOURS,
  amountsMatchEur,
  assertPriceOfferAcceptPayload,
  isPriceOfferCancelDue,
  isPriceOfferExcludedFromPayTimers,
  isPriceOfferReminderDue,
  priceOfferAdminStatusLabel,
  priceOfferStatusLabel
} from '../shared/price-offer.mjs'

assert.equal(PRICE_OFFER_REMINDER_HOURS, 48)
assert.equal(PRICE_OFFER_CANCEL_HOURS, 72)
assert.equal(priceOfferStatusLabel('cancelled_unpaid'), 'Cancelled')
assert.equal(priceOfferStatusLabel('refunded'), 'Refunded')
assert.equal(priceOfferAdminStatusLabel('cancelled_unpaid'), 'Cancelled')
assert.equal(priceOfferAdminStatusLabel('refunded'), 'Refunded')
assert.ok(PRICE_OFFER_ADMIN_FILTERS.some((f) => f.value === 'cancelled_unpaid' && f.label === 'Cancelled'))
assert.ok(PRICE_OFFER_ADMIN_FILTERS.some((f) => f.value === 'refunded' && f.label === 'Refunded'))

assert.equal(amountsMatchEur(12.5, '12.50'), true)
assert.equal(amountsMatchEur(12.5, 12.51), false)

const acceptOk = assertPriceOfferAcceptPayload(
  { offerId: '00000000-0000-4000-8000-000000000001', expectedAmountEur: 100 },
  { amountEur: 100 }
)
assert.equal(acceptOk.ok, true)

const acceptBad = assertPriceOfferAcceptPayload(
  { offerId: '00000000-0000-4000-8000-000000000001', expectedAmountEur: 99 },
  { amountEur: 100 }
)
assert.equal(acceptBad.ok, false)

const accepted49h = {
  status: 'accepted',
  customer_accepted_at: new Date(Date.now() - 49 * 3600 * 1000).toISOString(),
  payment_reminder_sent_at: null,
  paid_at: null
}
assert.equal(isPriceOfferReminderDue(accepted49h), true)
assert.equal(isPriceOfferCancelDue(accepted49h), false)

const accepted73h = {
  status: 'accepted',
  customer_accepted_at: new Date(Date.now() - 73 * 3600 * 1000).toISOString(),
  payment_reminder_sent_at: 'x',
  paid_at: null
}
assert.equal(isPriceOfferCancelDue(accepted73h), true)

assert.equal(isPriceOfferExcludedFromPayTimers({ status: 'refunded' }), true)
assert.equal(isPriceOfferReminderDue({ ...accepted49h, status: 'refunded' }), false)
assert.equal(isPriceOfferCancelDue({ ...accepted73h, status: 'refunded' }), false)
assert.equal(isPriceOfferReminderDue({ ...accepted49h, status: 'paid', paid_at: 'x' }), false)

console.log('verify-price-offer: ok')
