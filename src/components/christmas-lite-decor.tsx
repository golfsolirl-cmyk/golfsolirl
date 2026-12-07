import { useEffect, useLayoutEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { DismissCloseButton } from './ui/dismiss-close-button'
import { usePersistedDismiss } from '../hooks/use-persisted-dismiss'
import { useEscapeDismiss } from '../hooks/use-escape-dismiss'
import { DISMISS_STORAGE_KEYS } from '../lib/persisted-dismiss'
import { isChristmasLiteEnabled, publishChristmasLiteStripHeight } from '../lib/christmas-lite-theme'

const HERO_SELECTOR = '.premium-golf-hero, .airport-poster-hero'
const SNOW_MOUNT = '[data-gsol-christmas-lite-snow]'
const FOOTER_DECO = '[data-gsol-christmas-lite-footer-deco]'

const HERO_FLAKES_DESKTOP = [
  { left: '4%', delay: '0s', dur: '12s', size: 28, opacity: 0.95 },
  { left: '11%', delay: '1.8s', dur: '14s', size: 22, opacity: 0.88 },
  { left: '18%', delay: '3.1s', dur: '13s', size: 18, opacity: 0.8 },
  { left: '82%', delay: '0.6s', dur: '11s', size: 30, opacity: 0.92 },
  { left: '89%', delay: '2.4s', dur: '15s', size: 24, opacity: 0.9 },
  { left: '94%', delay: '1.1s', dur: '14s', size: 20, opacity: 0.85 },
  { left: '7%', delay: '4s', dur: '16s', size: 26, opacity: 0.86 },
  { left: '86%', delay: '3.6s', dur: '12s', size: 32, opacity: 0.94 },
  { left: '14%', delay: '2.8s', dur: '13s', size: 19, opacity: 0.82 },
  { left: '91%', delay: '4.4s', dur: '11s', size: 25, opacity: 0.88 }
] as const

/** Mobile: outer ~14% gutters only — never over the centre text column */
const HERO_FLAKES_MOBILE = [
  { left: '2%', delay: '0s', dur: '13s', size: 11, opacity: 0.28 },
  { left: '6%', delay: '2.4s', dur: '15s', size: 10, opacity: 0.24 },
  { left: '94%', delay: '0.9s', dur: '12s', size: 11, opacity: 0.3 },
  { left: '98%', delay: '3.5s', dur: '14s', size: 10, opacity: 0.26 }
] as const

function heroSnowMode(): 'mobile' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop'
  return window.matchMedia('(max-width: 640px)').matches ? 'mobile' : 'desktop'
}

