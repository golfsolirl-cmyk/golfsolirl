import { useId } from 'react'
import { useReducedMotion } from 'framer-motion'
import { cx } from '../lib/utils'

type WavingLogoFlagsProps = {
  readonly className?: string
}

/**
 * Overlay SVG Irish + Spanish flags on the crest logo, with a gentle wind wave.
 * Positioned as % of the logo box so they track sticky header sizes.
 * Static when prefers-reduced-motion.
 */
export function WavingLogoFlags({ className }: WavingLogoFlagsProps) {
  const reduceMotion = useReducedMotion()
  const uid = useId().replace(/:/g, '')
  const ieFilter = `gsol-flag-wave-ie-${uid}`
  const esFilter = `gsol-flag-wave-es-${uid}`

  return (
    <div
      aria-hidden
      className={cx('pointer-events-none absolute inset-0 z-[12] overflow-visible', className)}
      data-waving-logo-flags
    >
      <svg className="absolute h-0 w-0" aria-hidden focusable="false">
        <defs>
          <filter id={ieFilter} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.018 0.06"
              numOctaves="2"
              seed="3"
              result="noise"
            >
              {reduceMotion ? null : (
                <animate
                  attributeName="baseFrequency"
                  dur="5.5s"
                  values="0.016 0.05;0.022 0.08;0.016 0.05"
                  repeatCount="indefinite"
                />
              )}
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale={reduceMotion ? 0 : 4.5} xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id={esFilter} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.02 0.055"
              numOctaves="2"
              seed="7"
              result="noise"
            >
              {reduceMotion ? null : (
                <animate
                  attributeName="baseFrequency"
                  dur="6.2s"
                  values="0.018 0.048;0.024 0.075;0.018 0.048"
                  repeatCount="indefinite"
                />
              )}
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale={reduceMotion ? 0 : 4.2} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {/* Irish tricolour — hoist toward crest centre, flies left/outward */}
      <div
        className={cx(
          'absolute origin-[100%_55%]',
          reduceMotion ? '' : 'gsol-flag-sway-ie'
        )}
        style={{
          left: '24.5%',
          top: '8.2%',
          width: '18.5%',
          height: '13.8%',
          transform: 'rotate(-16deg)'
        }}
      >
        <svg viewBox="0 0 90 54" className="h-full w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]" filter={`url(#${ieFilter})`}>
          <rect x="1" y="1" width="88" height="52" rx="1.5" fill="#169B62" />
          <rect x="30.5" y="1" width="29" height="52" fill="#FFFFFF" />
          <rect x="59.5" y="1" width="29.5" height="52" rx="0" fill="#FF883E" />
          <rect x="1" y="1" width="88" height="52" rx="1.5" fill="none" stroke="#d4a843" strokeWidth="1.4" />
        </svg>
      </div>

      {/* Spanish flag — hoist toward centre, flies right/outward */}
      <div
        className={cx(
          'absolute origin-[0%_55%]',
          reduceMotion ? '' : 'gsol-flag-sway-es'
        )}
        style={{
          left: '57%',
          top: '8%',
          width: '18.5%',
          height: '13.8%',
          transform: 'rotate(16deg)'
        }}
      >
        <svg viewBox="0 0 90 54" className="h-full w-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]" filter={`url(#${esFilter})`}>
          <rect x="1" y="1" width="88" height="52" rx="1.5" fill="#C60B1E" />
          <rect x="1" y="14" width="88" height="26" fill="#FFC400" />
          {/* Simplified arms disc — decorative, not official detail */}
          <circle cx="28" cy="27" r="7.5" fill="#AD1519" opacity="0.85" />
          <circle cx="28" cy="27" r="4.2" fill="#FFC400" />
          <rect x="1" y="1" width="88" height="52" rx="1.5" fill="none" stroke="#d4a843" strokeWidth="1.4" />
        </svg>
      </div>
    </div>
  )
}
