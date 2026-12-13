/**
 * Price-offer "Mark as paid" must count as settlement for the transfer unpaid-cancel sweep.
 * The offer row can be paid while transfer_bookings.payment_status is still unpaid.
 */

const round2 = (n) => Math.round(n * 100) / 100

const offerStatus = (row) => String(row?.price_offer_status || '').toLowerCase()

/** Paid or refunded on the price-offer columns — do not cancel as unpaid. */
export const priceOfferAlreadySettled = (row) => {
  const st = offerStatus(row)
  if (st === 'paid' || st === 'refunded') return true
  return Boolean(row?.price_paid_at)
}

/** Money was recorded on the offer and has not been refunded. */
export const priceOfferRecordedPaid = (row) => {
  if (offerStatus(row) === 'refunded') return false
  if (offerStatus(row) === 'paid') return true
  return Boolean(row?.price_paid_at)
}

/**
 * Whether the unpaid-cancel sweep should close this booking.
 * @param {Record<string, unknown>} row
 * @param {Date} [now]
 * @param {number} [holdDays]
 */
export const isUnpaidCancelDue = (row, now = new Date(), holdDays = 3) => {
  if (priceOfferAlreadySettled(row)) return false
  if (String(row?.payment_status || '') !== 'unpaid') return false
  if (String(row?.status || '') !== 'pending') return false
  const price = Number(row?.admin_price_eur)
  if (!Number.isFinite(price) || price < 0.5) return false
  const nowIso = now.toISOString()
  const agedIso = new Date(now.getTime() - holdDays * 24 * 60 * 60 * 1000).toISOString()
  if (row.unpaid_deadline_at) return String(row.unpaid_deadline_at) <= nowIso
  return Boolean(row.created_at && String(row.created_at) <= agedIso)
}

/**
 * Ledger patch when staff mark a transfer price offer paid.
 * Returns null when the booking is already paid, or a deposit that this offer does not finish.
 * @param {Record<string, unknown> | null | undefined} booking
 * @param {{ amount_eur?: unknown }} offer
 * @returns {Record<string, unknown> | null}
 */
export const transferPaymentPatchForPaidOffer = (booking, offer) => {
  const pay = String(booking?.payment_status || 'unpaid').toLowerCase()
  if (pay === 'paid') return null
  const gross = Number(booking?.admin_price_eur)
  const received = Number(offer?.amount_eur)
  if (!Number.isFinite(received) || received <= 0) return null
  const coversFull = !Number.isFinite(gross) || gross <= 0 || received + 0.009 >= gross
  if (pay === 'deposit' && !coversFull) return null
  /** @type {Record<string, unknown>} */
  const patch = {
    payment_status: coversFull ? 'paid' : 'deposit',
    amount_received_eur:
      coversFull && Number.isFinite(gross) && gross > 0 ? round2(gross) : round2(received)
  }
  if (!booking?.payment_source) {
    patch.payment_source = 'manual'
  }
  if (!coversFull && Number.isFinite(gross) && gross > 0) {
    patch.deposit_percent = Math.min(99, Math.max(1, Math.round((received / gross) * 100)))
  }
  return patch
}
