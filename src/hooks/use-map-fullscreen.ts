import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MAP_FULLSCREEN_HISTORY_STATE,
  acquireMapFullscreenLock,
  exitElementFullscreen,
  getFullscreenElement,
  releaseMapFullscreenLock,
  requestElementFullscreen,
  supportsElementFullscreen
} from '../lib/map-fullscreen'

type UseMapFullscreenOptions = {
  /** Prefer native Fullscreen API when the element supports it (skipped on iOS Safari divs). */
  readonly preferNative?: boolean
}

/**
 * CSS pseudo-fullscreen + optional native Fullscreen API for Leaflet map shells.
 * Locks site chrome via `html.gsol-map-fullscreen`, handles Esc + browser back.
 */
export function useMapFullscreen(
  containerRef: { readonly current: HTMLElement | null },
  options: UseMapFullscreenOptions = {}
) {
  const { preferNative = true } = options
  const [fullscreen, setFullscreen] = useState(false)
  const nativeActiveRef = useRef(false)
  const historyPushedRef = useRef(false)
  const fullscreenRef = useRef(false)

  useEffect(() => {
    fullscreenRef.current = fullscreen
  }, [fullscreen])

  const exit = useCallback(() => {
    if (nativeActiveRef.current) {
      nativeActiveRef.current = false
      void exitElementFullscreen()
    }
    setFullscreen(false)
  }, [])

  const enter = useCallback(async () => {
    setFullscreen(true)
    const el = containerRef.current
    if (preferNative && el && supportsElementFullscreen(el)) {
      const ok = await requestElementFullscreen(el)
      nativeActiveRef.current = ok
    }
  }, [containerRef, preferNative])

  const toggle = useCallback(() => {
    if (fullscreenRef.current) {
      exit()
    } else {
      void enter()
    }
  }, [enter, exit])

  // Body / html chrome lock + Escape
  useEffect(() => {
    if (!fullscreen) return
    acquireMapFullscreenLock()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        exit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      releaseMapFullscreenLock()
    }
  }, [fullscreen, exit])

  // Native fullscreenchange → sync React state
  useEffect(() => {
    const onFsChange = () => {
      const active = getFullscreenElement()
      if (!active && nativeActiveRef.current) {
        nativeActiveRef.current = false
        setFullscreen(false)
      }
    }
    document.addEventListener('fullscreenchange', onFsChange)
    document.addEventListener('webkitfullscreenchange', onFsChange as EventListener)
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange)
      document.removeEventListener('webkitfullscreenchange', onFsChange as EventListener)
    }
  }, [])

  // Browser back exits fullscreen (push a soft history entry on enter)
  useEffect(() => {
    if (!fullscreen) {
      if (historyPushedRef.current) {
        historyPushedRef.current = false
        // If we still own the history flag entry, step back without looping.
        const state = window.history.state as { gsolMapFullscreen?: boolean } | null
        if (state?.gsolMapFullscreen) {
          window.history.back()
        }
      }
      return
    }

    if (!historyPushedRef.current) {
      window.history.pushState(MAP_FULLSCREEN_HISTORY_STATE, '')
      historyPushedRef.current = true
    }

    const onPop = () => {
      historyPushedRef.current = false
      if (fullscreenRef.current) {
        if (nativeActiveRef.current) {
          nativeActiveRef.current = false
          void exitElementFullscreen()
        }
        setFullscreen(false)
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [fullscreen])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (fullscreenRef.current) {
        if (nativeActiveRef.current) {
          void exitElementFullscreen()
          nativeActiveRef.current = false
        }
        releaseMapFullscreenLock()
      }
    }
  }, [])

  return {
    fullscreen,
    enter,
    exit,
    toggle,
    setFullscreen
  }
}
