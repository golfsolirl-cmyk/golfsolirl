/**
 * Christmas theme switch for Golf Sol Ireland.
 *
 * Enable (default for this seasonal deploy):
 *   VITE_GSOL_CHRISTMAS_THEME=true   (or unset — defaults ON)
 *
 * Disable after Christmas:
 *   VITE_GSOL_CHRISTMAS_THEME=false
 *   or localStorage.setItem('gsol-christmas-theme', 'off') then reload
 *
 * Server / email HTML uses the same env name without the VITE_ prefix:
 *   GSOL_CHRISTMAS_THEME=false
 */

const STORAGE_KEY = 'gsol-christmas-theme'

function envPrefersChristmas(): boolean {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env
      ? String(import.meta.env.VITE_GSOL_CHRISTMAS_THEME ?? 'true').trim().toLowerCase()
      : 'true'
  return raw !== '0' && raw !== 'false' && raw !== 'off' && raw !== 'no'
}

function storageOverride(): boolean | null {
  if (typeof window === 'undefined') return null
  try {
    const v = window.localStorage.getItem(STORAGE_KEY)?.trim().toLowerCase()
    if (!v) return null
    if (v === 'off' || v === 'false' || v === '0' || v === 'no') return false
    if (v === 'on' || v === 'true' || v === '1' || v === 'yes') return true
  } catch {
    /* ignore */
  }
  return null
}

/** Whether the Christmas restyle is active in the browser. */
export function isChristmasThemeEnabled(): boolean {
  const override = storageOverride()
  if (override !== null) return override
  return envPrefersChristmas()
}

/** Apply / remove `gsol-christmas` on <html>. Call once at boot. */
export function applyChristmasThemeClass(enabled = isChristmasThemeEnabled()): void {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('gsol-christmas', enabled)
  document.documentElement.dataset.gsolTheme = enabled ? 'christmas' : 'default'
}

export const CHRISTMAS_WORDMARK = {
  full: '/images/golfsolirl-wordmark.svg',
  fullFestive: '/images/golfsolirl-wordmark-festive.svg',
  compact: '/images/golfsolirl-wordmark-compact.svg',
  compactFestive: '/images/golfsolirl-wordmark-festive-compact.svg',
  mark: '/images/golfsolirl-wordmark-mark.svg',
  poster: '/images/golfsolirl-christmas-poster.webp',
  posterJpg: '/images/golfsolirl-christmas-poster.jpg',
  posterMobile: '/images/golfsolirl-christmas-poster-900.webp',
  intrinsicFull: { width: 720, height: 220 },
  intrinsicFullFestive: { width: 740, height: 250 },
  intrinsicCompact: { width: 560, height: 150 },
  intrinsicCompactFestive: { width: 580, height: 176 },
  intrinsicMark: { width: 128, height: 128 }
} as const

export { STORAGE_KEY as CHRISTMAS_THEME_STORAGE_KEY }
