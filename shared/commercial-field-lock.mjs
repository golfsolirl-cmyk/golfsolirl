/**
 * Staff commercial fields that a signed-in guest must not rewrite.
 * Package quotes live inside package_builds.config (client-updatable JSON).
 * Interest-ticket quotes are columns added after the read-timestamp guard.
 */

const REF_RE = /^GSI-[A-Z0-9-]+$/i

export const INTEREST_TICKET_FROZEN_KEYS = Object.freeze([
  'id',
  'owner_id',
  'category',
  'created_at',
  'admin_quote_eur',
  'client_quote_eur',
  'price_sent_at',
  'customer_accepted_at',
  'accepted_amount_eur',
  'payment_reminder_sent_at',
  'price_paid_at',
  'price_paid_by',
  'price_cancelled_at',
  'price_offer_status'
])

const sameValue = (a, b) => {
  if (a == null && b == null) return true
  if (typeof a === 'number' || typeof b === 'number') {
    const na = Number(a)
    const nb = Number(b)
    if (Number.isFinite(na) && Number.isFinite(nb)) return Math.abs(na - nb) < 0.000001
  }
  return a === b
}

/**
 * Owner update of portal_interest_tickets.
 * Read timestamps stay writable. Status may move to closed (remove request).
 * Quote and price-offer columns stay frozen.
 * @param {Record<string, unknown>} oldRow
 * @param {Record<string, unknown>} newRow
 */
export const interestTicketClientUpdateAllowed = (oldRow, newRow) => {
  for (const key of INTEREST_TICKET_FROZEN_KEYS) {
    if (!sameValue(oldRow?.[key], newRow?.[key])) return false
  }
  const prev = String(oldRow?.status ?? '')
  const next = String(newRow?.status ?? '')
  if (prev !== next && next !== 'closed') return false
  return true
}

/**
 * @param {unknown} expected
 * @param {number} actualGrossEur
 */
export const expectedGrossMatchesQuote = (expected, actualGrossEur) => {
  if (expected == null || expected === '') return true
  const n = typeof expected === 'number' ? expected : Number(String(expected).replace(/,/g, '').trim())
  if (!Number.isFinite(n)) return false
  if (!Number.isFinite(actualGrossEur)) return false
  return Math.abs(n - actualGrossEur) < 0.005
}

/**
 * True when this reference belongs to the signed-in profile (account ref or enquiry email).
 * @param {{ referenceId?: unknown, profileEmail?: unknown, accountReferenceId?: unknown, enquiryEmail?: unknown }} input
 */
export const profileOwnsEnquiryReference = ({
  referenceId,
  profileEmail,
  accountReferenceId,
  enquiryEmail
}) => {
  const ref = String(referenceId ?? '').trim()
  if (!ref || !REF_RE.test(ref) || /^GSI-PENDING$/i.test(ref)) return false
  const account = String(accountReferenceId ?? '').trim()
  if (account && account.toLowerCase() === ref.toLowerCase()) return true
  const pe = String(profileEmail ?? '').trim().toLowerCase()
  const ee = String(enquiryEmail ?? '').trim().toLowerCase()
  return Boolean(pe && ee && pe === ee)
}

/**
 * A package quote may update this transfer only when the booking is that package owner's.
 * A client_user_id on someone else is never a match, even if emails collide.
 * @param {Record<string, unknown> | null | undefined} transfer
 * @param {string} ownerId
 * @param {{ email?: unknown }} [profile]
 */
export const transferBelongsToPackageOwner = (transfer, ownerId, profile) => {
  if (!transfer) return false
  const owner = String(ownerId ?? '').trim()
  const clientId = transfer.client_user_id ? String(transfer.client_user_id).trim() : ''
  if (clientId) return Boolean(owner) && clientId === owner
  const email = String(profile?.email ?? '').trim().toLowerCase()
  const rowEmail = String(transfer.client_email ?? '').trim().toLowerCase()
  return Boolean(email && rowEmail && email === rowEmail)
}
