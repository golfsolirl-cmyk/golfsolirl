import { ItineraryWizard } from '../../../components/itinerary-builder/itinerary-wizard'
import { GeSection } from '../components/ge-section'

/**
 * Homepage lower form slot — Trip Itinerary Builder.
 * Keeps legacy anchors `#malaga-transfers` / `#malaga-transfer-form` so old links still land here.
 */
export function GeHomeMalagaTransfers() {
  return (
    <GeSection
      id="malaga-transfers"
      background="cream"
      innerClassName="relative !pt-16 pb-16 sm:!pt-20 sm:pb-20 scroll-mt-28"
      className="relative isolate overflow-hidden bg-cream"
    >
      {/* Legacy + planner anchors for hash scroll / CTAs */}
      <div id="malaga-transfer-form" className="sr-only" aria-hidden tabIndex={-1} />
      <div id="plan-trip" className="sr-only" aria-hidden tabIndex={-1} />
      <div id="plan-your-trip-home" className="sr-only" aria-hidden tabIndex={-1} />

      <div className="mx-auto max-w-[880px]">
        <div className="mb-6 max-w-2xl">
          <p className="font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.18em] text-gs-green">
            Plan your trip
          </p>
          <h2 className="mt-2 font-ge text-[1.65rem] font-extrabold tracking-[-0.02em] text-gs-dark sm:text-[1.9rem]">
            Build the week like a golf captain would
          </h2>
          <p className="mt-2 font-ge text-[1.02rem] leading-7 text-ge-gray600">
            Trip → golf → base → getting around. No prices — just a clear brief for our Irish desk, with
            Meet &amp; Greet by Irish drivers baked in.
          </p>
        </div>
        <div id="plan-your-trip">
          <ItineraryWizard />
        </div>
      </div>
    </GeSection>
  )
}
