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
  priceOfferHasSettledPayment,
  priceOfferStatusLabel,
  priceOfferTimerGuard,
  sourceSettlementForPriceOffer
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

assert.equal(priceOfferHasSettledPayment({ status: 'paid' }), true)
assert.equal(priceOfferHasSettledPayment({ status: 'accepted', paid_at: '2026-11-30T12:00:00.000Z' }), true)
assert.equal(priceOfferHasSettledPayment({ status: 'refunded' }), true)
assert.equal(priceOfferHasSettledPayment({ status: 'accepted' }), false)

assert.equal(sourceSettlementForPriceOffer('transfer_booking', { payment_status: 'paid' }), 'paid')
assert.equal(
  sourceSettlementForPriceOffer('transfer_booking', { payment_status: 'deposit', amount_received_eur: 40 }),
  'partial'
)
assert.equal(sourceSettlementForPriceOffer('transfer_booking', { payment_status: 'unpaid' }), 'open')
assert.equal(sourceSettlementForPriceOffer('extra_transfer', { status: 'paid' }), 'paid')
assert.equal(sourceSettlementForPriceOffer('extra_transfer', { status: 'refunded' }), 'refunded')
assert.equal(sourceSettlementForPriceOffer('extra_transfer', { status: 'confirmed' }), 'open')
assert.equal(sourceSettlementForPriceOffer('portal_invoice', { status: 'paid' }), 'paid')
assert.equal(sourceSettlementForPriceOffer('desk_quote', { status: 'accepted', paid_at: null }), 'open')
assert.equal(sourceSettlementForPriceOffer('desk_quote', { status: 'paid', paid_at: '2026-11-30' }), 'paid')

const acceptedOffer = { status: 'accepted', customer_accepted_at: accepted73h.customer_accepted_at }
assert.equal(priceOfferTimerGuard(acceptedOffer, 'paid'), 'reconcile_paid')
assert.equal(priceOfferTimerGuard(acceptedOffer, 'partial'), 'hold')
assert.equal(priceOfferTimerGuard(acceptedOffer, 'refunded'), 'hold')
assert.equal(priceOfferTimerGuard(acceptedOffer, 'unknown'), 'hold')
assert.equal(priceOfferTimerGuard(acceptedOffer, 'open'), 'run')
assert.equal(priceOfferTimerGuard({ status: 'paid', paid_at: 'x' }, 'open'), 'skip')
assert.equal(isPriceOfferCancelDue(accepted73h), true)

console.log('verify-price-offer: ok')
