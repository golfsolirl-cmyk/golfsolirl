import {
  captainAddress,
  captainPossessive,
  withPreferredFirstName
} from './preferred-first-name'
import type { ItineraryStepId } from './itinerary-builder/types'

/** Homepage hero title. */
export function homepageHeroTitle(firstName: string | null): string {
  return withPreferredFirstName(
    firstName,
    (name) => `Our golf holiday bundles just for you, ${name}`,
    'Our golf holiday bundles'
  )
}

/** Homepage bundles teaser lead (one personalised line — keep eyebrow brand-static). */
export function homepageBundlesLead(firstName: string | null): string {
  return withPreferredFirstName(
    firstName,
    (name) =>
      `${name}, here’s the package and rounds at a glance — Value, Classic and Premium hotels on the full bundles page.`,
    'Package and rounds at a glance. Value, Classic and Premium hotels on the full bundles page.'
  )
}

/** @deprecated Prefer homepageBundlesLead — kept for call sites during cutover. */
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

/** Content-page hero titles for key marketing hubs (one personalised line). */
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

/** Form section titles stay brand-static; personalisation lives in hero / success / address lines. */
export function enquiryFormTitle(fallback: string, _firstName: string | null): string {
  return fallback
}

export function briefReceivedSuccessTitle(firstName: string | null): string {
  const who = captainAddress(firstName)
  return `Brief received, ${who}`
}

export function briefReceivedSuccessBody(firstName: string | null, fallback: string): string {
  return withPreferredFirstName(
    firstName,
    (name) => `Thanks, ${name} — our Irish desk will reply with the next clear step for your squad’s trip.`,
    fallback
  )
}

/** Direct-address itinerary step titles (Captain → stored first name). */
export function itineraryStepTitle(
  stepId: ItineraryStepId,
  fallbackTitle: string,
  firstName: string | null
): string {
  const who = captainAddress(firstName)
  if (stepId === 'trip') return `${who} — who’s in the squad?`
  if (stepId === 'extras') return `Any extras, ${who}?`
  if (stepId === 'details') return `${captainPossessive(firstName)} details`
  return fallbackTitle
}

export function quoteDeskEyebrow(firstName: string | null, fallback = 'Captain’s quote desk'): string {
  if (!firstName) return fallback
  return `${captainPossessive(firstName)} quote desk`
}

export function transferDeskEyebrow(firstName: string | null, fallback = 'Captain’s transfer desk'): string {
  if (!firstName) return fallback
  return `${captainPossessive(firstName)} transfer desk`
}

export function weatherCardTitle(
  firstName: string | null,
  mode: 'typical' | 'forecast',
  locationLabel: string
): string {
  const who = captainAddress(firstName)
  return mode === 'typical'
    ? `${who}, typical conditions for your week in ${locationLabel}`
    : `${who}, here's the forecast for your week in ${locationLabel}`
}
