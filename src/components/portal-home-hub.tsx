import { Car, CreditCard, FileText, MapPin, MessageCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ClientEnquiryRowLite } from '../lib/client-data-card'
import { parseClientEnquiryFormPayload } from '../lib/client-data-card'
import { clientTripDatesLineFromEnquiries } from '../lib/client-trip-dates-line'
import type { PortalPlannerTransferSlice } from '../lib/portal-planner-day-aggregate'
import { isTransferPaidInFull } from '../lib/portal-transfer-driver-contact'
import { cx } from '../lib/utils'

export type PortalHomeHubTransfer = PortalPlannerTransferSlice & {
  readonly driver_contact?: { name: string | null; phone: string | null } | null
  readonly enquiry_reference_id?: string | null
  readonly inbound_flight_number?: string | null
}

type PortalHomeHubProps = {
  readonly enquiries: readonly ClientEnquiryRowLite[]
  readonly transfers: readonly PortalHomeHubTransfer[]
  readonly hasUnreadMessages: boolean
  readonly documentsAvailable: boolean
  readonly onOpenPlan: () => void
  readonly onOpenTransfers: () => void
  readonly onOpenPayments: () => void
  readonly onOpenMessages: () => void
  readonly onOpenDocuments: () => void
  /** Optional driver strip rendered under the summary cards. */
  readonly driverSlot?: ReactNode
}

function HubCard({
  eyebrow,
  title,
  detail,
  icon: Icon,
  onActivate,
  accent
}: {
  readonly eyebrow: string
  readonly title: string
  readonly detail: string
  readonly icon: typeof Car
  readonly onActivate: () => void
  readonly accent?: boolean
}) {
  return (
    <button
      className={cx(
        'flex min-h-[5.5rem] w-full items-start gap-3 rounded-2xl border bg-white px-4 py-4 text-left shadow-soft transition',
        'hover:border-fairway-700/35 hover:shadow-[0_12px_32px_rgba(6,59,42,0.08)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fairway-600/30',
        accent ? 'border-brand-300/80 bg-brand-50/40' : 'border-forest-100'
      )}
      onClick={onActivate}
      type="button"
    >
      <span
        className={cx(
          'mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
          accent ? 'bg-brand-700 text-white' : 'bg-forest-100 text-forest-800'
        )}
      >
        <Icon aria-hidden className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-ge text-[0.7rem] font-extrabold uppercase tracking-[0.14em] text-brand-700">
          {eyebrow}
        </span>
        <span className="mt-1 block truncate font-display text-lg font-semibold text-forest-950">{title}</span>
        <span className="mt-0.5 block text-sm leading-snug text-forest-700">{detail}</span>
      </span>
    </button>
  )
}

/**
 * Home hub — one focus: tappable summary cards into each primary tab.
 */
export function PortalHomeHub({
  enquiries,
  transfers,
  hasUnreadMessages,
  documentsAvailable,
  onOpenPlan,
  onOpenTransfers,
  onOpenPayments,
  onOpenMessages,
  onOpenDocuments,
  driverSlot
}: PortalHomeHubProps) {
  const dates = clientTripDatesLineFromEnquiries(enquiries)
  const latest = enquiries[0]
  let planDetail = 'Open your day-by-day plan'
  if (latest) {
    const { fields } = parseClientEnquiryFormPayload(latest.form_payload)
    const hotel =
      fields['Hotel preference']?.trim() || fields.Hotel?.trim() || fields.Accommodation?.trim() || ''
    if (dates && hotel) planDetail = `${dates} · ${hotel}`
    else if (dates) planDetail = dates
    else if (hotel) planDetail = hotel
  } else if (!dates) {
    planDetail = 'Trip details appear when your enquiry is on file'
  }

  const live = transfers.filter((t) => {
    const st = String(t.status ?? '').toLowerCase()
    return st !== 'cancelled' && st !== 'canceled'
  })
  const upcoming = [...live].sort((a, b) => {
    const ta = a.scheduled_at ? new Date(a.scheduled_at).getTime() : Number.POSITIVE_INFINITY
    const tb = b.scheduled_at ? new Date(b.scheduled_at).getTime() : Number.POSITIVE_INFINITY
    return ta - tb
  })[0]
  const transferTitle = upcoming
    ? `${upcoming.pickup_label} → ${upcoming.dropoff_label}`
    : 'No transfers yet'
  const transferDetail = upcoming?.scheduled_at
    ? new Date(upcoming.scheduled_at).toLocaleString('en-IE', {
        dateStyle: 'medium',
        timeStyle: 'short'
      })
    : 'Maps and pickup details live here'

  const due = live.filter((t) => {
    const p = String(t.payment_status ?? 'unpaid').toLowerCase()
    return p === 'unpaid' || p === 'deposit'
  })
  const paid = live.filter((t) => isTransferPaidInFull(t.payment_status))
  let payTitle = 'No payments due'
  let payDetail = 'Bank details and status when priced'
  if (due.length > 0) {
    payTitle = due.length === 1 ? 'Payment due' : `${due.length} payments due`
    payDetail = 'Pay by Monzo bank transfer'
  } else if (paid.length > 0) {
    payTitle = 'Paid up'
    payDetail = `${paid.length} transfer${paid.length === 1 ? '' : 's'} paid in full`
  }

  return (
    <div className="space-y-4">
      <HubCard
        detail={planDetail}
        eyebrow="Plan"
        icon={MapPin}
        onActivate={onOpenPlan}
        title={dates || 'Your trip'}
      />
      <HubCard
        detail={transferDetail}
        eyebrow="Transfers"
        icon={Car}
        onActivate={onOpenTransfers}
        title={transferTitle}
      />
      <HubCard
        accent={due.length > 0}
        detail={payDetail}
        eyebrow="Pay"
        icon={CreditCard}
        onActivate={onOpenPayments}
        title={payTitle}
      />
      <HubCard
        accent={hasUnreadMessages}
        detail={hasUnreadMessages ? 'We replied — tap to open' : 'Ask about transfers, golf, or hotels'}
        eyebrow="Inbox"
        icon={MessageCircle}
        onActivate={onOpenMessages}
        title={hasUnreadMessages ? 'New reply' : 'Messages'}
      />
      <HubCard
        detail={documentsAvailable ? 'Quotes and letters from Golf Sol' : 'Documents appear when we send them'}
        eyebrow="Docs"
        icon={FileText}
        onActivate={onOpenDocuments}
        title={documentsAvailable ? 'Your documents' : 'No documents yet'}
      />
      {driverSlot}
    </div>
  )
}
