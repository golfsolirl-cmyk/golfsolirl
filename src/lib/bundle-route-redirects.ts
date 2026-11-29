/**
 * Client-side mirrors of permanent marketing redirects in vercel.json.
 * Keys are normalised paths (no trailing slash).
 *
 * Hub aliases only for package hubs. Keep crawlable SEO landings (3/5/7-night,
 * society, group) as real GeContentPage routes — do not fold those into /bundles.
 */
export const BUNDLE_ROUTE_REDIRECTS: Readonly<Record<string, string>> = {
  '/packages': '/bundles',
  '/package': '/bundles',
  '/golf-packages': '/bundles',
  '/golf-packages/4-night-golf-breaks': '/golf-packages/3-night-golf-breaks',
  '/golf-packages/bespoke-golf-packages': '/contact',
  '/incentive-packages': '/bundles',
  '/accommodation-tiers': '/bundles',
  '/transport': '/services/transport',
  '/airport-transfers': '/transfers/malaga-airport-golf-transfers',
  '/terms-conditions': '/terms-and-conditions',
  '/links-and-information/dress-code-for-golf-in-spain': '/guides/dress-code-costa-del-sol',
  '/links-and-information/travelling-to-spain': '/guides/travelling-to-malaga-agp',
  '/twilight-golf': '/services/twilight-golf',
  '/tee-time-bookings-only': '/services/tee-time-bookings',
  '/contact/golf-holiday-enquiry-form': '/contact',
  '/contact/privacy-policy': '/privacy-policy',
  '/guides/costa-del-sol-golf-map': '/golf-map',
  '/stag': '/society-organisers',
  '/stag-do': '/society-organisers',
  '/stags': '/society-organisers',
  '/stag-dos': '/society-organisers',
  '/golf-sol': '/'
}

export function bundleRedirectForPath(path: string): string | null {
  return BUNDLE_ROUTE_REDIRECTS[path] ?? null
}
