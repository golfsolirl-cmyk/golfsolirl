import { lazy, Suspense } from 'react'
import type { PortalTransferLegMapProps } from './portal-transfer-leg-map'

const LazyLegMap = lazy(() =>
  import('./portal-transfer-leg-map').then((m) => ({ default: m.PortalTransferLegMap }))
)

function LegMapSkeleton() {
  return (
    <div
      aria-hidden
      className="h-[200px] animate-pulse rounded-xl border border-forest-100 bg-[#e8efe9] sm:h-[220px]"
    />
  )
}

export function PortalTransferLegMapLazy(props: PortalTransferLegMapProps) {
  return (
    <Suspense fallback={<LegMapSkeleton />}>
      <LazyLegMap {...props} />
    </Suspense>
  )
}