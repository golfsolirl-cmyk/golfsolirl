import { isChristmasThemeEnabled } from '../lib/christmas-theme'
import { cx } from '../lib/utils'

type ChristmasMerryRibbonProps = {
  readonly className?: string
  readonly compact?: boolean
}

/**
 * Small festive greeting — calm typography, no poster copy inventing claims.
 */
export function ChristmasMerryRibbon({ className, compact = false }: ChristmasMerryRibbonProps) {
  if (!isChristmasThemeEnabled()) return null

  return (
    <div
      className={cx(
        'gsol-xmas-merry inline-flex max-w-full items-center gap-2 rounded-full border border-forest-200/80 bg-white/90 px-3 py-1.5 shadow-soft backdrop-blur-sm',
        className
      )}
      data-gsol-xmas-merry=""
    >
      <span aria-hidden className="text-base leading-none text-[#c1272d]">
        ❄
      </span>
      <p
        className={cx(
          'font-ge font-semibold tracking-tight text-forest-950',
          compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
        )}
      >
        <span className="font-[family-name:var(--font-display),'Dancing_Script',cursive] text-[#c1272d]">
          Merry Christmas
        </span>
        <span className="text-forest-700"> from Golf Sol Ireland</span>
      </p>
    </div>
  )
}
