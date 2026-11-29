import type { ItineraryDay } from '../../lib/itinerary-builder/types'
import { cx } from '../../lib/utils'

type DayTimelineProps = {
  readonly days: readonly ItineraryDay[]
  readonly className?: string
}

const KIND_TONE: Record<ItineraryDay['kind'], string> = {
  arrive: 'bg-[#0f4d38] text-[#f4dfa6]',
  golf: 'bg-gs-green text-white',
  rest: 'bg-[#d4a843] text-[#062016]',
  depart: 'bg-forest-900 text-cream',
  mixed: 'bg-[#1a6b4f] text-white'
}

export function DayTimeline({ days, className }: DayTimelineProps) {
  return (
    <ol className={cx('ib-day-timeline space-y-3', className)}>
      {days.map((day) => (
        <li
          key={day.dayIndex}
          className="relative overflow-hidden rounded-2xl border border-gs-green/15 bg-white shadow-[0_10px_28px_rgba(6,59,42,0.06)]"
        >
          <div className="flex flex-col sm:flex-row">
            <div
              className={cx(
                'flex shrink-0 items-center gap-2 px-4 py-3 font-ge sm:w-36 sm:flex-col sm:items-start sm:justify-center sm:py-4',
                KIND_TONE[day.kind]
              )}
            >
              <span className="text-[0.78rem] font-extrabold uppercase tracking-[0.12em]">{day.label}</span>
              <span className="text-[0.9rem] font-bold opacity-90">{day.weekdayHint}</span>
            </div>
            <div className="flex-1 px-4 py-3.5 sm:px-5">
              <p className="font-ge text-[1.02rem] font-semibold leading-snug text-gs-dark">{day.summary}</p>
              {day.courseName ? (
                <p className="mt-1 font-ge text-[0.82rem] text-ge-gray500">Course: {day.courseName}</p>
              ) : null}
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}
