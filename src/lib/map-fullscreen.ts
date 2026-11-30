/**
 * Site-wide map fullscreen chrome lock.
 *
 * Pseudo-fullscreen (`fixed inset-0` + `--z-fullscreen`) lives inside `#main`,
 * which uses `isolation: isolate; z-index: 0` so Leaflet panes stay under the
 * header. That traps map fullscreen under FABs (z-60) and the cookie bar (z-70).
 * Toggling `html.gsol-map-fullscreen` lifts the map layer and hides floating chrome.
 */

export const MAP_FULLSCREEN_CLASS = 'gsol-map-fullscreen'
export const MAP_FULLSCREEN_HISTORY_STATE = { gsolMapFullscreen: true as const }

let lockCount = 0
let previousOverflow: string | null = null

function rootEl(): HTMLElement {
  return document.documentElement
}

export function isMapFullscreenActive(): boolean {
  return rootEl().classList.contains(MAP_FULLSCREEN_CLASS)
}

/** Enter map fullscreen chrome lock (refcount-safe for nested callers). */
export function acquireMapFullscreenLock() {
  if (typeof document === 'undefined') return
  lockCount += 1
  if (lockCount === 1) {
    previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    rootEl().classList.add(MAP_FULLSCREEN_CLASS)
  }
}

/** Exit map fullscreen chrome lock. */
export function releaseMapFullscreenLock() {
  if (typeof document === 'undefined') return
  lockCount = Math.max(0, lockCount - 1)
  if (lockCount === 0) {
    rootEl().classList.remove(MAP_FULLSCREEN_CLASS)
    if (previousOverflow !== null) {
      document.body.style.overflow = previousOverflow
      previousOverflow = null
    } else {
      document.body.style.overflow = ''
    }
  }
}

/** Force-clear (e.g. HMR / unmount while still locked). */
export function forceReleaseMapFullscreenLock() {
  if (typeof document === 'undefined') return
  lockCount = 0
  rootEl().classList.remove(MAP_FULLSCREEN_CLASS)
  if (previousOverflow !== null) {
    document.body.style.overflow = previousOverflow
    previousOverflow = null
  } else {
    document.body.style.overflow = ''
  }
}

export function supportsElementFullscreen(el: Element | null): boolean {
  if (!el || typeof document === 'undefined') return false
  const anyEl = el as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void
  }
  return typeof el.requestFullscreen === 'function' || typeof anyEl.webkitRequestFullscreen === 'function'
}

export async function requestElementFullscreen(el: HTMLElement): Promise<boolean> {
  try {
    const anyEl = el as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void
    }
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen()
      return true
    }
    if (typeof anyEl.webkitRequestFullscreen === 'function') {
      await anyEl.webkitRequestFullscreen()
      return true
    }
  } catch {
    /* iOS / blocked — fall back to CSS pseudo-fullscreen */
  }
  return false
}

export async function exitElementFullscreen(): Promise<void> {
  const doc = document as Document & {
    webkitExitFullscreen?: () => Promise<void> | void
    webkitFullscreenElement?: Element | null
  }
  const active = document.fullscreenElement ?? doc.webkitFullscreenElement
  if (!active) return
  try {
    if (typeof document.exitFullscreen === 'function') {
      await document.exitFullscreen()
      return
    }
    if (typeof doc.webkitExitFullscreen === 'function') {
      await doc.webkitExitFullscreen()
    }
  } catch {
    /* ignore */
  }
}

export function getFullscreenElement(): Element | null {
  const doc = document as Document & { webkitFullscreenElement?: Element | null }
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null
}
