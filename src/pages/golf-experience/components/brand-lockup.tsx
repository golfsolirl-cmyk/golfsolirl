import { m, useReducedMotion } from 'framer-motion'
import { BrandLogoPicture } from '../../../components/brand-logo-picture'
import { WavingCrestLogo } from '../../../components/waving-logo-flags'
import {
  GOLFSOL_BRAND_LOGO_HEADER_SIZES,
  GOLFSOL_BRAND_LOGO_INTRINSIC
} from '../../../lib/brand-logo-assets'
import { CHRISTMAS_WORDMARK, isChristmasThemeEnabled } from '../../../lib/christmas-theme'
import { useHomepageTestLogo } from '../../../providers/homepagetest-variant'
import { cx } from '../../../lib/utils'

interface BrandLockupProps {
  readonly tone: 'on-dark' | 'on-light'
  /**
   * 'overlay' renders the big stacked crest over the hero,
   * 'sticky'  renders the wide footer crest in the sticky navbar,
   * 'footer'  renders the wide landscape footer crest in the dark footer.
   *
   * All three modes now show the crest only — separate "GolfSol Ireland"
   * wordmark text was removed (the crest artwork already contains it).
   */
  readonly mode: 'overlay' | 'sticky' | 'footer'
  readonly className?: string
}

/**
 * The brand lockup for the GolfSol Ireland home page (`/`).
 * Sticky + motion: single-canvas crest with pole-anchored flag warp on the
 * ORIGINAL logo (no cleared base / overlay seam).
 * Overlay/footer / reduced-motion: original crest (flags baked in).
 */
export function GeBrandLockup({ tone, mode, className }: BrandLockupProps) {
  const testLogo = useHomepageTestLogo()
  const xmas = isChristmasThemeEnabled() && !testLogo
  const intrinsic = testLogo
    ? testLogo
    : xmas
      ? mode === 'footer' || mode === 'overlay'
        ? CHRISTMAS_WORDMARK.intrinsicFullFestive
        : CHRISTMAS_WORDMARK.intrinsicCompactFestive
      : GOLFSOL_BRAND_LOGO_INTRINSIC
  const reduceMotion = useReducedMotion()

  if (mode === 'overlay') {
    void tone
    return (
      <div className={cx('flex flex-col items-start', className)}>
        <BrandLogoPicture
          alt="GolfSol Ireland — Irish-owned Costa del Sol golf travel"
          christmasVariant="full"
          width={intrinsic.width}
          height={intrinsic.height}
          decoding="async"
          fetchPriority="high"
          className={cx(
            'h-auto w-full select-none object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.55)]',
            xmas
              ? 'max-w-[340px] sm:max-w-[420px] md:max-w-[500px] lg:max-w-[560px] drop-shadow-[0_8px_20px_rgba(6,32,22,0.18)]'
              : testLogo
                ? 'max-w-[200px] sm:max-w-[220px] md:max-w-[240px] lg:max-w-[260px]'
                : 'max-w-[220px] sm:max-w-[260px] md:max-w-[280px] lg:max-w-[300px]'
          )}
        />
      </div>
    )
  }

  if (mode === 'footer') {
    void tone
    return (
      <div className={cx('flex flex-col items-start', className)}>
        <BrandLogoPicture
          alt="GolfSol Ireland"
          christmasVariant="full"
          width={intrinsic.width}
          height={intrinsic.height}
          loading="lazy"
          decoding="async"
          className={cx(
            'h-auto w-full select-none object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.45)]',
            xmas
              ? 'max-w-[360px] sm:max-w-[440px] md:max-w-[520px]'
              : testLogo
                ? 'max-w-[220px] sm:max-w-[240px] md:max-w-[260px]'
                : 'max-w-[240px] sm:max-w-[280px] md:max-w-[300px]'
          )}
        />
      </div>
    )
  }

  void tone
  const waveEnabled = !testLogo && !xmas && !reduceMotion
  const crestShift = testLogo
    ? 'translate-y-0.5 sm:translate-y-1 md:translate-y-1.5 lg:translate-y-2 xl:translate-y-2.5'
    : xmas
      ? 'translate-y-0'
      : 'translate-y-0.5 sm:translate-y-1 md:translate-y-1.5 lg:translate-y-2 xl:translate-y-2.5'
  /* Whopper Christmas wordmark — big on desktop; mobile stays clear of phone + menu. */
  const crestSize = testLogo
    ? 'h-[100px] sm:h-[104px] md:h-[108px] lg:h-[104px] xl:h-[110px]'
    : xmas
      ? 'flex h-[44px] w-full max-w-[min(100%,10rem)] items-center min-[390px]:h-[50px] min-[390px]:max-w-[min(100%,11.5rem)] min-[412px]:h-[52px] min-[412px]:max-w-[min(100%,12.25rem)] sm:h-[72px] sm:max-w-[18rem] md:h-[88px] md:max-w-[22rem] lg:h-[92px] lg:max-w-[23.5rem] xl:h-[108px] xl:max-w-[28rem] 2xl:h-[116px] 2xl:max-w-[30rem]'
      : 'h-[112px] sm:h-[118px] md:h-[124px] lg:h-[118px] xl:h-[124px]'
  const crestImgClass = cx(
    'relative z-10 block origin-top select-none object-contain',
    xmas
      ? 'h-full w-full max-lg:drop-shadow-none lg:drop-shadow-[0_2px_0_rgba(255,255,255,0.65),0_6px_16px_rgba(2,56,22,0.18)]'
      : 'h-full w-auto drop-shadow-[0_3px_10px_rgba(0,0,0,0.18),0_14px_34px_rgba(0,0,0,0.28),0_28px_56px_rgba(0,0,0,0.14)]'
  )

  return (
    <div className={cx('flex items-center bg-transparent', className)}>
      <m.div
        className="relative shrink-0 overflow-visible bg-transparent"
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 18, mass: 0.7, delay: 0.05 }}
      >
        <div
          className={cx('relative inline-block bg-transparent', crestSize, crestShift)}
          data-crest-lockup={waveEnabled ? 'waving' : 'static'}
        >
          {waveEnabled ? (
            <WavingCrestLogo
              alt="GolfSol Ireland"
              width={intrinsic.width}
              height={intrinsic.height}
              sizes={GOLFSOL_BRAND_LOGO_HEADER_SIZES}
              className={crestImgClass}
            />
          ) : (
            <BrandLogoPicture
              alt="GolfSol Ireland"
              christmasVariant="compact"
              width={intrinsic.width}
              height={intrinsic.height}
              sizes={GOLFSOL_BRAND_LOGO_HEADER_SIZES}
              decoding="async"
              fetchPriority="high"
              className={crestImgClass}
            />
          )}
        </div>
        {/* Skip gold shimmer plate behind Christmas wordmark — reads as a faint gold box on mobile. */}
        {!xmas ? (
          <m.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{ mixBlendMode: 'screen' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.6, times: [0, 0.15, 0.85, 1], delay: 0.6 }}
          >
            <m.div
              className="absolute inset-y-0 w-[55%] -skew-x-[20deg]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(217,190,122,0.0) 25%, rgba(217,190,122,0.85) 50%, rgba(217,190,122,0.0) 75%, transparent 100%)'
              }}
              initial={{ x: '-120%' }}
              animate={{ x: '220%' }}
              transition={{ duration: 1.2, ease: 'easeInOut', delay: 0.7 }}
            />
          </m.div>
        ) : null}
      </m.div>
    </div>
  )
}
