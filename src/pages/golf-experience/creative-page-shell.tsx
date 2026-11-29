import type { ReactNode } from 'react'
import { IrishDriversTrustPill, LeanPublicHero } from '../../components/home/premium-golf-hero'
import type { HeroImageSet } from '../../lib/page-hero-images'
import { WhatsAppBanner } from '../../components/whatsapp/WhatsAppBanner'
import { GeFooter } from './sections/ge-footer'
import { GeNavbar } from './sections/ge-navbar'

export function CreativePageShell({
  ariaLabel,
  images,
  kicker,
  title,
  lead,
  primaryCta,
  secondaryCta,
  sourcePage,
  showTrustPill = false,
  children
}: {
  readonly ariaLabel: string
  readonly images: HeroImageSet
  readonly kicker: string
  readonly title: string
  readonly lead: string
  readonly primaryCta: { readonly label: string; readonly href: string }
  readonly secondaryCta?: { readonly label: string; readonly href: string }
  readonly sourcePage: string
  readonly showTrustPill?: boolean
  readonly children: ReactNode
}) {
  return (
    <div className="ge-page min-h-screen overflow-x-hidden bg-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded focus:bg-brand-700 focus:px-4 focus:py-2 focus:font-ge focus:text-sm focus:font-bold focus:uppercase focus:tracking-[0.14em] focus:text-white"
      >
        Skip to content
      </a>
      <GeNavbar />
      <main id="main">
        <LeanPublicHero
          ariaLabel={ariaLabel}
          images={images}
          kicker={kicker}
          lead={lead}
          primaryCta={primaryCta}
          secondaryCta={secondaryCta ?? { label: 'Get a quote', href: '/quote' }}
          title={title}
          trustPill={showTrustPill ? <IrishDriversTrustPill href="/services/transport#meet-and-greet" /> : undefined}
        />
        {children}
      </main>
      <WhatsAppBanner sourcePage={sourcePage} />
      <GeFooter />
    </div>
  )
}
