/**
 * Shared price-offer lifecycle: admin sends → client accepts → pay timers → paid / cancel.
 * Used by server API and mirrored lightly on the client.
 */

export const PRICE_OFFER_KINDS = Object.freeze([
  'extra_transfer',
  'transfer_booking',
  'portal_invoice',
  'interest_ticket',
  'desk_quote',
  'package_build'
])

export const PRICE_OFFER_STATUSES = Object.freeze([
  'priced',
  'accepted',
  'paid',
  'refunded',
  'cancelled_unpaid',
  'declined'
])

/** Hours after accept before one payment reminder. */
export const PRICE_OFFER_REMINDER_HOURS = 48
/** Hours after accept before unpaid cancellation. */
export const PRICE_OFFER_CANCEL_HOURS = 72

export const PRICE_OFFER_KIND_LABELS = Object.freeze({
  extra_transfer: 'Extra transfer',
  transfer_booking: 'Transfer booking',
  portal_invoice: 'Trip invoice',
  interest_ticket: 'Trip add-on',
  desk_quote: 'Trip quote',
  package_build: 'Package quote'
})

export const isPriceOfferKind = (value) => PRICE_OFFER_KINDS.includes(String(value || ''))

export const isPriceOfferStatus = (value) => PRICE_OFFER_STATUSES.includes(String(value || ''))

export const roundEur2 = (n) => Math.round(Number(n) * 100) / 100

/**
 * Parse a EUR amount from client/admin input. Returns null if empty/invalid.
 * @param {unknown} raw
 * @returns {number | null}
 */
export const parseEurAmount = (raw) => {
  if (raw === null || raw === undefined || raw === '') return null
  const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, '').trim())
  if (!Number.isFinite(n)) return null
  return roundEur2(n)
}

/**
 * Amounts match within 1 cent (floating point safe).
 * @param {unknown} a
 * @param {unknown} b
 */
export const amountsMatchEur = (a, b) => {
  const left = parseEurAmount(a)
  const right = parseEurAmount(b)
  if (left === null || right === null) return false
  return Math.abs(left - right) < 0.005
}

/**
 * Validate accept payload: kind, id, expected amount must match sent amount.
 * @param {Record<string, unknown>} payload
 * @param {{ amountEur: number }} offer
 */
export const assertPriceOfferAcceptPayload = (payload, offer) => {
  const kind = typeof payload?.kind === 'string' ? payload.kind.trim() : ''
  const offerId =
    typeof payload?.offerId === 'string'
      ? payload.offerId.trim()
      : typeof payload?.id === 'string'
        ? payload.id.trim()
        : ''
  if (!isPriceOfferKind(kind) && !offerId) {
    return { ok: false, code: 'INVALID_FIELD', message: 'offerId or kind + sourceId is required.' }
  }
  const expected = parseEurAmount(payload?.expectedAmountEur ?? payload?.amountEur)
  if (expected === null || expected < 0.5) {
    return { ok: false, code: 'INVALID_FIELD', message: 'expectedAmountEur is required.' }
  }
  if (!amountsMatchEur(expected, offer.amountEur)) {
    return {
      ok: false,
      code: 'AMOUNT_MISMATCH',
      message: 'The amount no longer matches the price we sent. Refresh and try again.'
    }
  }
  return { ok: true, expectedAmountEur: expected }
}

/**
 * Validate a short question / decline message to admin.
 * @param {unknown} raw
 */
export const assertPriceOfferQuestionMessage = (raw) => {
  const message = String(raw ?? '').trim()
  if (!message) {
    return { ok: false, code: 'INVALID_FIELD', message: 'Please write a short message for the desk.' }
  }
  if (message.length > 2000) {
    return { ok: false, code: 'INVALID_FIELD', message: 'Please keep your message under 2,000 characters.' }
  }
  return { ok: true, message }
}

/**
 * @param {string | Date} acceptedAt
 * @param {Date} [now]
 */
export const priceOfferReminderDueAt = (acceptedAt, now = new Date()) => {
  const t = new Date(acceptedAt).getTime()
  if (!Number.isFinite(t)) return null
  return new Date(t + PRICE_OFFER_REMINDER_HOURS * 60 * 60 * 1000)
}

/**
 * @param {string | Date} acceptedAt
 * @param {Date} [now]
 */
export const priceOfferCancelDueAt = (acceptedAt, now = new Date()) => {
  const t = new Date(acceptedAt).getTime()
  if (!Number.isFinite(t)) return null
  return new Date(t + PRICE_OFFER_CANCEL_HOURS * 60 * 60 * 1000)
}

/**
 * Whether an accepted offer is due for the one-time reminder (server time).
 * @param {{ status?: string, customer_accepted_at?: string | null, payment_reminder_sent_at?: string | null, paid_at?: string | null }} row
 * @param {Date} [now]
 */
export const isPriceOfferReminderDue = (row, now = new Date()) => {
  if (isPriceOfferExcludedFromPayTimers(row)) return false
  if (String(row?.status || '') !== 'accepted') return false
  if (row?.payment_reminder_sent_at) return false
  const due = priceOfferReminderDueAt(row.customer_accepted_at)
  return Boolean(due && now.getTime() >= due.getTime())
}

/**
 * Whether an accepted offer should be cancelled unpaid (server time).
 * @param {{ status?: string, customer_accepted_at?: string | null, paid_at?: string | null, refunded_at?: string | null }} row
 * @param {Date} [now]
 */
