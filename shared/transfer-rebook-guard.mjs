/**
 * Reopen is only for a transfer the sweep cancelled because nobody paid.
 * A guest can set status / cancel_reason / payment_attempt on their own row.
 * Rebook must not treat that shape as unpaid when money is already recorded.
 */

/**
 * @param {Record<string, unknown> | null | undefined} row
 * @returns {string | null} Block message, or null when reopen may proceed.
 */
export const transferRebookSettlementBlock = (row) => {
  if (!row || typeof row !== 'object') {
    return 'This booking cannot be reopened.'
  }

  const pay = String(row.payment_status ?? 'unpaid').trim().toLowerCase()
  if (pay === 'paid' || pay === 'deposit') {
    return 'This booking already has a payment on file, so it cannot be reopened as unpaid.'
  }

  const received = Number(row.amount_received_eur)
  if (Number.isFinite(received) && received > 0) {
    return 'This booking already has a payment on file, so it cannot be reopened as unpaid.'
  }

  const stripeIntent = String(row.stripe_payment_intent_id ?? '').trim()
  const stripeSession = String(row.stripe_checkout_session_id ?? '').trim()
  if (stripeIntent || stripeSession) {
    return 'This booking already has a card payment on file, so it cannot be reopened as unpaid.'
  }

  const refund = String(row.transfer_refund_status ?? 'none').trim().toLowerCase()
  if (refund && refund !== 'none') {
    return 'This booking has a refund on file, so it cannot be reopened as unpaid.'
  }

  return null
}
