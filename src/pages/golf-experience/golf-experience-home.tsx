import { useEffect, useMemo } from 'react'
import { ChristmasCardSection } from '../../components/christmas-card-section'
import { PremiumGolfHero } from '../../components/home/premium-golf-hero'
import { HomeCreativeCanvas } from '../../components/ui/HomeCreativeCanvas'
import { SiteLaunchOfferBanner } from '../../components/site-launch-offer-banner'
import { GeNavbar } from './sections/ge-navbar'
import { HOMEPAGE_CREATIVE_CANVAS_ENABLED } from '../../lib/homepage-luxury-background'
import { prefetchLikelyMarketingRoutes } from '../../lib/prefetch-route-chunk'
import { cx } from '../../lib/utils'
import { useJsonLd, usePageMeta } from '../../lib/use-page-meta'
import {
  buildLocalBusinessSchema,
  buildOrganizationSchema,
  buildWebPageSchema,
  buildWebSiteSchema
} from '../../lib/seo/organization-schema'
import { absoluteOgImageUrl, DEFAULT_OG_IMAGE_PATH } from '../../lib/site-seo'
import HomeBelowTheFold from './home-below-the-fold'

export function GolfExperienceHome() {
  usePageMeta({
    title: 'Costa del Sol Golf Holidays from Ireland | GolfSol Ireland',
    description:
      'Costa del Sol golf holidays for Irish golfers. Handpicked courses, hotels, tee times & Málaga airport transfers. Dublin, Cork, Shannon & Belfast departures.',
    canonicalPath: '/'
  })

  useJsonLd(
    'gsol-home-org',
    useMemo(() => buildOrganizationSchema(), [])
  )
  useJsonLd(
    'gsol-home-localbusiness',
    useMemo(() => buildLocalBusinessSchema(), [])
  )
  useJsonLd(
    'gsol-home-website',
    useMemo(() => buildWebSiteSchema(), [])
  )
  useJsonLd(
    'gsol-home-webpage',
    useMemo(
      () =>
        buildWebPageSchema({
          path: '/',
          name: 'Costa del Sol Golf Holidays from Ireland | GolfSol Ireland',
          description:
            'Costa del Sol golf holidays for Irish golfers. Handpicked courses, hotels, tee times & Málaga airport transfers.',
          imageUrl: absoluteOgImageUrl(DEFAULT_OG_IMAGE_PATH)
        }),
      []
    )
  )

  useEffect(() => {
    prefetchLikelyMarketingRoutes()
  }, [])

  return (
    <div
      className={cx(
        'ge-page min-h-screen overflow-x-hidden',
        HOMEPAGE_CREATIVE_CANVAS_ENABLED ? 'homepage-creative-shell' : 'bg-offwhite'
      )}
    >
      {HOMEPAGE_CREATIVE_CANVAS_ENABLED ? <HomeCreativeCanvas /> : null}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded focus:bg-brand-700 focus:px-4 focus:py-2 focus:font-ge focus:text-sm focus:font-bold focus:uppercase focus:tracking-[0.14em] focus:text-white"
      >
        Skip to content
      </a>
      <SiteLaunchOfferBanner />
      <GeNavbar />

      <main id="main">
        <PremiumGolfHero />
        <ChristmasCardSection />
        <HomeBelowTheFold />
      </main>
    </div>
  )
}
