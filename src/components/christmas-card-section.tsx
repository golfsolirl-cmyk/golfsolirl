import { CHRISTMAS_WORDMARK, isChristmasThemeEnabled } from '../lib/christmas-theme'
import { cx } from '../lib/utils'

type ChristmasCardSectionProps = {
  readonly className?: string
}

/**
 * Framed Christmas card — full poster as a small image only, never behind text.
 */
export function ChristmasCardSection({ className }: ChristmasCardSectionProps) {
  if (!isChristmasThemeEnabled()) return null

  return (
    <section
      aria-label="Christmas card from Golf Sol Ireland"
      className={cx(
        'relative border-y border-[rgba(11,77,59,0.12)] bg-[linear-gradient(180deg,#ffffff_0%,#f7f4ec_100%)]',
        className
      )}
      data-gsol-xmas-card-section=""
    >
      <div className="mx-auto flex max-w-[720px] flex-col items-center gap-4 px-4 py-8 sm:px-8 sm:py-10">
        <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-800">
          Season’s greetings
        </p>
        <figure className="w-full max-w-[340px] sm:max-w-[380px]">
          <picture>
            <source media="(max-width: 639px)" srcSet={CHRISTMAS_WORDMARK.posterMobile} type="image/webp" />
            <source srcSet={CHRISTMAS_WORDMARK.poster} type="image/webp" />
            <img
              alt="Merry Christmas from GolfSolirl — Christmas card"
              className="h-auto w-full rounded-[1rem] object-contain shadow-[0_16px_36px_rgba(6,32,22,0.18)] ring-1 ring-[rgba(11,77,59,0.12)]"
              decoding="async"
              height={1200}
              loading="lazy"
              src={CHRISTMAS_WORDMARK.posterJpg}
              width={900}
            />
          </picture>
          <figcaption className="mt-3 text-center font-ge text-[0.82rem] text-forest-800">
            Golf Tours on the Costa del Sol
          </figcaption>
        </figure>
      </div>
    </section>
  )
}
