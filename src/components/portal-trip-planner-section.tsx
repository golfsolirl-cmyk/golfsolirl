import { useCallback, useMemo, useState } from 'react'
import { CalendarDays, Car, ChevronDown, Download, MapPin, Printer } from 'lucide-react'
import type { ClientEnquiryRowLite } from '../lib/client-data-card'
import { parseClientEnquiryFormPayload } from '../lib/client-data-card'
import { isItineraryBuilderPayload } from '../lib/itinerary-builder/extract-day-rows'
import { buildItineraryJourney } from '../lib/itinerary-builder/journey'
import { itineraryPlanFromEnquiryFields } from '../lib/itinerary-builder/plan-from-enquiry-fields'
import { ItineraryJourneyMapLazy } from './itinerary-builder/itinerary-journey-map-lazy'
import { ItineraryJourneySummary } from './itinerary-builder/itinerary-journey-summary'
import {
  aggregatePortalPlannerDays,
  formatPlannerDownloadText,
  PORTAL_PLANNER_STATUS_CLASS,
  PORTAL_PLANNER_STATUS_LABEL,
  resolveTransferDriveMinutes,
  type PortalPlannerDayItem,
  type PortalPlannerTransferSlice
} from '../lib/portal-planner-day-aggregate'
import { PortalTransferLegMapLazy } from './portal-transfer-leg-map-lazy'
import { cx } from '../lib/utils'

export type PlannerTransferLite = PortalPlannerTransferSlice

type PortalTripPlannerSectionProps = {
  readonly enquiries: readonly ClientEnquiryRowLite[]
  readonly transfers: readonly PlannerTransferLite[]
  readonly firstName?: string | null
  readonly tripReference?: string | null
}

const formatTransferWhen = (iso: string | null): string | null => {
  if (!iso?.trim()) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  }).format(d)
}

const activeTransfers = (rows: readonly PlannerTransferLite[]) =>
  rows.filter((r) => {
    const st = String(r.status ?? '').toLowerCase()
    return st !== 'cancelled' && st !== 'canceled'
  })

/**
 * Planner — day-by-day timeline, expandable transfers with lazy maps, print/download.
 */