function buildSnowLayer(reduceMotion: boolean, mode: 'mobile' | 'desktop') {
  const flakes = mode === 'mobile' ? HERO_FLAKES_MOBILE : HERO_FLAKES_DESKTOP
  const layer = document.createElement('div')
  layer.className = 'gsol-christmas-lite-hero-snow'
  layer.setAttribute('data-gsol-christmas-lite-snow', '')
  layer.setAttribute('data-snow-mode', mode)

  flakes.forEach((f, i) => {
    const flake = document.createElement('span')
    flake.className = 'gsol-christmas-lite-flake'
    flake.style.left = f.left
    flake.style.opacity = String(f.opacity)
    if (reduceMotion) {
      flake.style.top = `${38 + (i % 4) * 11}%`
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
  return layer
}

function insertSnowBeforeCopy(hero: HTMLElement, ...layers: HTMLElement[]) {
  const golfCopy = hero.querySelector('.premium-golf-hero-copy')
  const anchor = golfCopy ?? hero.querySelector('.ge-fixed-header-spacer')
  if (anchor) {
    for (const layer of layers) {
      hero.insertBefore(layer, anchor)
    }
    return
  }
  for (const layer of layers) {
    hero.appendChild(layer)
  }
}

function mountHeroSnow(reduceMotion: boolean) {
  const mode = heroSnowMode()
  const heroes = document.querySelectorAll(HERO_SELECTOR)
  heroes.forEach((hero) => {
    if (!(hero instanceof HTMLElement)) return
    const existing = hero.querySelectorAll(SNOW_MOUNT)
    const tagged = existing[0]?.getAttribute('data-snow-mode')
    if (tagged === mode) return
    existing.forEach((node) => node.remove())

    if (mode === 'mobile') {
      const left = buildSnowLayer(reduceMotion, mode)
      left.classList.add('gsol-christmas-lite-hero-snow--gutter-left')
      const right = buildSnowLayer(reduceMotion, mode)
      right.classList.add('gsol-christmas-lite-hero-snow--gutter-right')
      insertSnowBeforeCopy(hero, left, right)
      return
    }

    const layer = buildSnowLayer(reduceMotion, mode)
    insertSnowBeforeCopy(hero, layer)
  })
}

function mountFooterDeco() {
  document.querySelectorAll('footer.bg-gs-dark').forEach((footer) => {
    if (!(footer instanceof HTMLElement)) return
    if (footer.querySelector(FOOTER_DECO)) return
    const deco = document.createElement('div')
    deco.className = 'gsol-christmas-lite-footer-deco'
    deco.setAttribute('data-gsol-christmas-lite-footer-deco', '')
    deco.setAttribute('aria-hidden', 'true')
    footer.appendChild(deco)
  })
}

function ChristmasLiteFestiveStrip() {
  const stripRef = useRef<HTMLDivElement>(null)
  const { dismissed, dismiss, ready } = usePersistedDismiss(DISMISS_STORAGE_KEYS.christmasLiteStrip, 'local')
  useEscapeDismiss(dismiss, ready && !dismissed)

  useLayoutEffect(() => {
    if (!isChristmasLiteEnabled() || !ready) return
    if (dismissed) {
      publishChristmasLiteStripHeight(null)
      return
    }
    const el = stripRef.current
    if (!el) return
    const publish = () => publishChristmasLiteStripHeight(el)
    publish()
    const ro = new ResizeObserver(publish)
    ro.observe(el)
    window.addEventListener('resize', publish, { passive: true })
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', publish)
      publishChristmasLiteStripHeight(null)
    }
  }, [dismissed, ready])

  if (!ready || dismissed) return null

  return (
    <div
      ref={stripRef}
      className="text-white"
      data-gsol-christmas-lite-strip=""
      role="region"
      aria-label="Seasonal greeting"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
        <p className="min-w-0 flex-1 font-ge text-[0.8rem] font-bold leading-snug sm:text-sm">
          <span aria-hidden className="mr-1.5">
            🎄
          </span>
          Merry Christmas from the GolfSol Ireland team
        </p>
        <DismissCloseButton onClick={dismiss} tone="dark" aria-label="Dismiss Christmas greeting" />
      </div>
    </div>
  )
}

/**
 * Light seasonal overlay: strip, hero-only snow, footer corner flakes; accents in christmas-lite.css.
 */
export function ChristmasLiteDecor() {
  const reduceMotion = Boolean(useReducedMotion())

  useEffect(() => {
    if (!isChristmasLiteEnabled()) return

    let debounce: ReturnType<typeof setTimeout> | undefined
    const sync = () => {
      mountHeroSnow(reduceMotion)
      mountFooterDeco()
    }
    sync()

    const onResize = () => {
      document.querySelectorAll(SNOW_MOUNT).forEach((node) => node.remove())
      sync()
    }
    window.addEventListener('resize', onResize, { passive: true })

    const root = document.getElementById('root')
    if (!root) {
      return () => window.removeEventListener('resize', onResize)
    }

    const observer = new MutationObserver(() => {
      if (debounce) clearTimeout(debounce)
      debounce = setTimeout(sync, 120)
    })
    observer.observe(root, { childList: true, subtree: true })
    return () => {
      if (debounce) clearTimeout(debounce)
      observer.disconnect()
      window.removeEventListener('resize', onResize)
    }
  }, [reduceMotion])

  useEffect(() => {
    if (!isChristmasLiteEnabled()) return
    return () => publishChristmasLiteStripHeight(null)
  }, [])

  if (!isChristmasLiteEnabled()) return null

  return <ChristmasLiteFestiveStrip />
}