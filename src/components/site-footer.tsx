import { ChevronRight } from 'lucide-react'
import { FaBluesky, FaFacebookF, FaLinkedinIn, FaWhatsapp } from 'react-icons/fa6'
import { FooterCompanyContact } from './footer-company-contact'
import { FooterBrandLogoPicture } from './brand-logo-picture'
import { BrandPlaneToFairwayTagline } from './brand-plane-to-fairway-tagline'
import { GsolGoldCornerAccents } from './gsol-gold-corner-accents'
import { IrelandPaymentsTrust } from './ireland-payments-trust'
import { AmbientGolfBall } from './ui/ambient-golf-ball'
import { footerGroups, footerSocialLinks } from '../data/site-content'
import { GOLFSOL_BRAND_LOGO_FOOTER_SIZES } from '../lib/brand-logo-assets'
import { CHRISTMAS_WORDMARK } from '../lib/christmas-theme'
import type { RefObject } from 'react'

const footerSocialIconMap = {
  LinkedIn: FaLinkedinIn,
  Facebook: FaFacebookF,
  WhatsApp: FaWhatsapp,
  Bluesky: FaBluesky
} as const

export type SiteFooterProps = {
  readonly footerRef: RefObject<HTMLElement | null>
  readonly intro: string
  readonly copyrightNote: string
}

export function SiteFooter({ footerRef, intro, copyrightNote }: SiteFooterProps) {
  return (
    <footer
      ref={footerRef}
      className="ge-footer ge-on-dark relative overflow-x-hidden border-t border-white/10 bg-[#0b4d3b] px-6 py-12 text-white"
    >
      <GsolGoldCornerAccents preset="footer" />
      <AmbientGolfBall className="right-[3%] top-2 z-[2] opacity-75 xl:right-[6%]" size="sm" tone="footer" />
      <div className="relative z-[1] mx-auto flex max-w-7xl flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-md overflow-visible">
          <FooterBrandLogoPicture
            alt="Golf Sol Ireland"
            width={CHRISTMAS_WORDMARK.intrinsicFooterOnDark.width}
            height={CHRISTMAS_WORDMARK.intrinsicFooterOnDark.height}
            sizes={GOLFSOL_BRAND_LOGO_FOOTER_SIZES}
            loading="lazy"
            decoding="async"
            className="h-auto w-[min(100%,18rem)] select-none object-contain object-left sm:w-[20rem] md:w-[22rem]"
          />
          <BrandPlaneToFairwayTagline tone="dark" layout="footer" className="mt-4" />
          <p className="mt-4 text-[1.08rem] leading-8 text-white/76 md:mt-5 md:text-[1.14rem]">{intro}</p>
          <div className="mt-6">
            <p className="text-[0.96rem] font-semibold uppercase tracking-[0.14em] text-white/72">Stay connected</p>
            <div className="mt-4 flex flex-wrap gap-3">
              {footerSocialLinks.map(({ label, href }) => {
                const Icon = footerSocialIconMap[label]

                return (
                  <a
                    key={label}
                    aria-label={`Visit our ${label} page`}
                    className="group inline-flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-[#003814]/55 text-silver-200 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#fbe8b5]/65 hover:bg-[#136047] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fbe8b5] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b4d3b]"
                    href={href}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <Icon className="h-5 w-5 transition-transform duration-300 group-hover:scale-110" aria-hidden="true" />
                  </a>
                )
              })}
            </div>
          </div>
        </div>

        <div className="grid gap-8 sm:grid-cols-2 xl:grid-cols-4">
          {footerGroups.map((group) => (
            <div key={group.title}>
              <p className="text-[0.96rem] font-semibold uppercase tracking-[0.14em] text-white/72">{group.title}</p>
              <ul className="mt-4 space-y-2.5">
                {group.links.map((item) => (
                  <li key={item.href} className="flex items-center gap-2">
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#fbe8b5]" aria-hidden="true" />
                    <a
                      className="text-[1.05rem] font-medium text-white transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-forest-950"
                      href={item.href}
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="relative z-[1]">
        <FooterCompanyContact />
      </div>

      <div className="relative z-[1] mx-auto mt-8 flex max-w-7xl flex-col gap-3 border-t border-white/10 pt-5 text-[1.02rem] text-white/80 md:flex-row md:items-center md:justify-between">
        <p>Copyright {new Date().getFullYear()} Golf Sol Ireland. All rights reserved.</p>
        <IrelandPaymentsTrust tone="dark" />
        <p>{copyrightNote}</p>
      </div>
    </footer>
  )
}
