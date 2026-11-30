import { useMemo } from 'react'
import type { ClientEnquiryRowLite } from '../lib/client-data-card'
import { parseClientEnquiryFormPayload } from '../lib/client-data-card'
import { isItineraryBuilderPayload } from '../lib/itinerary-builder/extract-day-rows'
import { buildItineraryJourney } from '../lib/itinerary-builder/journey'
import { itineraryPlanFromEnquiryFields } from '../lib/itinerary-builder/plan-from-enquiry-fields'
import { ItineraryJourneyMapLazy } from './itinerary-builder/itinerary-journey-map-lazy'
import { ItineraryJourneySummary } from './itinerary-builder/itinerary-journey-summary'

type PortalItineraryJourneySectionProps = {
  readonly enquiries: readonly ClientEnquiryRowLite[]
  readonly firstName?: string | null
}

/**
 * Client dashboard trip view — journey map when an itinerary-builder enquiry exists.
 */
export function PortalItineraryJourneySection({
  enquiries,
  firstName = null
}: PortalItineraryJourneySectionProps) {
  const plan = useMemo(() => {
    for (const row of enquiries) {
      if (!isItineraryBuilderPayload(row.form_payload)) continue
      const { fields } = parseClientEnquiryFormPayload(row.form_payload)
      const rebuilt = itineraryPlanFromEnquiryFields(fields)
      if (rebuilt) return rebuilt
    }
    return null
  }, [enquiries])

  const journeyDays = useMemo(
    () => (plan ? buildItineraryJourney(plan) : []),
    [plan]
  )

  if (!plan || journeyDays.length === 0) return null

  return (
    <section aria-labelledby="client-trip-journey-heading" className="space-y-4">
      <div className="max-w-2xl">
        <h2
          id="client-trip-journey-heading"
          className="font-display text-2xl font-semibold tracking-tight text-forest-950 sm:text-[1.65rem]"
        >
          Your trip on the map
        </h2>
        <p className="mt-2 text-base leading-relaxed text-forest-700">
          One day at a time — where you travel from and to.
        </p>
      </div>
      <ItineraryJourneyMapLazy plan={plan} firstName={firstName} />
      <ItineraryJourneySummary days={journeyDays} firstName={firstName} compact />
    </section>
  )
}
