import { TripMapView } from '../../components/creative/trip-map-view'
import { NAMED_HERO_IMAGE_SETS } from '../../lib/page-hero-images'
import { usePageMeta } from '../../lib/use-page-meta'
import { CreativePageShell } from './creative-page-shell'

export function TripMapPage() {
  usePageMeta({
    title: 'Costa del Sol Trip Map | Courses, Hotels & Málaga Airport | GolfSol Ireland',
    description:
      'Interactive map of Costa del Sol golf courses, hotels with known coordinates, and Málaga Airport — planned for Irish golf groups.',
    canonicalPath: '/trip-map',
    ogImage: NAMED_HERO_IMAGE_SETS.fairwayCoastal.desktop,
    ogImageAlt: NAMED_HERO_IMAGE_SETS.fairwayCoastal.alt
  })

  return (
    <CreativePageShell
      ariaLabel="Trip map"
      images={NAMED_HERO_IMAGE_SETS.fairwayCoastal}
      kicker="Plan smarter"
      title="Your Costa corridor on one map"
      lead="Courses, hotels, and Málaga Airport together — with approximate drive times from straight-line distance only."
      primaryCta={{ label: 'Open the map', href: '#trip-map' }}
      secondaryCta={{ label: 'Compare options', href: '/compare' }}
      sourcePage="/trip-map"
    >
      <TripMapView />
    </CreativePageShell>
  )
}
