import { NEARBY_HOTELS, type NearbyHotel } from '../data/coastal-golf-data'
import { HOTELS_SPAIN_MAP_COORDS } from '../data/hotels-spain-map-coords'
import { hotelsSpain } from '../pages/golf-experience/data/hotels'
import { normalizePlaceNameKey, preferAccentedPlaceName } from './normalize-place-name'

export type MapHotelPin = NearbyHotel & { readonly id: string }

function hotelRichness(hotel: NearbyHotel): number {
  let score = 0
  if (hotel.stars) score += hotel.stars
  if (hotel.rating) score += hotel.rating
  if (hotel.dist?.trim()) score += 1
  if (Number.isFinite(hotel.lat) && Number.isFinite(hotel.lng)) score += 2
  return score
}

function upsertHotel(
  byKey: Map<string, { hotel: NearbyHotel; score: number }>,
  hotel: NearbyHotel
) {
  const key = normalizePlaceNameKey(hotel.name)
  if (!key) return
  const score = hotelRichness(hotel)
  const existing = byKey.get(key)
  if (!existing || score > existing.score) {
    byKey.set(key, {
      hotel: existing
        ? { ...hotel, name: preferAccentedPlaceName(hotel.name, existing.hotel.name) }
        : hotel,
      score
    })
    return
  }
  if (score === existing.score) {
    byKey.set(key, {
      hotel: { ...existing.hotel, name: preferAccentedPlaceName(existing.hotel.name, hotel.name) },
      score: existing.score
    })
  }
}

/**
 * Deduplicate map hotels by normalised name for trip/golf maps.
 * Pool = course-vicinity `NEARBY_HOTELS` + verified `hotelsSpain` coordinates.
 */
export function getUniqueMapHotels(): readonly MapHotelPin[] {
  const byKey = new Map<string, { hotel: NearbyHotel; score: number }>()
  for (const list of Object.values(NEARBY_HOTELS)) {
    for (const hotel of list) {
      upsertHotel(byKey, hotel)
    }
  }

  // Marketing accommodation cards with verified lat/lng (see hotels-spain-map-coords.ts).
  for (const hotel of hotelsSpain) {
    if (!Number.isFinite(hotel.lat) || !Number.isFinite(hotel.lng)) continue
    upsertHotel(byKey, {
      name: hotel.name,
      stars: hotel.stars,
      // Guest rating not stored on marketing cards — omit inventing one.
      rating: 0,
      dist: '',
      lat: hotel.lat as number,
      lng: hotel.lng as number
    })
  }

  // Safety: also accept coords table entries if a card ever loses lat/lng wiring.
  for (const entry of HOTELS_SPAIN_MAP_COORDS) {
    upsertHotel(byKey, {
      name: entry.name,
      stars: entry.stars,
      rating: 0,
      dist: '',
      lat: entry.lat,
      lng: entry.lng
    })
  }

  return [...byKey.entries()]
    .map(([key, { hotel }]) => ({
      ...hotel,
      id: `hotel-${key.replace(/\s+/g, '-')}`
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

export const MALAGA_AIRPORT_PIN = {
  id: 'agp',
  name: 'Málaga Airport (AGP)',
  lat: 36.6752,
  lng: -4.4988
} as const
