import { Check } from 'lucide-react'
import { cx } from '../../lib/utils'

type ChoiceTileProps = {
  readonly selected: boolean
  readonly label: string
  readonly hint?: string
  readonly onSelect: () => void
  readonly className?: string
  readonly multiline?: boolean
}

/** Big tappable option card for the itinerary builder. */
export function ChoiceTile({ selected, label, hint, onSelect, className, multiline }: ChoiceTileProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cx(
        'group relative flex min-h-[3.5rem] w-full flex-col items-start justify-center rounded-2xl border-2 px-4 py-3 text-left transition-all',
        selected
          ? 'border-gs-green bg-[#e8f2ec] shadow-[0_8px_22px_rgba(6,59,42,0.12)]'
          : 'border-ge-gray200 bg-white hover:border-gs-green/40 hover:bg-[#faf8f4]',
        className
      )}
    >
      <span className="flex w-full items-start gap-2">
        <span
          className={cx(
            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
            selected ? 'border-gs-green bg-gs-green text-white' : 'border-ge-gray300 bg-white text-transparent'
          )}
          aria-hidden
        >
          <Check className="h-3 w-3" strokeWidth={3} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cx(
              'block font-ge text-[0.98rem] font-extrabold tracking-tight text-gs-dark',
              multiline ? 'leading-snug' : 'leading-tight'
            )}
          >
            {label}
          </span>
          {hint ? (
            <span className="mt-0.5 block font-ge text-[0.82rem] leading-snug text-ge-gray500">{hint}</span>
          ) : null}
        </span>
      </span>
    </button>
  )
}
