import {
  formatJourneySummaryLines,
  JOURNEY_DRIVE_NOTE,
  type JourneyDayView
} from '../../lib/itinerary-builder/journey'
import { cx } from '../../lib/utils'

type ItineraryJourneySummaryProps = {
  readonly days: readonly JourneyDayView[]
  readonly firstName?: string | null
  readonly className?: string
  /** Compact for email/print embeds. */
  readonly compact?: boolean
}

/**
 * Static day-by-day travel list — for print, PDF context, and email-style summaries.
 * No map, no prices.
 */
export function ItineraryJourneySummary({
  days,
  firstName,
  className,
  compact = false
}: ItineraryJourneySummaryProps) {
  const lines = formatJourneySummaryLines(days)
  if (lines.length === 0) return null

  const title = firstName?.trim()
    ? `${firstName.trim()}, your day-by-day travel`
    : 'Your day-by-day travel'

  return (
    <div className={cx('ib-journey-summary', className)}>
      <h3
        className={cx(
          'font-ge font-extrabold text-gs-dark',
          compact ? 'text-base' : 'text-lg'
        )}
      >
        {title}
      </h3>
      <ul className={cx('mt-3 space-y-2', compact ? 'text-sm' : 'text-[0.95rem]')}>
        {lines.map((line) => (
          <li
            key={line}
            className="rounded-xl border border-gs-green/12 bg-white px-3.5 py-2.5 font-ge leading-snug text-gs-dark shadow-[0_4px_14px_rgba(6,59,42,0.04)]"
          >
            {line}
          </li>
        ))}
      </ul>
      <p className="mt-2 font-ge text-[0.75rem] text-ge-gray500">{JOURNEY_DRIVE_NOTE}</p>
    </div>
  )
}
