import { FormEvent, useEffect, useId, useRef, useState } from 'react'
import { m, useReducedMotion } from 'framer-motion'
import { DismissCloseButton } from './ui/dismiss-close-button'
import { readCookieConsent } from '../lib/cookie-consent'
import {
  OPEN_PREFERRED_FIRST_NAME_PROMPT_EVENT,
  PREFERRED_FIRST_NAME_MAX_LEN,
  clearPreferredFirstNameSkip,
  readPreferredFirstName,
  readPreferredFirstNameSkipped,
  sanitizePreferredFirstName,
  shouldOfferPreferredFirstNamePrompt,
  writePreferredFirstName,
  writePreferredFirstNameSkipped
} from '../lib/preferred-first-name'

function currentPath() {
  return window.location.pathname.replace(/\/+$/, '') || '/'
}

function cookieBannerVisible() {
  const banner = document.querySelector<HTMLElement>('.gsol-cookie-banner')
  if (!banner) return false
  const rect = banner.getBoundingClientRect()
  return rect.width > 8 && rect.height > 8 && rect.bottom > 0 && rect.top < window.innerHeight
}

/**
 * Elegant first-name prompt — bottom sheet on mobile, compact card on desktop.
 * Waits until cookie consent is decided so it never stacks on the cookie banner.
 * Device-only storage; no server / analytics.
 */
export function PreferredFirstNamePrompt() {
  const reduceMotion = useReducedMotion()
  const titleId = useId()
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [path, setPath] = useState(() => (typeof window !== 'undefined' ? currentPath() : '/'))
  const [visible, setVisible] = useState(false)
  const [forcedOpen, setForcedOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const syncPath = () => setPath(currentPath())
    syncPath()
    window.addEventListener('popstate', syncPath)
    return () => window.removeEventListener('popstate', syncPath)
  }, [])

  useEffect(() => {
    const open = () => {
      clearPreferredFirstNameSkip()
      setDraft(readPreferredFirstName() ?? '')
      setError(null)
      setForcedOpen(true)
      setVisible(true)
    }
    window.addEventListener(OPEN_PREFERRED_FIRST_NAME_PROMPT_EVENT, open)
    return () => window.removeEventListener(OPEN_PREFERRED_FIRST_NAME_PROMPT_EVENT, open)
  }, [])

  useEffect(() => {
    if (forcedOpen) return
    if (!shouldOfferPreferredFirstNamePrompt(path)) {
      setVisible(false)
      return
    }
    if (readPreferredFirstName() || readPreferredFirstNameSkipped()) {
      setVisible(false)
      return
    }

    let cancelled = false
    let showTimer: number | undefined
    let pollTimer: number | undefined

    const trySchedule = () => {
      if (cancelled) return
      if (!shouldOfferPreferredFirstNamePrompt(currentPath())) return
      if (readPreferredFirstName() || readPreferredFirstNameSkipped()) return
      if (readCookieConsent() === null || cookieBannerVisible()) {
        pollTimer = window.setTimeout(trySchedule, 400)
        return
      }
      showTimer = window.setTimeout(() => {
        if (cancelled) return
        if (readPreferredFirstName() || readPreferredFirstNameSkipped()) return
        if (cookieBannerVisible()) {
          trySchedule()
          return
        }
        setDraft('')
        setError(null)
        setVisible(true)
      }, 1100)
    }

    trySchedule()
    return () => {
      cancelled = true
      if (showTimer) window.clearTimeout(showTimer)
      if (pollTimer) window.clearTimeout(pollTimer)
    }
  }, [path, forcedOpen])

  useEffect(() => {
    if (!visible) return
    const t = window.setTimeout(() => inputRef.current?.focus(), 280)
    return () => window.clearTimeout(t)
  }, [visible])

  useEffect(() => {
    if (!visible) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        dismissSkip()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dismissSkip closes over stable writers
  }, [visible])

  const dismissSkip = () => {
    writePreferredFirstNameSkipped()
    setForcedOpen(false)
    setVisible(false)
    setDraft('')
    setError(null)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const cleaned = sanitizePreferredFirstName(draft)
    if (!cleaned) {
      setError('Use letters only — spaces, hyphens, or apostrophes are fine.')
      return
    }
    writePreferredFirstName(cleaned)
    setForcedOpen(false)
    setVisible(false)
    setError(null)
  }

  if (!visible) return null

  const motion = reduceMotion ? { opacity: 1, y: 0 } : { opacity: 1, y: 0 }
  const initial = reduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }

  return (
    <m.div
      animate={motion}
      className="gsol-preferred-name-prompt pointer-events-none fixed inset-x-0 bottom-0 z-[90] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:px-0 sm:pb-0"
      data-preferred-name-prompt
      initial={initial}
      transition={{ duration: reduceMotion ? 0 : 0.32, ease: 'easeOut' }}
    >
      <div
        aria-labelledby={titleId}
        className="pointer-events-auto relative mx-auto w-full max-w-[420px] rounded-t-[1.35rem] border border-[#d4a843]/50 bg-[#fffdf8] p-4 pr-12 text-[#062016] shadow-[0_16px_40px_rgba(6,32,22,0.2)] sm:mx-0 sm:rounded-[1.35rem] sm:p-5 sm:pr-12"
        role="dialog"
      >
        <div className="absolute right-1.5 top-1.5 z-10 sm:right-2 sm:top-2">
          <DismissCloseButton aria-label="Skip for now" onClick={dismissSkip} tone="light" />
        </div>

        <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-[#8a6a22]">
          For the captain
        </p>
        <h2 className="mt-1.5 font-ge text-lg font-bold leading-snug sm:text-xl" id={titleId}>
          Captain, what&apos;s your first name?
        </h2>
        <p className="mt-1.5 font-ge text-sm leading-relaxed text-[#3d5248]">
          First name only — optional, stays on this device. Skip any time.
        </p>

        <form className="mt-4 space-y-3" onSubmit={submit}>
          <label className="block" htmlFor={inputId}>
            <span className="sr-only">First name</span>
            <input
              ref={inputRef}
              autoComplete="given-name"
              className="w-full rounded-xl border border-[#0b3123]/18 bg-white px-3.5 py-3 font-ge text-base text-[#062016] outline-none ring-[#d4a843] placeholder:text-[#3d5248]/55 focus:border-[#0b3123]/35 focus:ring-2"
              id={inputId}
              inputMode="text"
              maxLength={PREFERRED_FIRST_NAME_MAX_LEN}
              name="preferredFirstName"
              onChange={(e) => {
                setDraft(e.target.value)
                if (error) setError(null)
              }}
              placeholder="e.g. Thomas"
              type="text"
              value={draft}
            />
          </label>
          {error ? (
            <p className="font-ge text-sm text-[#8a2f2f]" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <button
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border-2 border-[#e9d423] bg-[linear-gradient(180deg,#0fb31c_0%,#089014_45%,#6ea013_100%)] px-4 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.1em] text-white transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e9d423] focus-visible:ring-offset-2"
              type="submit"
            >
              Let&apos;s tee off
            </button>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full px-3 font-ge text-sm font-semibold text-[#3d5248] underline-offset-4 hover:underline"
              onClick={dismissSkip}
              type="button"
            >
              Skip
            </button>
          </div>
        </form>
      </div>
    </m.div>
  )
}
