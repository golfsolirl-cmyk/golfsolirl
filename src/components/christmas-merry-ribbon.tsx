import { isChristmasThemeEnabled } from '../lib/christmas-theme'
import { cx } from '../lib/utils'

type ChristmasMerryRibbonProps = {
  readonly className?: string
  readonly compact?: boolean
}

function HollyAccent({ className }: { readonly className?: string }) {
  return (
    <svg aria-hidden className={className} fill="none" height="20" viewBox="0 0 28 24" width="26">
      <path
        d="M8 14c-2.2-1.2-3.8-3.4-3.2-5.2.5-1.5 2.2-1.8 3.4-.8C7.4 6.2 8 4.4 9.6 4c1.4-.3 2.4.8 2.6 2.2.6-1.2 1.8-1.8 3-.9 1.4 1 1.2 2.8.4 4"
        fill="#1e7558"
      />
      <path
        d="M16 14c2.2-1.2 3.8-3.4 3.2-5.2-.5-1.5-2.2-1.8-3.4-.8.8-1.8.2-3.6-1.4-4-1.4-.3-2.4.8-2.6 2.2-.6-1.2-1.8-1.8-3-.9-1.4 1-1.2 2.8-.4 4"
        fill="#136047"
      />
      <circle cx="12" cy="16.5" fill="#c1272d" r="2.2" />
      <circle cx="15.2" cy="15.2" fill="#c1272d" r="2" />
      <circle cx="9.2" cy="15" fill="#a01f24" r="1.8" />
    </svg>
  )
}

/**
 * Festive Merry Christmas banner — in-flow only (never absolute / overlapping).
 */
export function ChristmasMerryRibbon({ className, compact = false }: ChristmasMerryRibbonProps) {
  if (!isChristmasThemeEnabled()) return null

  return (
    <div
      className={cx(
        'gsol-xmas-merry relative z-0 inline-flex max-w-full shrink-0 items-center gap-2 text-white',
        'bg-[linear-gradient(135deg,#d13238_0%,#c1272d_42%,#9a1c21_100%)]',
        'rounded-md shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_10px_22px_rgba(154,28,33,0.32)]',
        compact ? 'px-3.5 py-1.5 sm:px-4 sm:py-2' : 'px-4 py-2 sm:px-5 sm:py-2.5',
        className
      )}
      data-gsol-xmas-merry=""
    >
      <HollyAccent className="shrink-0" />
      <p className="min-w-0 leading-tight">
        <span
          className={cx(
            'block font-bold tracking-tight text-white',
            '[font-family:"Dancing_Script",cursive]',
            '[text-shadow:0_1px_0_rgba(0,0,0,0.25)]',
            compact ? 'text-[1.15rem] sm:text-[1.35rem]' : 'text-[1.35rem] sm:text-[1.65rem]'
          )}
        >
          Merry Christmas
        </span>
        <span
          className={cx(
            'mt-0.5 block font-ge font-bold uppercase tracking-[0.12em] text-[#f0d48a]',
            compact ? 'text-[0.58rem] sm:text-[0.64rem]' : 'text-[0.64rem] sm:text-[0.72rem]'
          )}
        >
          from Golf Sol Ireland
        </span>
      </p>
    </div>
  )
}
