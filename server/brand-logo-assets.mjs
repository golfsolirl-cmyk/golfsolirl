import { christmasWordmarkHostedUrl, isChristmasThemeEnabledServer } from './christmas-theme.mjs'

/** Canonical crest — same hosted file as site header/footer (non-Christmas). */
export const GOLFSOL_BRAND_LOGO_SOURCE = '/images/newbf9f08a4-8fac-496b-8181-6f6b680d19c3.png'

/** Prefer www host so email clients resolve the same CDN path as the marketing site. */
const CREST_HOSTED = 'https://www.golfsolirl.com/images/newbf9f08a4-8fac-496b-8181-6f6b680d19c3.png'

export const GOLFSOL_BRAND_LOGO_HOSTED = isChristmasThemeEnabledServer()
  ? christmasWordmarkHostedUrl()
  : CREST_HOSTED

export const GOLFSOL_BRAND_LOGO_SOURCE_FILENAME = isChristmasThemeEnabledServer()
  ? 'golfsolirl-wordmark-festive.svg'
  : 'newbf9f08a4-8fac-496b-8181-6f6b680d19c3.png'
