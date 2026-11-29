/**
 * Curated Costa del Sol hotels — the properties most popular with
 * Irish golf groups travelling to Fuengirola, Torremolinos, Marbella and
 * the wider Sol corridor. All cards link to #enquire so visitors can
 * request a tailored stay-and-play quote per property.
 *
 * Map lat/lng come from verified sources in `hotels-spain-map-coords.ts`
 * (official hotel pages + OSM). No public € prices.
 */

import { HOTELS_SPAIN_MAP_COORDS } from '../../../data/hotels-spain-map-coords'

export interface GeHotel {
  readonly name: string
  readonly area: string
  /** Star rating shown beneath the hotel photo on the card. */
  readonly stars: 3 | 4 | 5
  /** Optional editorial badge for standout properties. */
  readonly badge?: string
  /** Strong green frame on the card (homepage / listings). */
  readonly highlight?: boolean
  /** One-line USP shown beneath the area on the upgraded card. */
  readonly tagline: string
  /** Distance to nearest Costa del Sol golf cluster, shown as a chip. */
  readonly nearestCourse: string
  readonly image: string
  readonly href: string
  /** Verified property coordinates for trip/golf map pins. */
  readonly lat?: number
  readonly lng?: number
}

const coordsByName = new Map(HOTELS_SPAIN_MAP_COORDS.map((c) => [c.name, c]))

function withVerifiedCoords<T extends { readonly name: string; readonly stars: 3 | 4 | 5 }>(
  hotel: T
): T & { readonly lat: number; readonly lng: number } {
  const c = coordsByName.get(hotel.name)
  if (!c) {
    throw new Error(`Missing verified map coords for hotelsSpain entry: ${hotel.name}`)
  }
  if (c.stars !== hotel.stars) {
    throw new Error(`Star mismatch for ${hotel.name}: card=${hotel.stars} coords=${c.stars}`)
  }
  return { ...hotel, lat: c.lat, lng: c.lng }
}

/** Card art — Costa del Sol resort / stay photography (`public/images/hotels/`). Regenerate: `node scripts/generate-hotel-card-images.mjs` */
export const hotelsSpain: readonly GeHotel[] = [
  withVerifiedCoords({
    name: 'Hotel Angela',
    area: 'Fuengirola',
    stars: 4 as const,
    tagline: 'Beachfront 4★ on Paseo Marítimo · adults-friendly buzz',
    nearestCourse: '15 min · Mijas Golf',
    image: '/images/hotels/hotel-angela.webp',
    href: '/contact'
  }),
  withVerifiedCoords({
    name: 'Hotel Yaramar',
    area: 'Fuengirola',
    stars: 4 as const,
    tagline: 'Adults-only seafront retreat with rooftop pool',
    nearestCourse: '15 min · Mijas Golf',
    image: '/images/hotels/hotel-yaramar.webp',
    href: '/contact'
  }),
  withVerifiedCoords({
    name: 'Ilunion Fuengirola',
    area: 'Fuengirola',
    stars: 4 as const,
    tagline: 'Modern 4★ steps from the marina and Sohail castle',
    nearestCourse: '12 min · Santana Golf',
    image: '/images/hotels/hotel-ilunion-fuengirola.webp',
    href: '/contact'
  }),
  withVerifiedCoords({
    name: 'Hotel Riu Costa del Sol',
    area: 'Torremolinos',
    stars: 4 as const,
    tagline: 'All-inclusive favourite right on La Carihuela beach',
    nearestCourse: '8 min · Parador Málaga Golf',
    image: '/images/hotels/hotel-riu-costa-del-sol.webp',
    href: '/contact'
  }),
  withVerifiedCoords({
    name: 'Hotel Don Pablo',
    area: 'Torremolinos',
    stars: 4 as const,
    tagline: 'Iconic palm-fringed pool deck · group rates that work',
    nearestCourse: '10 min · Parador Málaga Golf',
    image: '/images/hotels/hotel-don-pablo.webp',
    href: '/contact'
  }),
  withVerifiedCoords({
    name: 'Sol Timor Apartamentos',
    area: 'Torremolinos',
    stars: 3 as const,
    tagline: 'Apartment-style stays for societies and squads of up to 8',
    nearestCourse: '10 min · Parador Málaga Golf',
    image: '/images/hotels/hotel-sol-timor.webp',
    href: '/contact'
  }),
  withVerifiedCoords({
    name: 'Ocean House Costa del Sol',
    area: 'Torremolinos',
    stars: 4 as const,
    tagline: 'Boutique adults-only on the seafront promenade',
    nearestCourse: '8 min · Parador Málaga Golf',
    image: '/images/hotels/hotel-ocean-house.webp',
    href: '/contact'
  }),
  withVerifiedCoords({
    name: 'Sunset Beach Club',
    area: 'Benalmadena',
    stars: 4 as const,
    badge: 'Highly recommended',
    highlight: true,
    tagline: 'Seafront 4* hotel-apartments with spacious suites for golf groups',
    nearestCourse: '20 min · Torrequebrada Golf',
    image: '/images/hotels/hotel-sunset-beach-club.webp',
    href: 'https://www.sunsetbeachclub.com/en'
  })
] as const satisfies readonly GeHotel[]
