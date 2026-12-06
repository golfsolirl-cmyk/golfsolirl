import { useReducedMotion } from 'framer-motion'
import { isChristmasThemeEnabled } from '../lib/christmas-theme'

const FLAKES = [
  { left: '4%', delay: '0s', dur: '11s', size: 22, opacity: 0.82 },
  { left: '12%', delay: '1.4s', dur: '13s', size: 16, opacity: 0.68 },
  { left: '22%', delay: '3s', dur: '10s', size: 26, opacity: 0.78 },
  { left: '34%', delay: '0.6s', dur: '14s', size: 18, opacity: 0.62 },
  { left: '46%', delay: '2.2s', dur: '12s', size: 24, opacity: 0.8 },
  { left: '58%', delay: '4s', dur: '11s', size: 17, opacity: 0.7 },
  { left: '68%', delay: '1s', dur: '13s', size: 28, opacity: 0.75 },
  { left: '78%', delay: '2.8s', dur: '12s', size: 19, opacity: 0.66 },
  { left: '88%', delay: '0.3s', dur: '10s', size: 23, opacity: 0.8 },
  { left: '94%', delay: '3.6s', dur: '14s', size: 15, opacity: 0.58 }
] as const

function SnowflakeIcon({ size }: { readonly size: number }) {
  return (
    <svg aria-hidden height={size} viewBox="0 0 24 24" width={size}>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6">
        <path d="M12 2v20M4.5 6.5l15 11M4.5 17.5l15-11" />
        <path d="M12 6l-2-2m2 2 2-2M12 18l-2 2m2-2 2 2" />
        <path d="M7 8.5 5 7.5m2 1-1.5 2M17 8.5l2-1m-2 1 1.5 2" />
        <path d="M7 15.5 5 16.5m2-1-1.5-2M17 15.5l2 1m-2-1 1.5-2" />
      </g>
    </svg>
  )
}

/**
 * Visible but gentle snowfall. Static flakes when reduced motion is preferred.
 */
export function ChristmasSnowfall() {
  const reduce = useReducedMotion()
  if (!isChristmasThemeEnabled()) return null

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[48] overflow-hidden"
      data-gsol-xmas-snow=""
    >
      {!reduce ? (
        <style>{`
          @keyframes gsol-xmas-fall {
            0% { transform: translate3d(0,-8vh,0) rotate(0deg); opacity: 0; }
            10% { opacity: 1; }
            90% { opacity: 1; }
            100% { transform: translate3d(24px, 108vh, 0) rotate(120deg); opacity: 0; }
          }
        `}</style>
      ) : null}
      {FLAKES.map((f, i) => (
        <span
          className="gsol-xmas-snowflake absolute text-[#0b4d3b]/25 drop-shadow-[0_1px_1px_rgba(255,255,255,0.8)]"
          key={i}
          style={{
            left: f.left,
            top: reduce ? `${8 + (i % 5) * 16}%` : 0,
            opacity: f.opacity,
            animation: reduce ? undefined : `gsol-xmas-fall ${f.dur} linear ${f.delay} infinite`
          }}
        >
          <SnowflakeIcon size={f.size} />
        </span>
      ))}
    </div>
  )
}
