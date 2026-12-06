import type { CSSProperties, ImgHTMLAttributes } from 'react'
import { GOLFSOL_BRAND_LOGO, GOLFSOL_BRAND_LOGO_INTRINSIC } from '../lib/brand-logo-assets'
import { CHRISTMAS_WORDMARK, isChristmasThemeEnabled } from '../lib/christmas-theme'
import { useHomepageTestLogo } from '../providers/homepagetest-variant'
import { cx } from '../lib/utils'

const LOGO_SRCSET_WIDTH = `${GOLFSOL_BRAND_LOGO_INTRINSIC.width}w`

export type BrandLogoPictureProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet' | 'sizes'> & {
  readonly alt: string
  /** Footer + legal surfaces always use production crest (`gsirl.png`). */
  readonly ignoreTestVariant?: boolean
  /** Hint for responsive pick (retina-safe). */
  readonly sizes?: string
  /**
   * When Christmas theme is on:
   * - `compact` = header / app chrome (hat + wordmark, no tagline)
   * - `full` = footer / marketing lockup (with tagline)
   * - `mark` = square mark / favicon-like
   */
  readonly christmasVariant?: 'compact' | 'full' | 'mark'
  /** Force crest even during Christmas (rare). */
  readonly forceCrest?: boolean
}

function christmasLogo(variant: 'compact' | 'full' | 'mark') {
  if (variant === 'mark') {
    return { src: CHRISTMAS_WORDMARK.mark, webp: null as string | null, ...CHRISTMAS_WORDMARK.intrinsicMark }
  }
  if (variant === 'full') {
    return {
      src: CHRISTMAS_WORDMARK.fullFestive,
      webp: CHRISTMAS_WORDMARK.fullFestiveWebp,
      ...CHRISTMAS_WORDMARK.intrinsicFullFestive
    }
  }
  return {
    src: CHRISTMAS_WORDMARK.compactFestive,
    webp: CHRISTMAS_WORDMARK.compactFestiveWebp,
    ...CHRISTMAS_WORDMARK.intrinsicCompactFestive
  }
}

/**
 * Header + footer logo — Christmas wordmark when seasonal theme is on; otherwise crest.
 */
export function BrandLogoPicture({
  alt,
  width: widthProp,
  height: heightProp,
  className,
  sizes: sizesProp,
  ignoreTestVariant = false,
  christmasVariant = 'compact',
  forceCrest = false,
  ...imgProps
}: BrandLogoPictureProps) {
  const testLogo = useHomepageTestLogo()
  const useTestLogo = !ignoreTestVariant && testLogo
  const xmas = !forceCrest && !useTestLogo && isChristmasThemeEnabled()

  if (xmas) {
    const logo = christmasLogo(christmasVariant)
    const width = widthProp ?? logo.width
    const height = heightProp ?? logo.height
    return (
      <picture
        className="inline-flex h-full max-h-full max-w-full leading-none [&_img]:h-full [&_img]:w-auto [&_img]:max-w-full"
        data-gsol-logo="christmas-wordmark"
      >
        {logo.webp ? <source srcSet={logo.webp} type="image/webp" /> : null}
        <img
          src={logo.src}
          alt={alt}
          width={width}
          height={height}
          className={cx('block h-full w-auto max-w-full object-contain', className)}
          {...imgProps}
        />
      </picture>
    )
  }

  const logo = useTestLogo ? testLogo : GOLFSOL_BRAND_LOGO
  const width = widthProp ?? (useTestLogo ? testLogo.width : GOLFSOL_BRAND_LOGO_INTRINSIC.width)
  const height = heightProp ?? (useTestLogo ? testLogo.height : GOLFSOL_BRAND_LOGO_INTRINSIC.height)
  const srcSet = `${logo.png} ${LOGO_SRCSET_WIDTH}`
  const sizes = sizesProp ?? `${Math.round(Math.min(Number(width), 360) * 2)}px`

  return (
    <picture className="inline-flex max-w-full leading-none" data-gsol-logo="crest">
      {!useTestLogo ? (
        <source srcSet={`${GOLFSOL_BRAND_LOGO.webp} ${LOGO_SRCSET_WIDTH}`} sizes={sizes} type="image/webp" />
      ) : null}
      <img
        src={logo.png}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt}
        width={width}
        height={height}
        className={cx(className)}
        {...imgProps}
      />
    </picture>
  )
}

