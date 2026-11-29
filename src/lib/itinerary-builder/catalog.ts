import { COURSES } from '../../data/coastal-golf-data'
import { coursesSpain } from '../../pages/golf-experience/data/courses'
import { hotelsSpain, type GeHotel } from '../../pages/golf-experience/data/hotels'

export type ItineraryCourseOption = {
  readonly id: string
  readonly name: string
  readonly area: string
}

export type ItineraryHotelOption = {
  readonly id: string
  readonly name: string
  readonly area: string
  readonly stars: 3 | 4 | 5
  readonly tagline: string
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Deduped course list from coastal map + marketing cards — names only, no invented facts. */
export function listItineraryCourses(): readonly ItineraryCourseOption[] {
  const byName = new Map<string, ItineraryCourseOption>()

  for (const c of COURSES) {
    byName.set(c.name.toLowerCase(), { id: c.id, name: c.name, area: c.region })
  }
  for (const c of coursesSpain) {
    const key = c.name.toLowerCase()
    if (!byName.has(key)) {
      byName.set(key, { id: slugify(c.name), name: c.name, area: c.area })
    }
  }

  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export function listItineraryHotels(): readonly ItineraryHotelOption[] {
  return hotelsSpain.map((h: GeHotel) => ({
    id: slugify(h.name),
    name: h.name,
    area: h.area,
    stars: h.stars,
    tagline: h.tagline
  }))
}

export function isKnownCourseName(name: string): boolean {
  const n = name.trim().toLowerCase()
  return listItineraryCourses().some((c) => c.name.toLowerCase() === n)
}

export function isKnownHotelName(name: string): boolean {
  const n = name.trim().toLowerCase()
  return listItineraryHotels().some((h) => h.name.toLowerCase() === n)
}
