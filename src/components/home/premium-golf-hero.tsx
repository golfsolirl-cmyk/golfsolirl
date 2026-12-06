import type { ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { ChristmasMerryRibbon } from '../christmas-merry-ribbon'
import { IrelandPaymentsTrust } from '../ireland-payments-trust'
import { IrishFlagEmblem } from '../irish-flag-emblem'
import { usePreferredFirstName } from '../../hooks/use-preferred-first-name'
import { homepageHeroTitle } from '../../lib/preferred-first-name-copy'
import { CHRISTMAS_WORDMARK, isChristmasThemeEnabled } from '../../lib/christmas-theme'
import { NAMED_HERO_IMAGE_SETS, type HeroImageSet } from '../../lib/page-hero-images'
import { cx } from '../../lib/utils'

export const PREMIUM_HERO_DESKTOP_SRC = NAMED_HERO_IMAGE_SETS.homepageFleet.desktop
export const PREMIUM_HERO_TABLET_SRC = NAMED_HERO_IMAGE_SETS.homepageFleet.tablet
export const PREMIUM_HERO_MOBILE_SRC = NAMED_HERO_IMAGE_SETS.homepageFleet.mobile
export const PREMIUM_HERO_ALT = NAMED_HERO_IMAGE_SETS.homepageFleet.alt

export type LeanPublicHeroCta = {
  readonly label: string
  readonly href: string
  /** Open in a new tab (e.g. Tripadvisor). */
  readonly external?: boolean
}

export type LeanPublicHeroProps = {
  readonly ariaLabel?: string
  readonly kicker?: string
  readonly title: string
  readonly lead: string
  readonly images: HeroImageSet
  readonly primaryCta: LeanPublicHeroCta
  readonly secondaryCta?: LeanPublicHeroCta
  /** Show Ireland payments trust line under CTAs. Default true. */
  readonly showTrust?: boolean
  readonly className?: string
  /** Object-position for the hero photo (e.g. "center 40%"). */
  readonly imageObjectPosition?: string
  /**
   * Compact trust pill under the kicker (e.g. Meet & Greet by Irish Drivers).
   * Keep short — wraps on narrow screens; never clips the sticky header.
   */
  readonly trustPill?: ReactNode
  /**
   * Homepage Christmas layout: sky gradient + van crop (never full poster behind text).
   */
  readonly christmasVanHero?: boolean
}

function ChristmasSkyBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#5eb3e8_0%,#9fd0ef_38%,#d7eef8_72%,#f4f8f5_100%)]" />
      {/* Soft palm silhouettes — calm, not busy */}
      <svg className="absolute bottom-0 left-[-4%] h-[42%] w-[28%] opacity-[0.14]" viewBox="0 0 200 320" fill="none">
        <path
          d="M98 320 V140 M98 150 C70 110, 40 70, 28 40 M98 150 C120 105, 150 70, 168 42 M98 160 C60 140, 30 130, 12 120 M98 160 C130 145, 160 140, 188 132"
          stroke="#0b4d3b"
          strokeLinecap="round"
          strokeWidth="7"
        />
      </svg>
      <svg className="absolute bottom-[-2%] right-[-2%] h-[36%] w-[24%] opacity-[0.12]" viewBox="0 0 200 300" fill="none">
        <path
          d="M110 300 V130 M110 140 C85 105, 55 70, 40 42 M110 140 C135 100, 160 68, 178 40 M110 150 C75 135, 45 128, 20 118"
          stroke="#0b4d3b"
          strokeLinecap="round"
          strokeWidth="6"
        />
      </svg>
      <div
        className="absolute inset-0 opacity-70"
        style={{
          backgroundImage:
            'radial-gradient(circle at 14% 16%, rgba(255,255,255,0.9) 0 2px, transparent 3px), radial-gradient(circle at 72% 10%, rgba(255,255,255,0.75) 0 1.5px, transparent 3px), radial-gradient(circle at 40% 8%, rgba(255,255,255,0.8) 0 2px, transparent 3px), radial-gradient(circle at 88% 22%, rgba(255,255,255,0.7) 0 1.5px, transparent 3px)'
        }}
      />
    </div>
  )
}

