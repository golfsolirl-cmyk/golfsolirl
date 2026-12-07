/**
 * Server-side Christmas theme flag (emails / PDF chrome).
 * Set GSOL_CHRISTMAS_THEME=false to restore the crest after Christmas.
 */
export function isChristmasThemeEnabledServer() {
  const raw = String(process.env.GSOL_CHRISTMAS_THEME ?? process.env.VITE_GSOL_CHRISTMAS_THEME ?? 'true')
    .trim()
    .toLowerCase()
  return raw !== '0' && raw !== 'false' && raw !== 'off' && raw !== 'no'
}

/** Prefer absolute site URL for email clients. */
export function christmasWordmarkHostedUrl(origin = 'https://www.golfsolirl.com') {
  const base = String(origin).replace(/\/+$/, '')
  return `${base}/images/golfsolirl-wordmark-festive.png`
}
