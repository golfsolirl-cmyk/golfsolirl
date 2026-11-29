import { TRIP_PINS_STORAGE_KEY } from './constants'
import { isKnownCourseName, isKnownHotelName } from './catalog'

export type TripPins = {
  readonly courses: string[]
  readonly hotels: string[]
  readonly updatedAt: string
}

const emptyPins = (): TripPins => ({ courses: [], hotels: [], updatedAt: new Date().toISOString() })

function sanitize(pins: TripPins): TripPins {
  return {
    courses: [...new Set(pins.courses.filter((n) => typeof n === 'string' && isKnownCourseName(n)))],
    hotels: [...new Set(pins.hotels.filter((n) => typeof n === 'string' && isKnownHotelName(n)))],
    updatedAt: pins.updatedAt || new Date().toISOString()
  }
}

export function readTripPins(): TripPins {
  if (typeof window === 'undefined') return emptyPins()
  try {
    const raw = window.localStorage.getItem(TRIP_PINS_STORAGE_KEY)
    if (!raw) return emptyPins()
    const parsed = JSON.parse(raw) as Partial<TripPins>
    return sanitize({
      courses: Array.isArray(parsed.courses) ? parsed.courses.filter((x): x is string => typeof x === 'string') : [],
      hotels: Array.isArray(parsed.hotels) ? parsed.hotels.filter((x): x is string => typeof x === 'string') : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString()
    })
  } catch {
    return emptyPins()
  }
}

export function writeTripPins(next: { courses?: string[]; hotels?: string[] }): TripPins {
  const prev = readTripPins()
  const merged = sanitize({
    courses: next.courses ?? prev.courses,
    hotels: next.hotels ?? prev.hotels,
    updatedAt: new Date().toISOString()
  })
  try {
    window.localStorage.setItem(TRIP_PINS_STORAGE_KEY, JSON.stringify(merged))
  } catch {
    /* ignore quota */
  }
  return merged
}

export function togglePinnedCourse(name: string): TripPins {
  const prev = readTripPins()
  const exists = prev.courses.includes(name)
  return writeTripPins({
    courses: exists ? prev.courses.filter((c) => c !== name) : [...prev.courses, name]
  })
}

export function togglePinnedHotel(name: string): TripPins {
  const prev = readTripPins()
  const exists = prev.hotels.includes(name)
  return writeTripPins({
    hotels: exists ? prev.hotels.filter((h) => h !== name) : [...prev.hotels, name]
  })
}

/** Merge URL query course/hotel pins (from find-your-course handoff) with localStorage. */
export function mergePinsFromSearch(search: string): TripPins {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const courses = (params.get('courses') || '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
  const hotelsFromList = (params.get('hotels') || '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
  const hotel = params.get('hotel')?.trim()
  const hotels = hotel ? [...hotelsFromList, hotel] : hotelsFromList
  const stored = readTripPins()
  if (!courses.length && !hotels.length) return stored
  return writeTripPins({
    courses: [...stored.courses, ...courses],
    hotels: [...stored.hotels, ...hotels]
  })
}
