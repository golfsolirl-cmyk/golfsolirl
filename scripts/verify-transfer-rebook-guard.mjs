/**
 * Rebook must not clear a recorded payment.
 */
import assert from 'node:assert/strict'
import { transferRebookSettlementBlock } from '../shared/transfer-rebook-guard.mjs'

const unpaidCancel = {
  status: 'cancelled',
  cancel_reason: 'unpaid_timeout',
  payment_status: 'unpaid',
  payment_attempt: 1,
  amount_received_eur: null,
  stripe_payment_intent_id: null,
  stripe_checkout_session_id: null,
  transfer_refund_status: 'none'
}

assert.equal(transferRebookSettlementBlock(unpaidCancel), null)
assert.equal(transferRebookSettlementBlock({ ...unpaidCancel, amount_received_eur: 0 }), null)
assert.equal(transferRebookSettlementBlock({ ...unpaidCancel, transfer_refund_status: null }), null)

assert.match(
  transferRebookSettlementBlock({ ...unpaidCancel, payment_status: 'paid' }) ?? '',
  /payment on file/
)
assert.match(
  transferRebookSettlementBlock({ ...unpaidCancel, payment_status: 'deposit' }) ?? '',
  /payment on file/
)
assert.match(
  transferRebookSettlementBlock({ ...unpaidCancel, payment_status: 'unpaid', amount_received_eur: 180 }) ?? '',
  /payment on file/
)
assert.match(
  transferRebookSettlementBlock({
    ...unpaidCancel,
    payment_status: 'unpaid',
    stripe_payment_intent_id: 'pi_123'
  }) ?? '',
  /card payment/
)
assert.match(
  transferRebookSettlementBlock({
    ...unpaidCancel,
    stripe_checkout_session_id: 'cs_123'
  }) ?? '',
  /card payment/
)
assert.match(
  transferRebookSettlementBlock({ ...unpaidCancel, transfer_refund_status: 'partial' }) ?? '',
  /refund/
)

console.log('verify-transfer-rebook-guard: ok')