function ChristmasVanVisual({ className }: { readonly className?: string }) {
  return (
    <div className={cx('relative mx-auto w-full max-w-[520px] lg:max-w-none', className)}>
      <div className="overflow-hidden rounded-[1.25rem] bg-white/35 shadow-[0_22px_48px_rgba(6,32,22,0.2)] ring-1 ring-white/70 backdrop-blur-[2px]">
        <picture>
          <source srcSet={CHRISTMAS_WORDMARK.van} type="image/webp" />
          <img
            alt="GolfSolirl private transfer van"
            className="h-auto w-full object-cover object-center"
            decoding="async"
            fetchPriority="high"
            height={CHRISTMAS_WORDMARK.intrinsicVan.height}
            loading="eager"
            src={CHRISTMAS_WORDMARK.vanJpg}
            width={CHRISTMAS_WORDMARK.intrinsicVan.width}
          />
        </picture>
      </div>
    </div>
  )
}

/**
 * Lean public-page hero — photo + overlay, gold eyebrow, title, CTAs.
 * Christmas mode: bright sky + calm copy area; homepage may show van crop (never full poster behind text).
 */
export function LeanPublicHero({
  ariaLabel,
  kicker = 'GolfSol Ireland',
  title,
  lead,
  images,
  primaryCta,
  secondaryCta,
  showTrust = true,
  className,
  imageObjectPosition = 'center',
  trustPill,
  christmasVanHero = false
}: LeanPublicHeroProps) {
  const xmas = isChristmasThemeEnabled()
  const vanHero = xmas && christmasVanHero

  if (vanHero) {
    return (
      <section
        aria-label={ariaLabel ?? title}
        className={cx(
          'premium-golf-hero gsol-xmas-hero ge-on-light relative isolate overflow-hidden text-forest-950',
          className
        )}
        data-gsol-xmas-hero="true"
        style={{ paddingTop: 'calc(var(--ge-fixed-header-h) + 0.5rem)' }}
      >
        <ChristmasSkyBackdrop />
        <div className="premium-golf-hero-copy relative z-[1] mx-auto grid max-w-[1180px] gap-8 px-4 pb-12 pt-4 xs:px-5 sm:gap-10 sm:px-8 sm:pb-14 sm:pt-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-12">
          <div className="order-2 flex min-w-0 flex-col justify-center lg:order-1">
            <ChristmasMerryRibbon className="mb-4 w-fit max-w-full" compact />
            <p
              className="premium-golf-hero-kicker max-w-full font-ge text-[0.62rem] font-extrabold uppercase leading-snug tracking-[0.1em] text-brand-800 [overflow-wrap:anywhere] sm:text-[0.72rem] sm:tracking-[0.14em]"
              data-keep-color
            >
              {kicker}
            </p>
            {trustPill ? <div className="mt-3 max-w-full">{trustPill}</div> : null}
            <h1 className="premium-golf-hero-title mt-3 max-w-xl font-ge text-[2rem] font-extrabold leading-[1.08] tracking-[-0.02em] text-forest-950 sm:text-[2.75rem]">
              {title}
            </h1>
            <p
              className="premium-golf-hero-lead mt-4 max-w-lg font-ge text-[1.02rem] leading-7 text-forest-900 sm:text-[1.05rem]"
              data-keep-color
            >
              {lead}
            </p>
            <p className="mt-2 font-ge text-[0.82rem] font-semibold italic text-brand-800">
              Golf Tours on the Costa del Sol
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href={primaryCta.href}
                {...(primaryCta.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#d4a843] px-6 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.12em] text-forest-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_24px_rgba(6,32,22,0.18)]"
              >
                {primaryCta.label}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
              {secondaryCta ? (
                <a
                  href={secondaryCta.href}
                  {...(secondaryCta.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className="premium-golf-hero-outline-cta inline-flex min-h-12 items-center justify-center rounded-full border-2 border-brand-800 bg-white/80 px-6 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.12em] text-brand-800 shadow-[0_6px_18px_rgba(6,32,22,0.1)]"
                >
                  {secondaryCta.label}
                </a>
              ) : null}
            </div>
            {showTrust ? <IrelandPaymentsTrust className="mt-5" tone="light" /> : null}
          </div>
          <div className="order-1 lg:order-2">
            <ChristmasVanVisual />
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      aria-label={ariaLabel ?? title}
      className={cx(
        'premium-golf-hero relative isolate overflow-hidden',
        xmas ? 'gsol-xmas-hero ge-on-light bg-sky-300 text-forest-950' : 'ge-on-dark bg-forest-950 text-white',
        className
      )}
      data-gsol-xmas-hero={xmas ? 'true' : undefined}
      style={{ paddingTop: 'calc(var(--ge-fixed-header-h) + 0.65rem)' }}
    >
      <div className="absolute inset-0">
        {xmas ? <ChristmasSkyBackdrop /> : null}
        {!xmas ? (
          <picture>
            <source media="(min-width: 1024px)" srcSet={images.desktop} type="image/webp" />
            <source media="(min-width: 640px)" srcSet={images.tablet} type="image/webp" />
            <img
              alt={images.alt}
              className="h-full w-full object-cover"
              decoding="async"
              fetchPriority="high"
              height={1600}
              loading="eager"
              src={images.mobile}
              style={{ objectPosition: imageObjectPosition }}
              width={900}
            />
          </picture>
        ) : (
          <picture>
            <source media="(min-width: 1024px)" srcSet={images.desktop} type="image/webp" />
            <source media="(min-width: 640px)" srcSet={images.tablet} type="image/webp" />
            <img
              alt={images.alt}
              className="h-full w-full object-cover opacity-45 mix-blend-multiply"
              decoding="async"
              fetchPriority="high"
              height={1600}
              loading="eager"
              src={images.mobile}
              style={{ objectPosition: imageObjectPosition }}
              width={900}
            />
          </picture>
        )}
        <div
          aria-hidden
          className={cx(
            'premium-golf-hero-overlay absolute inset-0',
            xmas
              ? 'bg-[linear-gradient(180deg,rgba(126,196,232,0.55)_0%,rgba(201,231,248,0.62)_42%,rgba(247,244,236,0.78)_100%)]'
              : 'bg-[linear-gradient(180deg,rgba(4,20,12,0.82)_0%,rgba(6,32,22,0.86)_48%,rgba(6,32,22,0.92)_100%)]'
          )}
        />
      </div>

      <div className="premium-golf-hero-copy relative z-[1] mx-auto flex min-h-[min(68vh,36rem)] max-w-[1100px] flex-col justify-end overflow-visible px-4 pb-14 pt-5 xs:px-5 sm:min-h-[min(72vh,40rem)] sm:px-8 sm:pb-16 sm:pt-6">
        {xmas ? <ChristmasMerryRibbon className="mb-4 w-fit max-w-full" compact /> : null}
        <p
          className={cx(
            'premium-golf-hero-kicker max-w-full font-ge text-[0.62rem] font-extrabold uppercase leading-snug tracking-[0.08em] [overflow-wrap:anywhere] sm:text-[0.72rem] sm:tracking-[0.14em]',
            xmas ? 'text-brand-800' : 'text-[#f4dfa6]'
          )}
          data-keep-color
        >
          {kicker}
        </p>
        {trustPill ? <div className="mt-3 max-w-full">{trustPill}</div> : null}
        <h1
          className={cx(
            'premium-golf-hero-title mt-3 max-w-2xl font-ge text-[2.05rem] font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-[3rem]',
            xmas
              ? 'text-forest-950 [text-shadow:0_1px_0_rgba(255,255,255,0.55)]'
              : 'text-white [text-shadow:0_2px_18px_rgba(0,0,0,0.55)]'
          )}
        >
          {title}
        </h1>
        <p
          className={cx(
            'premium-golf-hero-lead mt-4 max-w-xl font-ge text-[1.02rem] leading-7 sm:text-[1.05rem]',
            xmas
              ? 'text-forest-900 [text-shadow:0_1px_0_rgba(255,255,255,0.4)]'
              : 'text-white [text-shadow:0_1px_14px_rgba(0,0,0,0.55)]'
          )}
          data-keep-color
        >
          {lead}
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
          <a
            href={primaryCta.href}
            {...(primaryCta.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#d4a843] px-6 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.12em] text-forest-950 shadow-[0_10px_24px_rgba(0,0,0,0.25)]"
          >
            {primaryCta.label}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </a>
          {secondaryCta ? (
            <a
              href={secondaryCta.href}
              {...(secondaryCta.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className={cx(
                'premium-golf-hero-outline-cta inline-flex min-h-12 items-center justify-center rounded-full border-2 px-6 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.12em] shadow-[0_6px_18px_rgba(0,0,0,0.18)] backdrop-blur-sm',
                xmas
                  ? 'border-brand-800 bg-white/80 text-brand-800'
                  : 'border-white bg-white/15 text-white shadow-[0_6px_18px_rgba(0,0,0,0.28)]'
              )}
            >
              {secondaryCta.label}
            </a>
          ) : null}
        </div>
        {showTrust ? (
          <IrelandPaymentsTrust
            className={cx('mt-5', xmas ? '' : 'drop-shadow-[0_1px_8px_rgba(0,0,0,0.45)]')}
            tone={xmas ? 'light' : 'dark'}
          />
        ) : null}
      </div>
    </section>
  )
}

type PremiumGolfHeroProps = {
  readonly className?: string
}

/** Compact Irish-drivers trust pill for marketing heroes. */
export function IrishDriversTrustPill({ href = '#meet-and-greet' }: { readonly href?: string }) {
  const xmas = isChristmasThemeEnabled()
  return (
    <a
      href={href}
      className={cx(
        'premium-golf-hero-trust-pill inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-2 font-ge text-[0.62rem] font-extrabold uppercase leading-snug tracking-[0.08em] shadow-[0_8px_20px_rgba(0,0,0,0.18)] backdrop-blur-sm [overflow-wrap:anywhere] sm:text-[0.7rem] sm:tracking-[0.12em]',
        xmas
          ? 'border-brand-800/35 bg-white/85 text-brand-800'
          : 'border-[#d4a843]/65 bg-[#062016]/75 text-[#f4dfa6] shadow-[0_8px_20px_rgba(0,0,0,0.28)]'
      )}
    >
      <IrishFlagEmblem size="sm" title="Irish drivers" />
      <span className="text-balance">Meet &amp; Greet by Irish Drivers</span>
    </a>
  )
}

/** Homepage default — Christmas uses sky + van crop, never full poster behind text. */
export function PremiumGolfHero({ className }: PremiumGolfHeroProps) {
  const { firstName } = usePreferredFirstName()
  return (
    <LeanPublicHero
      ariaLabel="GolfSol Ireland golf holiday bundles"
      christmasVanHero
      className={className}
      images={NAMED_HERO_IMAGE_SETS.homepageFleet}
      kicker="GolfSol Ireland"
      lead="Short breaks, most popular weeks, and full golf weeks — with Value, Classic and Premium hotels."
      primaryCta={{ label: 'View bundles', href: '/bundles' }}
      secondaryCta={{ label: 'Plan your trip', href: '/#plan-your-trip' }}
      title={homepageHeroTitle(firstName)}
      trustPill={<IrishDriversTrustPill href="#meet-and-greet" />}
    />
  )
}
