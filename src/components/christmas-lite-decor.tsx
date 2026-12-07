import { useEffect } from 'react'
import { useReducedMotion } from 'framer-motion'
import { DismissCloseButton } from './ui/dismiss-close-button'
import { usePersistedDismiss } from '../hooks/use-persisted-dismiss'
import { useEscapeDismiss } from '../hooks/use-escape-dismiss'
import { DISMISS_STORAGE_KEYS } from '../lib/persisted-dismiss'
import { isChristmasLiteEnabled } from '../lib/christmas-lite-theme'
const HERO_SELECTOR = '.premium-golf-hero, .airport-poster-hero'
const SNOW_MOUNT = '[data-gsol-christmas-lite-snow]'

const HERO_FLAKES = [
  { left: '8%', delay: '0s', dur: '14s', size: 18, opacity: 0.7 },
  { left: '22%', delay: '2.4s', dur: '16s', size: 14, opacity: 0.55 },
  { left: '38%', delay: '1s', dur: '13s', size: 20, opacity: 0.65 },
  { left: '54%', delay: '3.2s', dur: '15s', size: 16, opacity: 0.6 },
  { left: '70%', delay: '0.8s', dur: '14s', size: 22, opacity: 0.72 },
  { left: '86%', delay: '2.8s', dur: '17s', size: 15, opacity: 0.58 }
] as const

function mountHeroSnow(reduceMotion: boolean) {
  const heroes = document.querySelectorAll(HERO_SELECTOR)
  heroes.forEach((hero) => {
    if (!(hero instanceof HTMLElement)) return
    if (hero.querySelector(SNOW_MOUNT)) return

    const layer = document.createElement('div')
    layer.className = 'gsol-christmas-lite-hero-snow'
    layer.setAttribute('data-gsol-christmas-lite-snow', '')

    HERO_FLAKES.forEach((f, i) => {
      const flake = document.createElement('span')
      flake.className = 'gsol-christmas-lite-flake'
      flake.style.left = f.left
      flake.style.opacity = String(f.opacity)
      if (reduceMotion) {
        flake.style.top = `${10 + (i % 4) * 18}%`
      } else {
        flake.style.animation = `gsol-christmas-lite-fall ${f.dur} linear ${f.delay} infinite`
      }
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      icon.setAttribute('aria-hidden', 'true')
      icon.setAttribute('viewBox', '0 0 24 24')
      icon.setAttribute('width', String(f.size))
      icon.setAttribute('height', String(f.size))
      icon.innerHTML =
        '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><path d="M12 2v20M4.5 6.5l15 11M4.5 17.5l15-11"/><path d="M12 6l-2-2m2 2 2-2M12 18l-2 2m2-2 2 2"/></g>'
      flake.appendChild(icon)
      layer.appendChild(flake)
    })

    const golfCopy = hero.querySelector('.premium-golf-hero-copy')
    if (golfCopy) {
      hero.insertBefore(layer, golfCopy)
      return
    }
    const posterSpacer = hero.querySelector('.ge-fixed-header-spacer')
    if (posterSpacer) {
      hero.insertBefore(layer, posterSpacer)
      return
    }
    hero.appendChild(layer)
  })
}

function ChristmasLiteFestiveStrip() {
  const { dismissed, dismiss, ready } = usePersistedDismiss(DISMISS_STORAGE_KEYS.christmasLiteStrip, 'local')
  useEscapeDismiss(dismiss, ready && !dismissed)

  if (!ready || dismissed) return null

  return (
    <div
      className="relative z-[60] bg-forest-900 text-white"
      data-gsol-christmas-lite-strip=""
      role="region"
      aria-label="Seasonal greeting"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
        <p className="min-w-0 flex-1 font-ge text-xs font-semibold leading-snug text-[#f7f4ec] sm:text-sm">
          Merry Christmas from the GolfSol Ireland team 🎄
        </p>
        <DismissCloseButton onClick={dismiss} tone="dark" aria-label="Dismiss Christmas greeting" />
      </div>
    </div>
  )
}

/**
 * Light seasonal overlay: strip, hero-only snow, footer/divider accents via christmas-lite.css.
 */
export function ChristmasLiteDecor() {
  const reduceMotion = Boolean(useReducedMotion())

  useEffect(() => {
    if (!isChristmasLiteEnabled()) return

    const sync = () => mountHeroSnow(reduceMotion)
    sync()

    const root = document.getElementById('root')
    if (!root) return

    const observer = new MutationObserver(() => {
      sync()
    })
    observer.observe(root, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [reduceMotion])

  if (!isChristmasLiteEnabled()) return null

  return <ChristmasLiteFestiveStrip />
}