import { useEffect, useState } from 'react'
import { Flag, X } from 'lucide-react'
import { m, useReducedMotion } from 'framer-motion'
import { usePersistedDismiss } from '../hooks/use-persisted-dismiss'
import { isPublicMarketingPath } from '../lib/is-public-marketing-path'
import { getStickyHeaderOffsetPx } from '../lib/scroll-to-form-target'
import { cx } from '../lib/utils'

import { DISMISS_STORAGE_KEYS } from '../lib/persisted-dismiss'

const DISMISS_KEY = DISMISS_STORAGE_KEYS.captainPlannerCta
const PLANNER_SELECTORS = '#plan-your-trip, #plan-trip, #plan-your-trip-home, #itinerary-step-the-trip'
const TRIP_STEP_HASH = 'itinerary-step-the-trip'

function cookieBannerOpen() {
  const banner = document.querySelector<HTMLElement>('.gsol-cookie-banner')
  if (!banner) return false
  const rect = banner.getBoundingClientRect()
  return rect.width > 8 && rect.height > 8 && rect.bottom > 0 && rect.top < window.innerHeight
}

function preferredNamePromptOpen() {
  const prompt = document.querySelector<HTMLElement>('.gsol-preferred-name-prompt')
  if (!prompt) return false
  const rect = prompt.getBoundingClientRect()
  return rect.width > 8 && rect.height > 8 && rect.bottom > 0 && rect.top < window.innerHeight
}

function whatsappFabOpen() {
  const fab = document.querySelector<HTMLElement>('[data-floating-whatsapp]')
  if (!fab) return false
  const rect = fab.getBoundingClientRect()
  return rect.width > 8 && rect.height > 8
}

function plannerInView() {
  for (const sel of PLANNER_SELECTORS.split(', ')) {
    const el = document.querySelector<HTMLElement>(sel)
    if (!el) continue
    const rect = el.getBoundingClientRect()
    const vh = window.innerHeight || 800
    if (rect.top < vh * 0.72 && rect.bottom > vh * 0.12) return true
  }
  return false
}

function currentPath() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  return path
}

function scrollToTripStepHeading() {
  const el =
    document.getElementById(TRIP_STEP_HASH) ||
    document.querySelector<HTMLElement>('[data-itinerary-step-heading="the-trip"]') ||
    document.querySelector<HTMLElement>('#plan-your-trip')
  if (!el) return false
  const top = el.getBoundingClientRect().top + window.scrollY - getStickyHeaderOffsetPx()
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  const heading = el.querySelector<HTMLElement>('h2') || el
  window.setTimeout(() => {
    try {
      heading.focus({ preventScroll: true })
    } catch {
      heading.focus?.()
    }
  }, 320)
  return true
}

/**
 * Floating “golf captain” CTA → itinerary planner first step (“The trip”).
 * Appears after scrolling ~45% of the first viewport on public marketing pages.
 */
export function FloatingCaptainPlannerCta() {
  const reduceMotion = useReducedMotion()
  const { dismissed, dismiss, ready: dismissReady } = usePersistedDismiss(DISMISS_KEY, 'session')
  const [path, setPath] = useState(() => (typeof window !== 'undefined' ? currentPath() : '/'))
  const [pastHero, setPastHero] = useState(false)
  const [hideForPlanner, setHideForPlanner] = useState(false)
  const [bottom, setBottom] = useState(20)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const syncPath = () => setPath(currentPath())
    syncPath()
    window.addEventListener('popstate', syncPath)
    return () => window.removeEventListener('popstate', syncPath)
  }, [])

  useEffect(() => {
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const scrollY = window.scrollY || window.pageYOffset || 0
        const vh = window.innerHeight || 800
        setPastHero(scrollY > vh * 0.45)
        setHideForPlanner(plannerInView() || path === '/plan-your-trip')

        const mobile = window.innerWidth < 768
        const cookieLift = cookieBannerOpen() ? (mobile ? 88 : 72) : 0
        const nameLift =
          !cookieLift && preferredNamePromptOpen() ? (mobile ? 160 : 0) : 0
        const waLift = mobile && whatsappFabOpen() && (cookieBannerOpen() || preferredNamePromptOpen()) ? 8 : 0
        setBottom(Math.max(16, 16 + cookieLift + nameLift + waLift))
        setReady(true)
      })
    }

    measure()
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    const root = document.getElementById('root') ?? document.body
    const mo = new MutationObserver(() => measure())
    mo.observe(root, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      mo.disconnect()
    }
  }, [path])

  const allowed = isPublicMarketingPath(path)
  const show =
    dismissReady &&
    ready &&
    allowed &&
    !dismissed &&
    pastHero &&
    !hideForPlanner &&
    path !== '/plan-your-trip'

  if (!show) return null

  const goToPlanner = () => {
    if (path === '/' || path === '') {
      scrollToTripStepHeading()
      return
    }
    window.location.assign(`/plan-your-trip#${TRIP_STEP_HASH}`)
  }

  return (
    <div
      data-captain-planner-cta
      className="pointer-events-none fixed left-3 z-[60] print:hidden md:left-4"
      style={{ bottom: `max(${bottom}px, env(safe-area-inset-bottom))` }}
    >
      <m.div
        initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-auto relative max-w-[min(17.5rem,calc(100vw-5.5rem))]"
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="absolute -right-1.5 -top-1.5 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#0b3123]/25 bg-[#fffdf8] text-[#062016] shadow-sm transition hover:bg-[#f3ecda] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a843]"
        >
          <X className="h-4 w-4" strokeWidth={2.5} aria-hidden />
        </button>
        <button
          type="button"
          onClick={goToPlanner}
          data-gsol-captain-cta=""
          className={cx(
            'group flex w-full items-start gap-2.5 rounded-2xl border border-[#d4a843]/60',
            'bg-gradient-to-br from-[#0b4d3b] via-[#0a4535] to-[#003814]',
            'px-3.5 py-3 text-left shadow-[0_14px_36px_rgba(11,77,59,0.35)]',
            'transition hover:border-[#f4dfa6]/80 hover:shadow-[0_18px_40px_rgba(11,77,59,0.42)]',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a843] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent'
          )}
        >
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#d4a843]/20 text-[#f4dfa6] ring-1 ring-[#d4a843]/45">
            <Flag className="h-4 w-4" strokeWidth={2.25} aria-hidden />
          </span>
          <span className="min-w-0 pr-5">
            <span className="block font-ge text-[0.62rem] font-extrabold uppercase tracking-[0.14em] text-[#f4dfa6]/90">
              For the captain
            </span>
            <span className="mt-0.5 block font-ge text-[0.92rem] font-bold leading-snug text-white">
              Build the week like a golf captain would
            </span>
          </span>
        </button>
      </m.div>
    </div>
  )
}
