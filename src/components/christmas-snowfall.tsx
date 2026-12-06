import { useReducedMotion } from 'framer-motion'
import { isChristmasThemeEnabled } from '../lib/christmas-theme'

const FLAKES = [
  { left: '6%', delay: '0s', dur: '14s', size: 10, opacity: 0.35 },
  { left: '18%', delay: '2s', dur: '16s', size: 8, opacity: 0.28 },
  { left: '32%', delay: '4s', dur: '13s', size: 12, opacity: 0.32 },
  { left: '48%', delay: '1s', dur: '18s', size: 9, opacity: 0.25 },
  { left: '62%', delay: '3.5s', dur: '15s', size: 11, opacity: 0.3 },
  { left: '78%', delay: '5s', dur: '17s', size: 8, opacity: 0.26 },
  { left: '90%', delay: '2.5s', dur: '14s', size: 10, opacity: 0.28 }
] as const

/**
 * Gentle snowfall overlay — decorative only, pointer-events none.
 * Hidden when Christmas theme is off or reduced motion is preferred.
 */
export function ChristmasSnowfall() {
  const reduce = useReducedMotion()
  if (!isChristmasThemeEnabled() || reduce) return null

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[45] overflow-hidden"
      data-gsol-xmas-snow=""
    >
      <style>{`
        @keyframes gsol-xmas-fall {
          0% { transform: translate3d(0,-12vh,0); opacity: 0; }
          8% { opacity: 1; }
          92% { opacity: 1; }
          100% { transform: translate3d(18px, 110vh, 0); opacity: 0; }
        }
      `}</style>
      {FLAKES.map((f, i) => (
        <span
          className="gsol-xmas-snowflake absolute top-0 text-forest-800/40"
          key={i}
          style={{
            left: f.left,
            fontSize: `${f.size}px`,
            opacity: f.opacity,
            animation: `gsol-xmas-fall ${f.dur} linear ${f.delay} infinite`
          }}
        >
          ❄
        </span>
      ))}
    </div>
  )
}
