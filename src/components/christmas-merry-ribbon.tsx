import { isChristmasThemeEnabled } from '../lib/christmas-theme'
import { cx } from '../lib/utils'

type ChristmasMerryRibbonProps = {
  readonly className?: string
  readonly compact?: boolean
}

/** Clear snowflake accent for the Merry ribbon (unmistakably Christmas). */
function SnowflakeAccent({ className }: { readonly className?: string }) {
  return (
    <svg aria-hidden className={className} fill="none" height="20" viewBox="0 0 24 24" width="20">
      <g stroke="#f0d48a" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7">
        <path d="M12 2.5v19M3.8 7.5l16.4 9M3.8 16.5l16.4-9" />
        <path d="M12 6.2 9.8 4M12 6.2l2.2-2.2M12 17.8l-2.2 2.2M12 17.8l2.2 2.2" />
        <path d="M7.2 9.2 5 8M7.2 9.2l-.8 2.4M16.8 9.2 19 8M16.8 9.2l.8 2.4" />
        <path d="M7.2 14.8 5 16M7.2 14.8l-.8-2.4M16.8 14.8 19 16M16.8 14.8l.8-2.4" />
      </g>
      <circle cx="12" cy="12" fill="#ffffff" r="1.6" />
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
      <SnowflakeAccent className="shrink-0" />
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
