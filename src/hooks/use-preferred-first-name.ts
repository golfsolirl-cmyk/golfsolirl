import { useCallback, useEffect, useState } from 'react'
import {
  PREFERRED_FIRST_NAME_CHANGED_EVENT,
  clearPreferredFirstName,
  openPreferredFirstNamePrompt,
  readPreferredFirstName,
  writePreferredFirstName,
  writePreferredFirstNameSkipped
} from '../lib/preferred-first-name'

/**
 * Live preferred first name from localStorage (device-only).
 * Re-renders when the name is saved, cleared, or skipped.
 */
export function usePreferredFirstName() {
  const [firstName, setFirstName] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const sync = () => {
      setFirstName(readPreferredFirstName())
      setReady(true)
    }
    sync()
    window.addEventListener(PREFERRED_FIRST_NAME_CHANGED_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(PREFERRED_FIRST_NAME_CHANGED_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const save = useCallback((raw: string) => writePreferredFirstName(raw), [])
  const clear = useCallback(() => clearPreferredFirstName(), [])
  const skip = useCallback(() => writePreferredFirstNameSkipped(), [])
  const change = useCallback(() => openPreferredFirstNamePrompt(), [])

  return { firstName, ready, save, clear, skip, change }
}
