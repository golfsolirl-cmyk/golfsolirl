import { lazy, Suspense, type ComponentProps } from 'react'
import type { ItineraryJourneyMap } from './itinerary-journey-map'

const LazyMap = lazy(() =>
  import('./itinerary-journey-map').then((m) => ({ default: m.ItineraryJourneyMap }))
)

type Props = ComponentProps<typeof ItineraryJourneyMap>

function JourneyMapSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-[1.5rem] border border-gs-green/15 bg-white shadow-[0_14px_36px_rgba(6,59,42,0.07)]"
      aria-hidden
    >
      <div className="space-y-2 px-4 py-4 sm:px-5">
        <div className="h-3 w-40 animate-pulse rounded bg-forest-100" />
        <div className="h-7 w-4/5 max-w-md animate-pulse rounded bg-forest-100" />
      </div>
      <div className="mx-3 mb-4 h-[240px] animate-pulse rounded-2xl bg-[#e8efe9] sm:mx-4 sm:h-[300px]" />
    </div>
  )
}

/** Leaflet map loaded on demand — keeps planner / dashboard chunks lighter. */
export function ItineraryJourneyMapLazy(props: Props) {
  return (
    <Suspense fallback={<JourneyMapSkeleton />}>
      <LazyMap {...props} />
    </Suspense>
  )
}