/**
 * PNG alpha for the backing plate only — lossy WebP often keeps the ball / flag whites
 * slightly transparent; PNG alpha usually matches the art file used at export.
 */
function crestAlphaMaskStyle(png: string): CSSProperties {
  const mask = `url("${png}")`
  return {
    WebkitMaskImage: mask,
    WebkitMaskSize: 'contain',
    WebkitMaskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center',
    maskImage: mask,
    maskSize: 'contain',
    maskRepeat: 'no-repeat',
    maskPosition: 'center',
    WebkitMaskMode: 'alpha',
    maskMode: 'alpha'
  } as CSSProperties
}

/**
 * Footer-only: optional white plate clipped to crest alpha so soft edges read cleanly on
 * the dark footer. Foreground uses transparent WebP + PNG (not the black-plate master PNG).
 * Christmas: white/cream wordmark asset for dark green footer (header logos unchanged).
 */
export function FooterBrandLogoPicture({
  className,
  alt,
  width: widthProp,
  height: heightProp,
  loading,
  decoding,
  fetchPriority,
  forceCrest = false,
  ..._unused
}: BrandLogoPictureProps) {
  void _unused
  if (isChristmasThemeEnabled() && !forceCrest) {
    const width = widthProp ?? CHRISTMAS_WORDMARK.intrinsicFullFestive.width
    const height = heightProp ?? CHRISTMAS_WORDMARK.intrinsicFullFestive.height
    return (
      <div className="relative inline-flex w-fit max-w-full justify-center [isolation:isolate]">
        <picture className="inline-flex max-w-full leading-none" data-gsol-logo="christmas-wordmark-footer-on-dark">
          {/* SVG first: flat white/cream fills, crisp on dark green (no raster halo). */}
          <source srcSet={CHRISTMAS_WORDMARK.footerOnDarkSvg} type="image/svg+xml" />
          <source srcSet={CHRISTMAS_WORDMARK.footerOnDarkWebp} type="image/webp" />
          <img
            alt={alt}
            className={cx('block h-auto w-auto max-w-full object-contain', className)}
            decoding={decoding}
            fetchPriority={fetchPriority}
            height={height}
            loading={loading}
            src={CHRISTMAS_WORDMARK.footerOnDark}
            width={width}
          />
        </picture>
      </div>
    )
  }

  const props: BrandLogoPictureProps = {
    alt,
    width: widthProp,
    height: heightProp,
    loading,
    decoding,
    fetchPriority,
    forceCrest,
    className
  }

  const testLogo = useHomepageTestLogo()
  const maskPng = testLogo?.png ?? GOLFSOL_BRAND_LOGO.png
  const crestAlphaMaskPng = crestAlphaMaskStyle(maskPng)

  return (
    <div className="relative inline-flex w-fit max-w-full justify-center [isolation:isolate]">
      <div className="relative w-max max-w-full">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0 scale-[1.028] bg-white"
          style={crestAlphaMaskPng}
        />
        <div aria-hidden className="pointer-events-none absolute inset-0 z-0 bg-white" style={crestAlphaMaskPng} />
        <div className="relative z-10 [&>picture]:block [&>picture]:max-w-full [&>picture]:leading-none [&_img]:relative [&_img]:max-w-full [&_img]:mix-blend-normal">
          <BrandLogoPicture {...props} className={cx(className)} ignoreTestVariant />
        </div>
      </div>
    </div>
  )
}
