import { NEARBY_HOTELS, type NearbyHotel } from '../data/coastal-golf-data'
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

/** Deduplicate nearby hotels by normalised name for the trip map. */
export function getUniqueMapHotels(): readonly MapHotelPin[] {
  const byKey = new Map<string, { hotel: NearbyHotel; score: number }>()
  for (const list of Object.values(NEARBY_HOTELS)) {
    for (const hotel of list) {
      const key = normalizePlaceNameKey(hotel.name)
      if (!key) continue
      const score = hotelRichness(hotel)
      const existing = byKey.get(key)
      if (!existing || score > existing.score) {
        byKey.set(key, {
          hotel: existing
            ? { ...hotel, name: preferAccentedPlaceName(hotel.name, existing.hotel.name) }
            : hotel,
          score
        })
        continue
      }
      if (score === existing.score) {
        byKey.set(key, {
          hotel: { ...existing.hotel, name: preferAccentedPlaceName(existing.hotel.name, hotel.name) },
          score: existing.score
        })
      }
    }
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
