import type { KeyboardEvent, ReactNode } from 'react'
import { ArrowRight } from 'lucide-react'
import { cx } from '../lib/utils'

type PortalClickableCardProps = {
  readonly id?: string
  readonly eyebrow: string
  readonly children: ReactNode
  readonly onActivate: () => void
  readonly viewLabel?: string
  readonly disabled?: boolean
  readonly className?: string
}

/**
 * Overview / portal summary card — entire surface navigates with hover, focus, and View affordance.
 */
export function PortalClickableCard({
  id,
  eyebrow,
  children,
  onActivate,
  viewLabel = 'View',
  disabled = false,
  className
}: PortalClickableCardProps) {
  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onActivate()
    }
  }

  return (
    <div
      className={cx(
        'group relative rounded-2xl border border-forest-100 bg-white px-5 py-5 shadow-soft transition',
        !disabled &&
          'cursor-pointer hover:border-fairway-700/35 hover:shadow-[0_12px_32px_rgba(6,59,42,0.08)] focus-within:border-fairway-700/45 focus-within:ring-2 focus-within:ring-fairway-600/25',
        disabled && 'opacity-90',
        className
      )}
      id={id}
      onClick={() => {
        if (!disabled) onActivate()
      }}
      onKeyDown={handleKey}
      role="button"
      tabIndex={disabled ? -1 : 0}
    >
      <CardEyebrowRow disabled={disabled} eyebrow={eyebrow} viewLabel={viewLabel} />
      <div className="mt-3">{children}</div>
    </div>
  )
}

function CardEyebrowRow({
  eyebrow,
  viewLabel,
  disabled
}: {
  readonly eyebrow: string
  readonly viewLabel: string
  readonly disabled: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <p className="font-ge text-xs font-extrabold uppercase tracking-[0.16em] text-brand-600">{eyebrow}</p>
      {!disabled ? (
        <span className="inline-flex shrink-0 items-center gap-1 font-ge text-xs font-semibold text-fairway-800 transition group-hover:gap-1.5">
          {viewLabel}
          <ArrowRight
            aria-hidden
            className="h-3.5 w-3.5 transition group-hover:translate-x-0.5"
          />
        </span>
      ) : null}
    </div>
  )
}