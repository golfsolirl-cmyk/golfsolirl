import { isChristmasThemeEnabled } from '../lib/christmas-theme'
import { cx } from '../lib/utils'

type ChristmasMerryRibbonProps = {
  readonly className?: string
  readonly compact?: boolean
}

function HollyAccent({ className }: { readonly className?: string }) {
  return (
    <svg aria-hidden className={className} fill="none" height="22" viewBox="0 0 28 24" width="28">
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
 * Festive Merry Christmas banner — red ribbon + script headline like the poster.
 */
export function ChristmasMerryRibbon({ className, compact = false }: ChristmasMerryRibbonProps) {
  if (!isChristmasThemeEnabled()) return null

  return (
    <div
      className={cx(
        'gsol-xmas-merry relative inline-flex max-w-full items-center gap-2.5 text-white',
        'bg-[linear-gradient(135deg,#d13238_0%,#c1272d_42%,#9a1c21_100%)]',
        'shadow-[0_12px_28px_rgba(154,28,33,0.38)]',
        '[clip-path:polygon(0_14%,3.5%_0,96.5%_0,100%_14%,100%_86%,96.5%_100%,3.5%_100%,0_86%)]',
        compact ? 'px-4 py-2 sm:px-5' : 'px-5 py-2.5 sm:px-6 sm:py-3',
        className
      )}
      data-gsol-xmas-merry=""
    >
      <HollyAccent className="shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)]" />
      <p className={cx('min-w-0 leading-tight', compact ? 'pr-1' : 'pr-2')}>
        <span
          className={cx(
            'block font-bold tracking-tight text-white',
            '[font-family:"Dancing_Script",cursive]',
            '[text-shadow:0_1px_0_rgba(0,0,0,0.25),0_0_1px_rgba(255,255,255,0.35)]',
            compact ? 'text-[1.35rem] sm:text-[1.55rem]' : 'text-[1.65rem] sm:text-[2rem]'
          )}
        >
          Merry Christmas
        </span>
        <span
          className={cx(
            'mt-0.5 block font-ge font-bold uppercase tracking-[0.14em] text-[#f0d48a]',
            compact ? 'text-[0.62rem] sm:text-[0.68rem]' : 'text-[0.68rem] sm:text-[0.75rem]'
          )}
        >
          from Golf Sol Ireland
        </span>
      </p>
      <span
        aria-hidden
        className="hidden shrink-0 text-[#f0d48a] sm:inline"
        style={{ fontSize: compact ? '1rem' : '1.15rem' }}
      >
        ❄
      </span>
    </div>
  )
}
