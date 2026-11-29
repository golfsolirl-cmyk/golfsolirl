import { useEffect, useId, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { m, useReducedMotion, AnimatePresence } from 'framer-motion'
import {
  captainHintMessage,
  readCaptainHintSeen,
  writeCaptainHintSeen,
  type CaptainHintFieldId
} from '../lib/captain-field-hints'
import { usePreferredFirstName } from '../hooks/use-preferred-first-name'
import { cx } from '../lib/utils'

const HINT_MS = 4000

/** Module-level: only one captain hint visible across the page at a time. */
let activeHintToken: string | null = null
const listeners = new Set<() => void>()

function claimHint(token: string) {
  activeHintToken = token
  listeners.forEach((fn) => fn())
}

function releaseHint(token: string) {
  if (activeHintToken === token) {
    activeHintToken = null
    listeners.forEach((fn) => fn())
  }
}

type CaptainFieldHintProps = {
  readonly fieldId: CaptainHintFieldId
  /** Override default copy for this field. */
  readonly message?: string
  readonly className?: string
  readonly children: ReactNode
}

/**
 * Wraps a form control. On focus / first interaction, shows a small speech-bubble
 * tip aimed at the golf captain. Once per field per session; never covers the input.
 */
export function CaptainFieldHint({ fieldId, message, className, children }: CaptainFieldHintProps) {
  const reduceMotion = useReducedMotion()
  const { firstName: preferredFirstName } = usePreferredFirstName()
  const reactId = useId()
  const tokenRef = useRef(`hint-${fieldId}-${reactId}`)
  const timerRef = useRef<number | null>(null)
  const [visible, setVisible] = useState(false)
  const [liveText, setLiveText] = useState('')
  const text = message ?? captainHintMessage(fieldId, preferredFirstName)

  useEffect(() => {
    const onChange = () => {
      if (activeHintToken !== tokenRef.current) {
        setVisible(false)
      }
    }
    listeners.add(onChange)
    return () => {
      listeners.delete(onChange)
      if (timerRef.current) window.clearTimeout(timerRef.current)
      releaseHint(tokenRef.current)
    }
  }, [])

  const hide = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setVisible(false)
    setLiveText('')
    releaseHint(tokenRef.current)
  }

  const show = () => {
    if (readCaptainHintSeen(fieldId)) return
    if (activeHintToken && activeHintToken !== tokenRef.current) {
      // Another hint is up — skip this field for now (still mark seen so we don't spam later).
      writeCaptainHintSeen(fieldId)
      return
    }
    writeCaptainHintSeen(fieldId)
    claimHint(tokenRef.current)
    setVisible(true)
    setLiveText(text)
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      hide()
    }, HINT_MS)
  }

  const onFocusCapture = (e: FocusEvent) => {
    const t = e.target
    if (!(t instanceof HTMLElement)) return
    if (!t.matches('input, select, textarea, button')) return
    show()
  }

  return (
    <div
      className={cx('relative', className)}
      data-captain-hint-field={fieldId}
      onFocusCapture={onFocusCapture}
      onBlurCapture={(e) => {
        const next = e.relatedTarget
        if (next instanceof Node && e.currentTarget.contains(next)) return
        hide()
      }}
    >
      {children}
      {/* Sit above the field so overflow-x-hidden cards don’t clip the bubble, and we never cover submit. */}
      <div className="pointer-events-none absolute bottom-[calc(100%-0.15rem)] left-0 right-0 z-[20] mb-1.5 flex justify-start px-0.5">
        <AnimatePresence>
          {visible ? (
            <m.div
              key="bubble"
              role="status"
              aria-live="polite"
              initial={reduceMotion ? false : { opacity: 0, y: 4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 2 }}
              transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' }}
              className="relative max-w-[min(18rem,calc(100vw-2.5rem))] rounded-2xl rounded-bl-md border border-[#d4a843]/55 bg-[#062016] px-3 py-2 shadow-[0_10px_28px_rgba(6,32,22,0.22)]"
            >
              <span
                aria-hidden
                className="absolute -bottom-1.5 left-4 h-3 w-3 rotate-45 border-r border-b border-[#d4a843]/55 bg-[#062016]"
              />
              <p className="relative font-ge text-[0.78rem] font-semibold leading-snug text-[#f4dfa6]">
                {text}
              </p>
            </m.div>
          ) : null}
        </AnimatePresence>
      </div>
      {/* Screen-reader live region kept even when visual bubble is gone mid-fade */}
      <span className="sr-only" aria-live="polite">
        {liveText}
      </span>
    </div>
  )
}
