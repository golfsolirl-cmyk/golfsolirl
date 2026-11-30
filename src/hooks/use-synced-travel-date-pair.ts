import { useEffect, useState } from 'react'
import {
  HOMEWARD_ADJUSTED_MESSAGE,
  classifyTravelDatePair,
  reconcileTravelEndDate,
  travelEndMinIso,
  travelStartMinIso
} from '../lib/form-logical-validation'

/**
 * Keeps homeward/return ≥ tee-off/arrival, bumps past start dates to today,
 * and surfaces a short friendly inline message when homeward is adjusted.
 */
export function useSyncedTravelDatePair(
  start: string,
  end: string,
  setStart: (value: string) => void,
  setEnd: (value: string) => void,
  enabled = true
) {
  const [rangeHint, setRangeHint] = useState<string | null>(null)
  const startMin = travelStartMinIso()
  const endMin = travelEndMinIso(start)

  useEffect(() => {
    if (!enabled) return
    const df = start.trim().slice(0, 10)
    const dt = end.trim().slice(0, 10)
    if (df.length === 10 && df < startMin) {
      setStart(startMin)
      return
    }
    if (df.length === 10 && dt.length === 10) {
      const reconciled = reconcileTravelEndDate(df, dt)
      if (reconciled.adjusted && reconciled.end !== dt) {
        setEnd(reconciled.end)
        setRangeHint(reconciled.message ?? HOMEWARD_ADJUSTED_MESSAGE)
      }
    }
  }, [enabled, start, end, startMin, setStart, setEnd])

  const onStartInput = (value: string) => {
    const next = value.slice(0, 10)
    setStart(next)
    const dt = end.trim().slice(0, 10)
    if (next.length === 10 && dt.length === 10) {
      const reconciled = reconcileTravelEndDate(next, dt)
      if (reconciled.adjusted) {
        setEnd(reconciled.end)
        setRangeHint(reconciled.message ?? HOMEWARD_ADJUSTED_MESSAGE)
        return
      }
    }
    setRangeHint(null)
  }

  const onEndInput = (value: string) => {
    setRangeHint(null)
    setEnd(value.slice(0, 10))
  }

  const endFieldError = (() => {
    if (!enabled) return null
    const df = start.trim().slice(0, 10)
    const dt = end.trim().slice(0, 10)
    if (df.length !== 10 || dt.length !== 10) return null
    const classified = classifyTravelDatePair(df, dt)
    return classified.ok ? null : classified.message
  })()

  const startFieldError = (() => {
    if (!enabled) return null
    const df = start.trim().slice(0, 10)
    if (df.length !== 10) return null
    const classified = classifyTravelDatePair(df, end.trim().slice(0, 10) || df)
    if (!classified.ok && /today|past/i.test(classified.message)) return classified.message
    return null
  })()

  const validatePairForSubmit = (): string | null => {
    if (!enabled) return null
    const df = start.trim().slice(0, 10)
    const dt = end.trim().slice(0, 10)
    if (!df && !dt) return null
    if ((df && !dt) || (!df && dt)) {
      return 'Add both travel start and homeward dates, or leave both blank.'
    }
    const classified = classifyTravelDatePair(df, dt)
    return classified.ok ? null : classified.message
  }

  return {
    startMin,
    endMin: endMin || startMin,
    rangeHint,
    startFieldError,
    endFieldError,
    onStartInput,
    onEndInput,
    validatePairForSubmit,
    clearRangeHint: () => setRangeHint(null)
  }
}
