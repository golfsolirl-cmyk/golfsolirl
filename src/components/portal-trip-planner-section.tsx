import { useMemo } from 'react'
import { CalendarDays, Car, MapPin } from 'lucide-react'
import type { ClientEnquiryRowLite } from '../lib/client-data-card'
import { parseClientEnquiryFormPayload } from '../lib/client-data-card'
import { isItineraryBuilderPayload } from '../lib/itinerary-builder/extract-day-rows'
import { buildItineraryJourney, type JourneyDayView } from '../lib/itinerary-builder/journey'
import { itineraryPlanFromEnquiryFields } from '../lib/itinerary-builder/plan-from-enquiry-fields'
import { ItineraryJourneyMapLazy } from './itinerary-builder/itinerary-journey-map-lazy'
import { cx } from '../lib/utils'

export type PlannerTransferLite = {
  readonly id: string
  readonly pickup_label: string
  readonly dropoff_label: string
  readonly scheduled_at: string | null
  readonly payment_status?: string | null
  readonly status?: string | null
  readonly cancel_reason?: string | null
}

type PortalTripPlannerSectionProps = {
  readonly enquiries: readonly ClientEnquiryRowLite[]
  readonly transfers: readonly PlannerTransferLite[]
  readonly firstName?: string | null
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
 * Planner — calm day-by-day timeline + lazy transfer/route map from real booking data only.
 * Replaces the busy “My trip” stack as the customer’s primary trip story.
 */
export function PortalTripPlannerSection({
  enquiries,
  transfers,
  firstName = null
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

  const journeyDays = useMemo(() => (plan ? buildItineraryJourney(plan) : []), [plan])
  const liveTransfers = useMemo(() => activeTransfers(transfers), [transfers])

  const hasPlan = Boolean(plan && journeyDays.length > 0)
  const hasTransfers = liveTransfers.length > 0
  const empty = !hasPlan && !hasTransfers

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
      <div className="max-w-2xl">
        <h2
          className="font-display text-xl font-semibold tracking-tight text-forest-950 sm:text-2xl"
          id="client-trip-planner-heading"
        >
          {firstName?.trim() ? `${firstName.trim()}, your plan` : 'Your plan'}
        </h2>
        <p className="mt-1 font-ge text-sm leading-relaxed text-forest-600">
          Day by day from what we have on file — flights, transfers, hotel, and golf.
        </p>
      </div>

      {hasPlan ? (
        <>
          <ol className="space-y-2">
            {journeyDays.map((day) => (
              <PlannerDayRow day={day} key={day.dayIndex} />
            ))}
          </ol>

          <div className="overflow-hidden rounded-2xl border border-forest-100 bg-white shadow-soft">
            <div className="flex items-center gap-2 border-b border-forest-100 px-4 py-3">
              <MapPin aria-hidden className="h-4 w-4 text-fairway-700" />
              <p className="font-ge text-sm font-semibold text-forest-900">Transfer routes</p>
            </div>
            <div className="ib-journey-map min-h-[16rem] w-full" data-planner-map>
              <ItineraryJourneyMapLazy firstName={firstName} plan={plan!} />
            </div>
          </div>
        </>
      ) : null}

      {hasTransfers ? (
        <div className="rounded-2xl border border-forest-100 bg-white px-4 py-4 shadow-soft sm:px-5">
          <div className="mb-3 flex items-center gap-2">
            <Car aria-hidden className="h-4 w-4 text-fairway-700" />
            <p className="font-ge text-sm font-semibold text-forest-900">Booked transfers</p>
          </div>
          <ul className="space-y-2">
            {liveTransfers.map((t) => {
              const when = formatTransferWhen(t.scheduled_at)
              const pay = String(t.payment_status ?? 'unpaid').toLowerCase()
              return (
                <li
                  className="rounded-xl border border-forest-100 bg-offwhite/80 px-3.5 py-3"
                  key={t.id}
                >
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
        </div>
      ) : null}
    </section>
  )
}

function PlannerDayRow({ day }: { readonly day: JourneyDayView }) {
  const isQuiet = day.kind === 'rest' || (day.legs.length === 0 && !day.courseName)
  return (
    <li
      className={cx(
        'rounded-2xl border border-forest-100 bg-white px-4 shadow-soft',
        isQuiet ? 'py-2.5' : 'py-3.5'
      )}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <p className="font-ge text-xs font-extrabold uppercase tracking-[0.14em] text-brand-600">
          {day.label}
          {day.dateLabel ? ` · ${day.dateLabel}` : ''}
        </p>
        {day.teeHint ? (
          <p className="font-ge text-xs font-medium text-forest-600">{day.teeHint}</p>
        ) : null}
      </div>
      <p className={cx('font-ge text-forest-900', isQuiet ? 'mt-0.5 text-sm' : 'mt-1 text-base font-semibold')}>
        {day.headline || day.summary}
      </p>
      {!isQuiet && day.legs.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {day.legs.map((leg) => (
            <li className="font-ge text-sm text-forest-700" key={leg.id}>
              {leg.plainLabel}
              {leg.from.lat == null || leg.to.lat == null ? (
                <span className="ml-1 text-forest-500">(listed — map pin pending)</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {day.unmappedLabels.length > 0 ? (
        <p className="mt-1 font-ge text-xs text-forest-500">Also noted: {day.unmappedLabels.join(', ')}</p>
      ) : null}
    </li>
  )
}
