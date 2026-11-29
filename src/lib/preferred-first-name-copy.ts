import { withPreferredFirstName } from './preferred-first-name'

/** Homepage hero title. */
export function homepageHeroTitle(firstName: string | null): string {
  return withPreferredFirstName(
    firstName,
    (name) => `Our golf holiday bundles just for you, ${name}`,
    'Our golf holiday bundles'
  )
}

/** Homepage bundles teaser eyebrow. */
export function homepageBundlesEyebrow(firstName: string | null): string {
  return withPreferredFirstName(
    firstName,
    (name) => `Bundles for you, ${name}`,
    'Our golf holiday bundles'
  )
}

export function planYourTripHeroTitle(firstName: string | null): string {
  return withPreferredFirstName(firstName, (name) => `Plan your trip, ${name}`, 'Plan your trip')
}

export function bundlesPageHeroTitle(firstName: string | null): string {
  return withPreferredFirstName(
    firstName,
    (name) => `Our golf holiday bundles just for you, ${name}`,
    'Our golf holiday bundles'
  )
}

export function transportHeroLead(firstName: string | null, fallback: string): string {
  return withPreferredFirstName(
    firstName,
    (name) =>
      `${name}, land at Málaga with Irish meet & greet — golf-bag-friendly vans to hotel or course.`,
    fallback
  )
}

export function transportEnquireTitle(firstName: string | null): string {
  return withPreferredFirstName(
    firstName,
    (name) => `Transfers from Málaga Airport for you, ${name}`,
    'Transfers from Málaga Airport'
  )
}

/** Content-page hero titles for key marketing hubs. */
export function contentPageHeroTitle(path: string, fallback: string, firstName: string | null): string {
  const normalised = path.replace(/\/+$/, '') || '/'
  if (normalised === '/golf-courses' || normalised.startsWith('/golf-courses/')) {
    return withPreferredFirstName(firstName, (name) => `Find your course, ${name}`, fallback)
  }
  if (normalised === '/accommodation' || normalised.startsWith('/accommodation/')) {
    return withPreferredFirstName(firstName, (name) => `Find your hotel, ${name}`, fallback)
  }
  if (normalised === '/golf-map') {
    return withPreferredFirstName(firstName, (name) => `Your Costa del Sol golf map, ${name}`, fallback)
  }
  if (normalised === '/quote' || normalised === '/contact') {
    return withPreferredFirstName(firstName, (name) => `Get a quote, ${name}`, fallback)
  }
  return fallback
}

export function enquiryFormTitle(fallback: string, firstName: string | null): string {
  return withPreferredFirstName(firstName, (name) => `${fallback}, ${name}`, fallback)
}

export function briefReceivedSuccessTitle(firstName: string | null): string {
  return withPreferredFirstName(firstName, (name) => `Brief received, ${name}`, 'Brief received, Captain')
}

export function briefReceivedSuccessBody(firstName: string | null, fallback: string): string {
  return withPreferredFirstName(
    firstName,
    (name) => `Thanks, ${name} — our Irish desk will reply with the next clear step for your squad’s trip.`,
    fallback
  )
}
