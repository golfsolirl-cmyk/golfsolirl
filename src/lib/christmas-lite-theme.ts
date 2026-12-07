/**
 * Light Christmas overlay — keeps live palette, logos, and layout.
 *
 * Enable (default on this preview branch):
 *   VITE_GSOL_CHRISTMAS_LITE=true  (or unset — defaults ON)
 *
 * Disable:
 *   VITE_GSOL_CHRISTMAS_LITE=false
 *   or localStorage.setItem('gsol-christmas-lite', 'off') then reload
 */

const STORAGE_KEY = 'gsol-christmas-lite'
const HTML_CLASS = 'gsol-christmas-lite'

function envPrefersChristmasLite(): boolean {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env
      ? String(import.meta.env.VITE_GSOL_CHRISTMAS_LITE ?? 'true').trim().toLowerCase()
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

/** Whether the light Christmas overlay is active in the browser. */
export function isChristmasLiteEnabled(): boolean {
  const override = storageOverride()
  if (override !== null) return override
  return envPrefersChristmasLite()
}

/** Apply / remove overlay class on <html>. Call once at boot. */
export function applyChristmasLiteClass(enabled = isChristmasLiteEnabled()): void {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle(HTML_CLASS, enabled)
  document.documentElement.dataset.gsolTheme = enabled ? 'christmas-lite' : 'default'
  if (enabled) {
    document.documentElement.style.setProperty('--gsol-christmas-lite-strip-h', '0px')
  } else {
    document.documentElement.style.removeProperty('--gsol-christmas-lite-strip-h')
    document.documentElement.classList.remove('gsol-christmas-lite-strip-visible')
  }
}

/** Keep fixed GeNavbar below the festive strip (strip is fixed at top: 0). */
export function publishChristmasLiteStripHeight(stripEl: HTMLElement | null): void {
  if (typeof document === 'undefined' || !isChristmasLiteEnabled()) return
  const h = stripEl ? Math.ceil(stripEl.getBoundingClientRect().height) : 0
  document.documentElement.style.setProperty('--gsol-christmas-lite-strip-h', `${h}px`)
  document.documentElement.classList.toggle('gsol-christmas-lite-strip-visible', h > 0)
}

export const CHRISTMAS_LITE_ACCENT = '#c1272d'

export { STORAGE_KEY as CHRISTMAS_LITE_STORAGE_KEY, HTML_CLASS as CHRISTMAS_LITE_HTML_CLASS }