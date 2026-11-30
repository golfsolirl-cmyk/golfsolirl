const STORAGE_KEY = 'gsol_driver_key'
const COOKIE_NAME = 'gsol_driver_key'
const MAX_AGE_DAYS = 180

const DRIVER_KEY_RE = /^[a-f0-9]{64}$/i

export const isDriverModeToken = (raw: string | null | undefined) =>
  DRIVER_KEY_RE.test(String(raw ?? '').trim())

export const readDriverModeToken = (): string | null => {
  if (typeof window === 'undefined') return null
  try {
    const fromLs = window.localStorage.getItem(STORAGE_KEY)
    if (isDriverModeToken(fromLs)) {
      return String(fromLs).trim().toLowerCase()
    }
  } catch {
    /* private mode */
  }
  const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_NAME}=([^;]*)`))
  const fromCookie = match?.[1] ? decodeURIComponent(match[1]) : ''
  if (isDriverModeToken(fromCookie)) {
    return fromCookie.trim().toLowerCase()
  }
  return null
}

export const persistDriverModeToken = (token: string) => {
  const tok = String(token || '')
    .trim()
    .toLowerCase()
  if (!isDriverModeToken(tok)) return
  try {
    window.localStorage.setItem(STORAGE_KEY, tok)
  } catch {
    /* ignore */
  }
  const maxAge = MAX_AGE_DAYS * 24 * 60 * 60
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(tok)}; path=/; max-age=${maxAge}; SameSite=Lax`
}

/** Capture ?driver= from URL into storage, then strip query for cleaner address bar. */
export const captureDriverModeFromUrl = (): string | null => {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  const fromQuery = params.get('driver')
  if (isDriverModeToken(fromQuery)) {
    persistDriverModeToken(String(fromQuery))
    params.delete('driver')
    const next = `${window.location.pathname}${params.toString() ? `?${params}` : ''}${window.location.hash}`
    window.history.replaceState({}, '', next)
    return String(fromQuery).trim().toLowerCase()
  }
  return readDriverModeToken()
}
