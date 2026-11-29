import { TripMapView } from '../../components/creative/trip-map-view'
import { WhatsAppBanner } from '../../components/whatsapp/WhatsAppBanner'
import { NAMED_HERO_IMAGE_SETS } from '../../lib/page-hero-images'
import { usePageMeta } from '../../lib/use-page-meta'
import { GeFooter } from './sections/ge-footer'
import { GeNavbar } from './sections/ge-navbar'

/** Map-first page — no tall hero so the map can fill the viewport. */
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
    <div className="ge-page min-h-screen overflow-x-hidden bg-[#f4f7f5]">
      <a
        href="#trip-map"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded focus:bg-brand-700 focus:px-4 focus:py-2 focus:font-ge focus:text-sm focus:font-bold focus:uppercase focus:tracking-[0.14em] focus:text-white"
      >
        Skip to map
      </a>
      <GeNavbar />
      <main id="main" className="pt-[calc(var(--ge-fixed-header-h)+0.35rem)]">
        <TripMapView />
      </main>
      <WhatsAppBanner sourcePage="/trip-map" />
      <GeFooter />
    </div>
  )
}
