import { NEARBY_HOTELS, type NearbyHotel } from '../data/coastal-golf-data'

export type MapHotelPin = NearbyHotel & { readonly id: string }

/** Deduplicate nearby hotels by name for the trip map. */
export function getUniqueMapHotels(): readonly MapHotelPin[] {
  const byName = new Map<string, MapHotelPin>()
  for (const list of Object.values(NEARBY_HOTELS)) {
    for (const hotel of list) {
      const key = hotel.name.trim().toLowerCase()
      if (!byName.has(key)) {
        byName.set(key, {
          ...hotel,
          id: `hotel-${key.replace(/[^a-z0-9]+/g, '-')}`
        })
      }
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

export const MALAGA_AIRPORT_PIN = {
  id: 'agp',
  name: 'Málaga Airport (AGP)',
  lat: 36.6752,
  lng: -4.4988
} as const
