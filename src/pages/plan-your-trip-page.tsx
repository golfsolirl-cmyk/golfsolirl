import { useMemo } from 'react'
import { LeanPublicHero, IrishDriversTrustPill } from '../components/home/premium-golf-hero'
import { ItineraryWizard } from '../components/itinerary-builder/itinerary-wizard'
import { WhatsAppBanner } from '../components/whatsapp/WhatsAppBanner'
import { usePreferredFirstName } from '../hooks/use-preferred-first-name'
import { planYourTripHeroTitle } from '../lib/preferred-first-name-copy'
import { NAMED_HERO_IMAGE_SETS } from '../lib/page-hero-images'
import { useJsonLd, usePageMeta } from '../lib/use-page-meta'
import { buildWebPageSchema } from '../lib/seo/organization-schema'
import { absoluteOgImageUrl, DEFAULT_OG_IMAGE_PATH } from '../lib/site-seo'
import { GeFooter } from './golf-experience/sections/ge-footer'
import { GeNavbar } from './golf-experience/sections/ge-navbar'

export function PlanYourTripPage() {
  const { firstName } = usePreferredFirstName()
  usePageMeta({
    title: 'Plan Your Costa del Sol Golf Trip | GolfSol Ireland',
    description:
      'Build a day-by-day golf holiday itinerary — group, courses, hotel, Irish-driver transfers — then send it to our desk. No prices, just a clear captain’s brief.',
    canonicalPath: '/plan-your-trip'
  })

  useJsonLd(
    'gsol-plan-trip-webpage',
    useMemo(
      () =>
        buildWebPageSchema({
          path: '/plan-your-trip',
          name: 'Plan Your Costa del Sol Golf Trip | GolfSol Ireland',
          description:
            'Multi-step itinerary builder for Irish golf groups: trip shape, golf, base, transfers, extras, day-by-day glance.',
          imageUrl: absoluteOgImageUrl(DEFAULT_OG_IMAGE_PATH)
        }),
      []
    )
  )

  return (
    <div className="ge-page min-h-screen overflow-x-hidden bg-offwhite">
      <GeNavbar />
      <main id="main">
        <LeanPublicHero
          ariaLabel="Plan your Costa del Sol golf trip"
          images={NAMED_HERO_IMAGE_SETS.homepageFleet}
          kicker="GolfSol Ireland"
          lead="Build the week the way a golf captain thinks — trip, golf, base, getting around — then send it to our Irish desk."
          primaryCta={{ label: 'Start planning', href: '#plan-your-trip' }}
          secondaryCta={{ label: 'Get a quick quote', href: '/quote' }}
          title={planYourTripHeroTitle(firstName)}
          trustPill={<IrishDriversTrustPill href="/services/transport#meet-and-greet" />}
        />
        <section
          id="plan-your-trip"
          className="scroll-mt-28 px-4 py-10 sm:px-6 sm:py-14"
          aria-label="Trip itinerary builder"
        >
          <div className="mx-auto max-w-[880px]">
            <ItineraryWizard />
          </div>
        </section>
        <WhatsAppBanner sourcePage="/plan-your-trip" />
      </main>
      <GeFooter />
    </div>
  )
}
