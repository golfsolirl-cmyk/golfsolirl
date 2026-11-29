import { ITINERARY_STEPS, PROGRESS_STEP_IDS } from '../../lib/itinerary-builder/constants'
import type { ItineraryStepId } from '../../lib/itinerary-builder/types'
import { cx } from '../../lib/utils'

type ProgressBarProps = {
  readonly stepId: ItineraryStepId
  readonly onJump?: (id: ItineraryStepId) => void
}

export function ItineraryProgressBar({ stepId, onJump }: ProgressBarProps) {
  const progressIndex =
    stepId === 'details'
      ? PROGRESS_STEP_IDS.length
      : Math.max(0, PROGRESS_STEP_IDS.indexOf(stepId as (typeof PROGRESS_STEP_IDS)[number]))
  const pct = Math.round(((progressIndex + (stepId === 'details' ? 0 : 1)) / PROGRESS_STEP_IDS.length) * 100)

  return (
    <div className="ib-progress print:hidden">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.14em] text-gs-green">
          Plan your trip
        </p>
        <p className="font-ge text-[0.72rem] font-semibold text-ge-gray500">{pct}% · captain’s brief</p>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-[#e4ddd0]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Trip planner progress"
      >
        <div
          className="h-full rounded-full bg-[linear-gradient(90deg,#0f4d38_0%,#1a6b4f_55%,#d4a843_100%)] transition-[width] duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
      <ol className="mt-3 flex flex-wrap gap-x-1.5 gap-y-1.5 sm:gap-x-2">
        {PROGRESS_STEP_IDS.map((id, index) => {
          const meta = ITINERARY_STEPS.find((s) => s.id === id)!
          const done = index < progressIndex || (stepId === 'details' && index < PROGRESS_STEP_IDS.length)
          const active = id === stepId || (stepId === 'details' && index === PROGRESS_STEP_IDS.length - 1 && id === 'glance')
          return (
            <li key={id}>
              <button
                type="button"
                disabled={!onJump || (!done && !active)}
                onClick={() => onJump?.(id)}
                className={cx(
                  'rounded-full px-2.5 py-1 font-ge text-[0.68rem] font-bold tracking-wide transition-colors sm:text-[0.72rem]',
                  active
                    ? 'bg-gs-green text-white'
                    : done
                      ? 'bg-[#e8f2ec] text-gs-green'
                      : 'bg-transparent text-ge-gray400'
                )}
              >
                {meta.progressLabel}
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
