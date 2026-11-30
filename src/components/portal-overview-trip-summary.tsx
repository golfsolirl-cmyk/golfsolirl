import { useMemo } from 'react'
import type { ClientEnquiryRowLite } from '../lib/client-data-card'
import { parseClientEnquiryFormPayload } from '../lib/client-data-card'
import { clientTripDatesLineFromEnquiries } from '../lib/client-trip-dates-line'
import { PortalClickableCard } from './portal-clickable-card'

type PortalOverviewTripSummaryProps = {
  readonly enquiries: readonly ClientEnquiryRowLite[]
  readonly onOpenPlanner: () => void
}

/**
 * Compact trip snapshot for Overview — dates, hotel, courses only from stored enquiry fields.
 */
export function PortalOverviewTripSummary({ enquiries, onOpenPlanner }: PortalOverviewTripSummaryProps) {
  const summary = useMemo(() => {
    const dates = clientTripDatesLineFromEnquiries(enquiries)
    const latest = enquiries[0]
    if (!latest) {
      return { dates, hotel: null as string | null, courses: null as string | null, empty: true }
    }
    const { fields } = parseClientEnquiryFormPayload(latest.form_payload)
    const hotel =
      fields['Hotel preference']?.trim() ||
      fields.Hotel?.trim() ||
      fields.Accommodation?.trim() ||
      null
    const courses = fields.Courses?.trim() || fields['Golf courses']?.trim() || null
    return {
      dates,
      hotel,
      courses,
      empty: !dates && !hotel && !courses
    }
  }, [enquiries])

  if (summary.empty) {
    return (
      <section className="rounded-2xl border border-forest-100 bg-white px-5 py-5 shadow-soft">
        <p className="font-ge text-xs font-extrabold uppercase tracking-[0.16em] text-brand-600">Your trip</p>
        <p className="mt-2 font-ge text-base text-forest-700">Trip details will show here once your enquiry is on file.</p>
      </section>
    )
  }

  return (
    <PortalClickableCard eyebrow="Your trip" id="overview-trip-summary" onActivate={onOpenPlanner} viewLabel="Planner">
      <ul className="space-y-2 font-ge text-sm text-forest-800">
        {summary.dates ? (
          <li>
            <span className="font-semibold text-forest-950">Dates · </span>
            {summary.dates}
          </li>
        ) : null}
        {summary.hotel ? (
          <li>
            <span className="font-semibold text-forest-950">Hotel · </span>
            {summary.hotel}
          </li>
        ) : null}
        {summary.courses ? (
          <li>
            <span className="font-semibold text-forest-950">Golf · </span>
            {summary.courses}
          </li>
        ) : null}
      </ul>
    </PortalClickableCard>
  )
}