export const isPriceOfferCancelDue = (row, now = new Date()) => {
  if (isPriceOfferExcludedFromPayTimers(row)) return false
  if (String(row?.status || '') !== 'accepted') return false
  const due = priceOfferCancelDueAt(row.customer_accepted_at)
  return Boolean(due && now.getTime() >= due.getTime())
}

export const isMissingPriceOffersError = (error) => {
  if (!error?.message) return false
  const m = String(error.message).toLowerCase()
  return (
    m.includes('portal_price_offers') &&
    (m.includes('does not exist') || m.includes('schema cache') || m.includes('could not find'))
  )
}

/** Client-facing status copy. Frozen unpaid items must show Cancelled clearly. */
export const priceOfferStatusLabel = (status) =>
  ({
    priced: 'Price ready',
    accepted: 'Accepted — awaiting payment',
    paid: 'Paid',
    refunded: 'Refunded',
    cancelled_unpaid: 'Cancelled',
    declined: 'Question sent'
  })[String(status || '')] || String(status || '')

/**
 * Short portal subtitle under a Cancelled badge (frozen card).
 * Keep the badge itself as "Cancelled"; this is supporting copy only.
 */
export const priceOfferCancelledDetail = 'Payment not received'

/** Admin badge / filter label. Filter value remains `cancelled_unpaid`. */
export const priceOfferAdminStatusLabel = (status) =>
  ({
    priced: 'Awaiting accept',
    accepted: 'Accepted',
    paid: 'Paid',
    refunded: 'Refunded',
    cancelled_unpaid: 'Cancelled',
    declined: 'Question / decline'
  })[String(status || '')] || String(status || '')

/** Admin secondary chip when status is cancelled_unpaid (Unpaid beside Cancelled). */
export const priceOfferAdminUnpaidLabel = 'Unpaid'

/** Admin filter options (value → visible label). */
export const PRICE_OFFER_ADMIN_FILTERS = Object.freeze([
  { value: 'all', label: 'All' },
  { value: 'priced', label: 'Awaiting accept' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'paid', label: 'Paid' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'cancelled_unpaid', label: 'Cancelled' },
  { value: 'declined', label: 'Question / decline' }
])

/** True when timers / accept / pay actions must be frozen. */
export const isPriceOfferFrozen = (status) => {
  const s = String(status || '')
  return s === 'cancelled_unpaid' || s === 'refunded'
}

/** Refunded items must never enter 48h/72h cron paths. */
export const isPriceOfferExcludedFromPayTimers = (row) => {
  const s = String(row?.status || '')
  if (s === 'refunded' || s === 'paid' || s === 'cancelled_unpaid' || s === 'declined' || s === 'priced') {
    return true
  }
  return Boolean(row?.paid_at || row?.refunded_at)
}

/** True when this offer already has a payment or refund that a re-send must not clear. */
export const priceOfferHasSettledPayment = (row) => {
  const s = String(row?.status || '')
  if (s === 'paid' || s === 'refunded') return true
  return Boolean(row?.paid_at || row?.refunded_at)
}

/**
 * Money already recorded on the originating row, even when portal_price_offers is still `accepted`.
 * `paid` — settled in full. `partial` — deposit or some cash in. `refunded` — refund on the source.
 * `open` — nothing recorded, so the 48h/72h timers may run.
 * @param {string} kind
 * @param {Record<string, unknown> | null | undefined} row
 * @returns {'paid' | 'partial' | 'refunded' | 'open'}
 */
export const sourceSettlementForPriceOffer = (kind, row) => {
  if (!row || typeof row !== 'object') return 'open'
  const k = String(kind || '')

  if (k === 'extra_transfer') {
    const st = String(row.status || '').toLowerCase()
    if (st === 'refunded' || row.refunded_at) return 'refunded'
    if (st === 'paid' || row.paid_at) return 'paid'
    return 'open'
  }

  if (k === 'transfer_booking') {
    const pay = String(row.payment_status || '').toLowerCase()
    if (pay === 'paid') return 'paid'
    const received = Number(row.amount_received_eur)
    if (pay === 'deposit' || (Number.isFinite(received) && received > 0)) return 'partial'
    return 'open'
  }

  if (k === 'portal_invoice') {
    const st = String(row.status || '').toLowerCase()
    if (st === 'paid' || row.paid_at) return 'paid'
    return 'open'
  }

  if (k === 'desk_quote') {
    const st = String(row.status || '').toLowerCase()
    if (st === 'paid' || row.paid_at) return 'paid'
    return 'open'
  }

  if (k === 'interest_ticket' || k === 'package_build') {
    if (row.price_paid_at) return 'paid'
    return 'open'
  }

  return 'open'
}

/**
 * What the pay timer may do. Source payment wins over the offer still saying `accepted`.
 * `reconcile_paid` stamps the offer paid and does not email. `hold` skips reminder and cancel.
 * `run` keeps the existing 48h reminder and 72h cancel.
 * @param {Record<string, unknown>} offer
 * @param {'paid' | 'partial' | 'refunded' | 'open' | 'unknown'} settlement
 * @returns {'skip' | 'reconcile_paid' | 'hold' | 'run'}
 */
export const priceOfferTimerGuard = (offer, settlement) => {
  if (String(offer?.status || '') !== 'accepted') return 'skip'
  if (priceOfferHasSettledPayment(offer)) return 'skip'
  if (settlement === 'paid') return 'reconcile_paid'
  if (settlement === 'partial' || settlement === 'refunded' || settlement === 'unknown') return 'hold'
  return 'run'
}
