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
 * Calm client desk header — logo, greeting, and one quiet meta line.
 * No hero photos or busy banners.
 */
export function ClientPortalSlimHeader(props: ClientPortalSlimHeaderProps) {
  const name = props.firstName.trim()
  const ref = props.bookingRef?.trim() ?? ''
  const dates = props.tripDatesLine?.trim() ?? ''
  const metaParts = [ref ? `Ref ${ref}` : null, dates || null].filter(Boolean) as string[]

  return (
    <header
      className={cx('border-b border-forest-100/80 bg-white', props.className)}
      data-client-header="calm"
    >
      <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 sm:px-8 lg:px-10 xl:px-12">
        <BrandLogoPicture
          alt="Golf Sol Ireland"
          className="h-10 w-auto object-contain sm:h-11"
          height={GOLFSOL_BRAND_LOGO_INTRINSIC.height}
          width={GOLFSOL_BRAND_LOGO_INTRINSIC.width}
        />
        <div className="min-w-0 flex-1">
          <h1 className="font-display truncate text-xl font-semibold tracking-tight text-forest-950 sm:text-2xl">
            {name ? <>Hello, {name}</> : <>Hello</>}
          </h1>
          {metaParts.length > 0 ? (
            <p className="mt-0.5 truncate font-ge text-sm text-forest-600">{metaParts.join(' · ')}</p>
          ) : (
            <p className="mt-0.5 font-ge text-sm text-forest-500">Your trip desk</p>
          )}
        </div>
      </div>
    </header>
  )
}
