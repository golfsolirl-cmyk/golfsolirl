/**
 * Balance after a deposit must subtract euros already received.
 * A revised quote must not charge another full percent split of the new total.
 */
import assert from 'node:assert/strict'
import {
  balanceAmountEur,
  balanceDueAfterDepositEur,
  quoteFollowUpAmountDueEur
} from '../server/transfer-payment-amounts.mjs'

// Unchanged quote: recorded 20% matches the percent split.
assert.equal(balanceDueAfterDepositEur(1000, 20, 200), 800)
assert.equal(balanceDueAfterDepositEur(1000, 20, 200), balanceAmountEur(1000, 20))

// Price cut after a €200 deposit. Percent split would ask for €640.
assert.equal(balanceDueAfterDepositEur(800, 20, 200), 600)
assert.notEqual(balanceDueAfterDepositEur(800, 20, 200), balanceAmountEur(800, 20))

// Price rise after a €200 deposit. Percent split would ask for €1,200 and drop €200.
assert.equal(balanceDueAfterDepositEur(1500, 20, 200), 1300)
assert.notEqual(balanceDueAfterDepositEur(1500, 20, 200), balanceAmountEur(1500, 20))

// Nothing recorded yet: keep the percent remainder.
assert.equal(balanceDueAfterDepositEur(1000, 20, null), 800)
assert.equal(balanceDueAfterDepositEur(1000, 20, 0), 800)

// Deposit already covers the revised total.
assert.equal(balanceDueAfterDepositEur(180, 20, 200), 0)
assert.equal(balanceDueAfterDepositEur(200, 20, 200), 0)

// Quote email: first send still asks for the deposit.
assert.equal(
  quoteFollowUpAmountDueEur({ paymentStatus: 'unpaid', grossEur: 1000, depositEur: 200 }),
  200
)

// Quote email after a deposit: ask only for the remainder, not a new deposit.
assert.equal(
  quoteFollowUpAmountDueEur({
    paymentStatus: 'deposit',
    grossEur: 800,
    amountReceivedEur: 200,
    depositEur: 160
  }),
  600
)

// Quote email on a paid trip: do not ask for the deposit again.
assert.equal(
  quoteFollowUpAmountDueEur({
    paymentStatus: 'paid',
    grossEur: 1000,
    amountReceivedEur: 1000,
    depositEur: 200
  }),
  0
)

console.log('verify-balance-after-deposit: ok')
