/**
 * Shared SEO canonical / redirect / noindex config for sitemap + prerender.
 * Keep in sync with vercel.json redirects and src/lib/bundle-route-redirects.ts.
 */

export const SITE_BASE = (process.env.SITE_URL || 'https://www.golfsolirl.com').replace(/\/+$/, '')

/** Legacy / alias paths → canonical path (no trailing slash; homepage is ''). */
export const REDIRECT_MAP = {
  '/dashboard/admin': '/admin',
  '/package': '/bundles',
  '/packages': '/bundles',
  '/golf-packages': '/bundles',
  '/golf-packages/4-night-golf-breaks': '/golf-packages/3-night-golf-breaks',
  '/golf-packages/bespoke-golf-packages': '/contact',
  '/incentive-packages': '/bundles',
  '/accommodation-tiers': '/bundles',
  '/golf-sol': '/',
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
  '/index.html': '/'
}

/** App / preview routes — noindex shells; never sitemap. */
export const NOINDEX_PATHS = [
  '/admin',
  '/portal',
  '/login',
  '/logged-out',
  '/pay',
  '/pass',
  '/brand',
  '/driver',
  '/dashboard',
  '/auth/callback',
  '/packages-admin',
  '/package-admin',
  '/email-template-preview',
  '/logo-preview',
  '/logo-capture',
  '/brand-mockup',
  '/brand-logos',
  '/logos',
  '/business-cards',
  '/homepagetest',
  '/cinematic-home',
  '/homepage-v2',
  '/preview',
  '/proposal-template',
  '/package-proposal',
  '/enquiry-pdf-template',
  '/enquiry-record',
  '/proposal-pdf-sample',
  '/unified-pdf-sample',
  '/homepage-client-pdf-sample',
  '/rate-trip',
  '/continue-trip',
  '/404'
]

/** SPA pages that use usePageMeta (not geContentPages maps). */
export const SPA_PAGE_META = {
  '/': {
    metaTitle: 'Costa del Sol Golf Holidays from Ireland | GolfSol Ireland',
    description:
      'Costa del Sol golf holidays for Irish golfers. Handpicked courses, hotels, tee times & Málaga airport transfers. Dublin, Cork, Shannon & Belfast departures.'
  },
  '/bundles': {
    metaTitle: 'Our Golf Holiday Bundles | GolfSol Ireland',
    description:
      'Short breaks, most popular 5-night trips, and full golf weeks — Value, Classic and Premium Costa del Sol packages for Irish golfers.'
  },
  '/services/transport': {
    metaTitle: 'Málaga Airport Golf Transfers | Meet & Greet by Irish Drivers | GolfSol Ireland',
    description:
      'Meet & greet by Irish drivers at Málaga Airport — golf-bag-friendly 8-seater vans and minibuses to Costa del Sol hotels for Irish golf groups.'
  },
  '/plan-your-trip': {
    metaTitle: 'Plan Your Costa del Sol Golf Trip | GolfSol Ireland',
    description:
      'Build a day-by-day golf holiday itinerary — group, courses, hotel, Irish-driver transfers — then send it to our desk.'
  },
  '/leave-a-review': {
    metaTitle: 'Leave us a review | GolfSol Ireland',
    description:
      'Share your GolfSol Ireland trip experience on Tripadvisor, or leave a short testimonial for other Irish golfers.'
  },
  '/trip-map': {
    metaTitle: 'Costa del Sol Trip Map | Courses, Hotels & Málaga Airport | GolfSol Ireland',
    description:
      'Interactive map of Costa del Sol golf courses, hotels with known coordinates, and Málaga Airport — planned for Irish golf groups.'
  },
  '/compare': {
    metaTitle: 'Compare Golf Courses & Hotels | GolfSol Ireland',
    description:
      'Compare two or three Costa del Sol courses or hotels side by side using the attributes we already publish — then add them toward a quote.'
  },
  '/society-organisers': {
    metaTitle: 'Society Organisers Hub | Sample Week, Packing & Competition Night | GolfSol Ireland',
    description:
      'A practical hub for Irish golf society captains — sample week outline, printable packing checklist, competition formats, and Costa del Sol weather averages.'
  },
  '/trip-stories': {
    metaTitle: 'Irish Society Trip Stories | GolfSol Ireland',
    description:
      'Real Irish society trips to the Costa del Sol — hotels, courses, and words from the groups who travelled with us.'
  },
  '/quote': {
    metaTitle: 'Get a Quote | GolfSol Ireland',
    description: 'Request a clear Costa del Sol golf holiday quote from Ireland.'
  },
  '/booking': {
    metaTitle: 'Booking | GolfSol Ireland',
    description: 'Clear Costa del Sol golf holiday booking steps for Irish groups — enquiry to confirmation.'
  }
}

export function canonicalUrlForPath(routePath) {
  const p = routePath === '/' ? '' : routePath.replace(/\/+$/, '')
  return `${SITE_BASE}${p}`
}

export function isRedirectSource(routePath) {
  const p = routePath === '/' ? '/' : routePath.replace(/\/+$/, '') || '/'
  return Object.prototype.hasOwnProperty.call(REDIRECT_MAP, p)
}

/** Secondary form/alias URLs that stay live but should not compete in the sitemap. */
const SITEMAP_SECONDARY = new Set([
  '/contact/give-a-testimonial',
  '/contact/golf-holiday-enquiry-form',
  '/newsletter',
  '/no-obligation-enquiry'
])

export function shouldExcludeFromSitemap(routePath) {
  const p = routePath === '/' ? '/' : routePath.replace(/\/+$/, '') || '/'
  if (isRedirectSource(p)) return true
  if (NOINDEX_PATHS.includes(p)) return true
  if (SITEMAP_SECONDARY.has(p)) return true
  if (p.startsWith('/admin') || p.startsWith('/portal') || p.startsWith('/auth/') || p.startsWith('/documents/')) {
    return true
  }
  return false
}