export function PortalTripPlannerSection({
  enquiries,
  transfers,
  firstName = null,
  tripReference = null
}: PortalTripPlannerSectionProps) {
  const plan = useMemo(() => {
    for (const row of enquiries) {
      if (!isItineraryBuilderPayload(row.form_payload)) continue
      const { fields } = parseClientEnquiryFormPayload(row.form_payload)
      const rebuilt = itineraryPlanFromEnquiryFields(fields)
      if (rebuilt) return rebuilt
    }
    return null
  }, [enquiries])

  const travelStartIso = useMemo(() => {
    for (const row of enquiries) {
      const { fields } = parseClientEnquiryFormPayload(row.form_payload)
      const raw = fields['Travel start date']?.trim()
      if (raw) return raw.slice(0, 10)
    }
    return plan?.travelDateFrom?.trim().slice(0, 10) ?? null
  }, [enquiries, plan])

  const journeyDays = useMemo(() => (plan ? buildItineraryJourney(plan) : []), [plan])
  const liveTransfers = useMemo(() => activeTransfers(transfers), [transfers])

  const aggregatedDays = useMemo(
    () =>
      aggregatePortalPlannerDays({
        journeyDays,
        transfers: liveTransfers,
        enquiries,
        travelStartIso
      }),
    [enquiries, journeyDays, liveTransfers, travelStartIso]
  )

  const [openDayKeys, setOpenDayKeys] = useState<ReadonlySet<string>>(() => new Set())
  const [openTransferIds, setOpenTransferIds] = useState<ReadonlySet<string>>(() => new Set())

  const toggleDay = useCallback((key: string) => {
    setOpenDayKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const toggleTransfer = useCallback((id: string) => {
    setOpenTransferIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const hasPlan = Boolean(plan && journeyDays.length > 0)
  const hasTransfers = liveTransfers.length > 0
  const empty = aggregatedDays.length === 0

  const handlePrint = useCallback(() => {
    window.print()
  }, [])

  const handleDownload = useCallback(() => {
    const text = formatPlannerDownloadText(aggregatedDays, tripReference)
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const ref = tripReference?.trim() || 'itinerary'
    a.href = url
    a.download = `golfsol-${ref.replace(/[^a-zA-Z0-9_-]+/g, '-')}-itinerary.txt`
    a.click()
    URL.revokeObjectURL(url)
  }, [aggregatedDays, tripReference])

  if (empty) {
    return (
      <section
        aria-labelledby="client-trip-planner-heading"
        className="rounded-2xl border border-forest-100 bg-white px-5 py-8 text-center shadow-soft sm:px-8"
        id="client-trip-planner"
      >
        <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-forest-900 text-white">
          <CalendarDays aria-hidden className="h-5 w-5" />
        </span>
        <h2
          className="font-display mt-4 text-xl font-semibold text-forest-950"
          id="client-trip-planner-heading"
        >
          Planner
        </h2>
        <p className="mx-auto mt-2 max-w-md font-ge text-base leading-relaxed text-forest-700">
          Your plan will appear here once your trip is confirmed.
        </p>
      </section>
    )
  }

  return (
    <section aria-labelledby="client-trip-planner-heading" className="space-y-6" id="client-trip-planner">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div className="max-w-2xl">
          <h2
            className="font-display text-xl font-semibold tracking-tight text-forest-950 sm:text-2xl"
            id="client-trip-planner-heading"
          >
            {firstName?.trim() ? `${firstName.trim()}, your plan` : 'Your plan'}
          </h2>
          <p className="mt-1 font-ge text-sm leading-relaxed text-forest-600">
            Day by day from your enquiry and transfer bookings — tap a day or transfer for detail.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-forest-200 bg-white px-4 py-2 font-ge text-sm font-semibold text-forest-900 shadow-sm transition hover:border-fairway-700/40"
            onClick={handlePrint}
            type="button"
          >
            <Printer aria-hidden className="h-4 w-4" />
            Print
          </button>
          <button
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-forest-200 bg-white px-4 py-2 font-ge text-sm font-semibold text-forest-900 shadow-sm transition hover:border-fairway-700/40"
            onClick={handleDownload}
            type="button"
          >
            <Download aria-hidden className="h-4 w-4" />
            Download
          </button>
        </div>
      </div>

      <div className="hidden print:block" id="portal-planner-print-summary">
        <ItineraryJourneySummary compact days={journeyDays} firstName={firstName} />
      </div>

      <ol className="space-y-2 print:hidden">
        {aggregatedDays.map((day) => {
          const open = openDayKeys.has(day.key)
          return (
            <li
              className="overflow-hidden rounded-2xl border border-forest-100 bg-white shadow-soft transition hover:border-fairway-700/20"
              key={day.key}
            >
              <button
                aria-expanded={open}
                className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-offwhite/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fairway-600/30"
                onClick={() => toggleDay(day.key)}
                type="button"
              >
                <ChevronDown
                  aria-hidden
                  className={cx(
                    'mt-0.5 h-4 w-4 shrink-0 text-fairway-800 transition',
                    open ? 'rotate-0' : '-rotate-90'
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-ge text-xs font-extrabold uppercase tracking-[0.14em] text-brand-600">
                    {day.label}
                    {day.dateLabel ? ` · ${day.dateLabel}` : ''}
                  </p>
                  <p className="mt-0.5 font-ge text-base font-semibold text-forest-950">{day.headline}</p>
                  <p className="mt-1 font-ge text-xs text-forest-600">
                    {day.items.length} item{day.items.length === 1 ? '' : 's'}
                  </p>
                </div>
              </button>
              {open ? (
                <ul className="space-y-2 border-t border-forest-100 bg-offwhite/50 px-4 py-3">
                  {day.items.map((item) => (
                    <PlannerItemRow
                      expanded={item.kind === 'transfer' && openTransferIds.has(item.id)}
                      item={item}
                      key={`${item.kind}-${item.id}`}
                      onToggleTransfer={() => toggleTransfer(item.id)}
                    />
                  ))}
                </ul>
              ) : null}
            </li>
          )
        })}
      </ol>

      {hasPlan ? (
        <div className="overflow-hidden rounded-2xl border border-forest-100 bg-white shadow-soft print:hidden">
          <div className="flex items-center gap-2 border-b border-forest-100 px-4 py-3">
            <MapPin aria-hidden className="h-4 w-4 text-fairway-700" />
            <p className="font-ge text-sm font-semibold text-forest-900">Whole-trip map</p>
          </div>
          <div className="ib-journey-map min-h-[16rem] w-full" data-planner-map>
            <ItineraryJourneyMapLazy firstName={firstName} plan={plan!} />
          </div>
        </div>
      ) : null}

      {hasTransfers && !hasPlan ? (
        <TransferListFallback transfers={liveTransfers} />
      ) : null}
    </section>
  )
}

function StatusTag({ status }: { readonly status: PortalPlannerDayItem['status'] }) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 rounded-full px-2 py-0.5 font-ge text-[0.65rem] font-bold uppercase tracking-wide',
        PORTAL_PLANNER_STATUS_CLASS[status]
      )}
    >
      {PORTAL_PLANNER_STATUS_LABEL[status]}
    </span>
  )
}

function PlannerItemRow({
  item,
  expanded,
  onToggleTransfer
}: {
  readonly item: PortalPlannerDayItem
  readonly expanded: boolean
  readonly onToggleTransfer: () => void
}) {
  if (item.kind === 'journey_leg') {
    const leg = item.leg
    return (
      <li className="rounded-xl border border-forest-100 bg-white px-3.5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusTag status={item.status} />
          <p className="font-ge text-sm font-medium text-forest-950">
            {leg.from.shortLabel} → {leg.to.shortLabel}
          </p>
        </div>
        <p className="mt-1 font-ge text-xs text-forest-600">{leg.plainLabel}</p>
        {leg.teeHint && leg.to.kind === 'course' ? (
          <p className="mt-0.5 font-ge text-xs text-forest-500">{leg.teeHint}</p>
        ) : null}
      </li>
    )
  }

  const t = item.transfer
  const when = formatTransferWhen(t.scheduled_at)
  const driveMins = resolveTransferDriveMinutes(t)
  const canMap =
    t.pickup_lat != null &&
    t.pickup_lng != null &&
    t.dropoff_lat != null &&
    t.dropoff_lng != null &&
    Number.isFinite(t.pickup_lat) &&
    Number.isFinite(t.pickup_lng) &&
    Number.isFinite(t.dropoff_lat) &&
    Number.isFinite(t.dropoff_lng)

  return (
    <li className="overflow-hidden rounded-xl border border-forest-100 bg-white">
      <button
        aria-expanded={expanded}
        className="flex w-full items-start gap-2 px-3.5 py-3 text-left transition hover:bg-offwhite/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-fairway-600/25"
        onClick={onToggleTransfer}
        type="button"
      >
        <Car aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-fairway-800" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusTag status={item.status} />
            <p className="font-ge text-sm font-semibold text-forest-950">
              {t.pickup_label} → {t.dropoff_label}
            </p>
          </div>
          <p className="mt-1 font-ge text-xs text-forest-600">
            {[when, driveMins != null ? `about ${driveMins} min drive` : null]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <ChevronDown
          aria-hidden
          className={cx('h-4 w-4 shrink-0 text-forest-500 transition', expanded ? 'rotate-180' : '')}
        />
      </button>
      {expanded ? (
        <div className="space-y-3 border-t border-forest-100 bg-offwhite/60 px-3.5 py-3">
          <dl className="grid gap-2 font-ge text-sm text-forest-800 sm:grid-cols-2">
            <DetailRow label="Date / time" value={when ?? 'To be confirmed'} />
            <DetailRow label="From" value={t.pickup_label} />
            <DetailRow label="To" value={t.dropoff_label} />
            <DetailRow
              label="Passengers"
              value={t.passengers != null ? String(t.passengers) : 'As per your enquiry'}
            />
            <DetailRow label="Vehicle" value={t.vehicle_label?.trim() || 'Private transfer'} />
            <DetailRow
              label="Drive time"
              value={driveMins != null ? `About ${driveMins} min (estimate)` : 'Map pending'}
            />
          </dl>
          {canMap ? (
            <PortalTransferLegMapLazy
              dropoffLabel={t.dropoff_label}
              dropoffLat={t.dropoff_lat!}
              dropoffLng={t.dropoff_lng!}
              pickupLabel={t.pickup_label}
              pickupLat={t.pickup_lat!}
              pickupLng={t.pickup_lng!}
            />
          ) : (
            <p className="font-ge text-xs text-forest-500">Route map will appear when pickup pins are on file.</p>
          )}
        </div>
      ) : null}
    </li>
  )
}

function DetailRow({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div>
      <dt className="text-[0.65rem] font-bold uppercase tracking-wide text-forest-500">{label}</dt>
      <dd className="mt-0.5 text-forest-900">{value}</dd>
    </div>
  )
}

function TransferListFallback({ transfers }: { readonly transfers: readonly PlannerTransferLite[] }) {
  return (
    <div className="rounded-2xl border border-forest-100 bg-white px-4 py-4 shadow-soft sm:px-5 print:hidden">
      <TransferList transfers={transfers} />
    </div>
  )
}

function TransferList({ transfers }: { readonly transfers: readonly PlannerTransferLite[] }) {
  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <Car aria-hidden className="h-4 w-4 text-fairway-700" />
        <p className="font-ge text-sm font-semibold text-forest-900">Booked transfers</p>
      </div>
      <ul className="space-y-2">
        {transfers.map((t) => {
          const when = formatTransferWhen(t.scheduled_at)
          const pay = String(t.payment_status ?? 'unpaid').toLowerCase()
          return (
            <li className="rounded-xl border border-forest-100 bg-offwhite/80 px-3.5 py-3" key={t.id}>
              <p className="font-ge text-sm font-semibold text-forest-950">
                {t.pickup_label} → {t.dropoff_label}
              </p>
              <p className="mt-1 font-ge text-xs text-forest-600">
                {[when, pay === 'paid' ? 'Paid' : pay === 'deposit' ? 'Deposit paid' : 'Payment due']
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </li>
          )
        })}
      </ul>
    </>
  )
}