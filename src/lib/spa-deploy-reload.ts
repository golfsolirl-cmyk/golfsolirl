/**
 * Force a one-time hard reload when the SPA HTML/JS deploy id changes.
 * Helps clients who kept a tab open across a production deploy (no service worker).
 */
const STORAGE_KEY = 'gsol-spa-deploy-id'

export function readSpaDeployId(): string {
  const meta = document.querySelector('meta[name="gsol-deploy-id"]')
  const fromMeta = meta?.getAttribute('content')?.trim()
  if (fromMeta) return fromMeta
  // Vite injects this at build time when available.
  const fromEnv =
    typeof import.meta !== 'undefined' && import.meta.env && typeof import.meta.env.VITE_GSOL_DEPLOY_ID === 'string'
      ? import.meta.env.VITE_GSOL_DEPLOY_ID.trim()
      : ''
  return fromEnv || 'dev'
}

export function maybeHardReloadForNewDeploy(): void {
  if (typeof window === 'undefined') return
  try {
    const current = readSpaDeployId()
    const prev = sessionStorage.getItem(STORAGE_KEY)
    if (prev && prev !== current) {
      sessionStorage.setItem(STORAGE_KEY, current)
      window.location.reload()
      return
    }
    sessionStorage.setItem(STORAGE_KEY, current)
  } catch {
    /* private mode */
  }
}
