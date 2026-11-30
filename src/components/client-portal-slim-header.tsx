import { BrandLogoPicture } from './brand-logo-picture'
import { GOLFSOL_BRAND_LOGO_INTRINSIC } from '../lib/brand-logo-assets'
import { cx } from '../lib/utils'

type ClientPortalSlimHeaderProps = {
  readonly firstName: string
  readonly bookingRef: string | null
  readonly tripDatesLine: string | null
  readonly className?: string
}

/**
 * Slim branded header for the client trip desk — replaces the full-bleed portal hero.
 * Logo + greeting + booking ref / trip dates on one calm row.
 */
export function ClientPortalSlimHeader(props: ClientPortalSlimHeaderProps) {
  const name = props.firstName.trim()
  const ref = props.bookingRef?.trim() ?? ''
  const dates = props.tripDatesLine?.trim() ?? ''
  const metaParts = [ref ? `Ref ${ref}` : null, dates || null].filter(Boolean) as string[]

  return (
    <header
      className={cx(
        'border-b border-forest-100/90 bg-gradient-to-r from-white via-offwhite to-[#f3f8f4]',
        props.className
      )}
    >
      <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 sm:px-8 lg:px-10 xl:px-12">
        <BrandLogoPicture
          alt="Golf Sol Ireland"
          className="h-11 w-auto object-contain sm:h-12"
          height={GOLFSOL_BRAND_LOGO_INTRINSIC.height}
          width={GOLFSOL_BRAND_LOGO_INTRINSIC.width}
        />
        <div className="min-w-0 flex-1">
          <p className="font-ge text-[0.65rem] font-extrabold uppercase tracking-[0.18em] text-brand-600">
            Your trip desk
          </p>
          <h1 className="font-display mt-0.5 truncate text-xl font-semibold tracking-tight text-forest-950 sm:text-2xl">
            {name ? <>Hi {name}</> : <>Hi there</>}
          </h1>
          {metaParts.length > 0 ? (
            <p className="mt-1 truncate font-ge text-sm text-forest-700 sm:text-base">
              {metaParts.join(' · ')}
            </p>
          ) : (
            <p className="mt-1 font-ge text-sm text-forest-600">
              Your booking details will show here once your trip is on file.
            </p>
          )}
        </div>
      </div>
    </header>
  )
}
