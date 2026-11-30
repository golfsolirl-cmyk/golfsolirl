import { PortalClickableCard } from './portal-clickable-card'
import type { PortalPlannerTransferSlice } from '../lib/portal-planner-day-aggregate'

type PortalOverviewPaymentStatusProps = {
  readonly transfers: readonly PortalPlannerTransferSlice[]
  readonly onOpenPayments: () => void
}

/**
 * One quiet payment status line for Overview — no history tables.
 */
export function PortalOverviewPaymentStatus({ transfers, onOpenPayments }: PortalOverviewPaymentStatusProps) {
  const live = transfers.filter((t) => {
    const st = String(t.status ?? '').toLowerCase()
    return st !== 'cancelled' && st !== 'canceled'
  })

  if (live.length === 0) {
    return (
      <section className="rounded-2xl border border-forest-100 bg-white px-5 py-5 shadow-soft">
        <p className="font-ge text-xs font-extrabold uppercase tracking-[0.16em] text-brand-600">Payments</p>
        <p className="mt-2 font-ge text-base text-forest-700">No transfers to pay yet.</p>
      </section>
    )
  }

  const due = live.filter((t) => {
    const p = String(t.payment_status ?? 'unpaid').toLowerCase()
    return p === 'unpaid' || p === 'deposit'
  })
  const paid = live.filter((t) => String(t.payment_status ?? '').toLowerCase() === 'paid')

  let line: string
  if (due.length > 0) {
    const first = due[0]!
    const p = String(first.payment_status ?? 'unpaid').toLowerCase()
    line =
      p === 'deposit'
        ? `Balance due on ${first.pickup_label} → ${first.dropoff_label}.`
        : `Payment due on ${first.pickup_label} → ${first.dropoff_label}.`
  } else if (paid.length > 0) {
    line = `${paid.length} transfer${paid.length === 1 ? '' : 's'} paid in full.`
  } else {
    line = 'Transfer payments will show here when priced.'
  }

  return (
    <PortalClickableCard
      eyebrow="Payments"
      id="overview-payment-status"
      onActivate={onOpenPayments}
      viewLabel="Payments"
    >
      <p className="font-ge text-base text-forest-800">{line}</p>
      {due.length > 0 ? (
        <p className="mt-2 font-ge text-xs text-forest-600">
          {due.length} transfer{due.length === 1 ? '' : 's'} awaiting payment.
        </p>
      ) : null}
    </PortalClickableCard>
  )
}