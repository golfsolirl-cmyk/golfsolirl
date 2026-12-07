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

/**
 * Festive wordmark is extracted from Thomas’s poster (transparent PNG/WebP).
 * SVG paths remain as plain / after-Christmas fallbacks.
 */
export const CHRISTMAS_WORDMARK = {
  /** Plain SVG fallback (no Santa hat) */
  full: '/images/golfsolirl-wordmark.svg',
  compact: '/images/golfsolirl-wordmark-compact.svg',
  mark: '/images/golfsolirl-wordmark-mark.svg',
  /** Poster-extracted festive (with Santa hat) — prefer WebP, PNG fallback */
  fullFestive: '/images/golfsolirl-wordmark-festive.png',
  fullFestiveWebp: '/images/golfsolirl-wordmark-festive.webp',
  compactFestive: '/images/golfsolirl-wordmark-festive-compact.png',
  compactFestiveWebp: '/images/golfsolirl-wordmark-festive-compact.webp',
  /**
   * Footer-only on dark green: white letters + swoosh + Santa hat,
   * with the original full-colour shaded golf ball from the header festive PNG.
   * Padded so the hat isn’t clipped.
   */
  footerOnDark: '/images/golfsolirl-wordmark-festive-footer-on-dark.png',
  footerOnDarkWebp: '/images/golfsolirl-wordmark-festive-footer-on-dark.webp',
  footerOnDarkCompact: '/images/golfsolirl-wordmark-festive-footer-on-dark-compact.png',
  footerOnDarkCompactWebp: '/images/golfsolirl-wordmark-festive-footer-on-dark-compact.webp',
  intrinsicFooterOnDark: { width: 1696, height: 588 },
  /** Full Christmas poster — framed card only, never behind text */
  poster: '/images/golfsolirl-christmas-poster.webp',
  posterJpg: '/images/golfsolirl-christmas-poster.jpg',
  posterMobile: '/images/golfsolirl-christmas-poster-900.webp',
  /** Van-only crop for Christmas hero visual hook */
  van: '/images/golfsolirl-christmas-van.webp',
  vanJpg: '/images/golfsolirl-christmas-van.jpg',
  intrinsicFull: { width: 720, height: 220 },
  intrinsicFullFestive: { width: 1600, height: 480 },
  intrinsicCompact: { width: 560, height: 150 },
  intrinsicCompactFestive: { width: 1200, height: 290 },
  intrinsicMark: { width: 128, height: 128 },
  intrinsicVan: { width: 1678, height: 726 }
} as const

export { STORAGE_KEY as CHRISTMAS_THEME_STORAGE_KEY }
