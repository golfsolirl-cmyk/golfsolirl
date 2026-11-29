/**
 * Course ↔ hotel stay-tier matching for map experiences.
 *
 * Public UI never shows € prices. Tiers are labels only.
 *
 * Mapping (documented; derived from existing course.tier + hotel.stars):
 *   CourseTier `value`   → hotel 3★  → label "Value"
 *   CourseTier `premium` → hotel 4★  → label "Premium"
 *   CourseTier `luxury`  → hotel 5★  → label "Luxury"
 *
 * If no hotel matches the exact star tier, fall back to adjacent stars (±1)
 * and label those rows as adjacent. Hotels and courses come only from repo
 * data (`COURSES`, `NEARBY_HOTELS` via `getUniqueMapHotels`); nothing is invented.
 */

import { COURSES, type CoastalCourse, type CourseTier } from '../data/coastal-golf-data'
import { hotelsSpain } from '../pages/golf-experience/data/hotels'
import { haversineKm } from './approx-drive-minutes'
import { getUniqueMapHotels, type MapHotelPin } from './unique-map-hotels'

export type StayTierLabel = 'Value' | 'Premium' | 'Luxury'

export type HotelStars = 3 | 4 | 5

/** Course play tier → hotel star band used for matching. */
export const COURSE_TIER_TO_STARS: Readonly<Record<CourseTier, HotelStars>> = {
  value: 3,
  premium: 4,
  luxury: 5
}

export const STARS_TO_TIER_LABEL: Readonly<Record<HotelStars, StayTierLabel>> = {
  3: 'Value',
  4: 'Premium',
  5: 'Luxury'
}

export const COURSE_TIER_LABEL: Readonly<Record<CourseTier, string>> = {
  value: 'Value',
  premium: 'Premium',
  luxury: 'Luxury'
}

export type HotelMatchKind = 'exact' | 'adjacent'

export interface MatchedHotelRecommendation {
  readonly hotel: MapHotelPin
  /** Straight-line distance from the selected course (km). */
  readonly distanceKm: number
  readonly matchKind: HotelMatchKind
  readonly tierLabel: StayTierLabel
  readonly stars: HotelStars
}

export interface CourseHotelMatchResult {
  readonly targetStars: HotelStars
  readonly targetTierLabel: StayTierLabel
  readonly usedFallback: boolean
  readonly matches: readonly MatchedHotelRecommendation[]
}

function isHotelStars(n: number): n is HotelStars {
  return n === 3 || n === 4 || n === 5
}

/** Adjacent star bands for fallback when the exact tier has zero hotels. */
export function adjacentStars(target: HotelStars): readonly HotelStars[] {
  if (target === 3) return [4]
  if (target === 5) return [4]
  return [3, 5]
}

function roundKm(km: number): number {
  return Math.round(km * 10) / 10
}

/** Human-readable straight-line distance for list rows. */
export function formatHotelDistanceKm(km: number): string {
  if (km < 0.1) return '< 0.1 km'
  return `${roundKm(km)} km`
}

/**
 * Rank hotels for a course by stay-tier match, then nearest-first haversine.
 * Exact star matches win; only when none exist do adjacent-star hotels appear.
 */
export function matchHotelsForCourse(
  course: CoastalCourse,
  hotels: readonly MapHotelPin[] = getUniqueMapHotels()
): CourseHotelMatchResult {
  const targetStars = COURSE_TIER_TO_STARS[course.tier]
  const targetTierLabel = STARS_TO_TIER_LABEL[targetStars]

  const withDistance = hotels
    .filter((h) => Number.isFinite(h.lat) && Number.isFinite(h.lng) && isHotelStars(h.stars))
    .map((hotel) => ({
      hotel,
      distanceKm: roundKm(haversineKm(course.lat, course.lng, hotel.lat, hotel.lng)),
      stars: hotel.stars as HotelStars
    }))

  const exact = withDistance
    .filter((h) => h.stars === targetStars)
    .sort((a, b) => a.distanceKm - b.distanceKm || a.hotel.name.localeCompare(b.hotel.name, 'en'))

  if (exact.length > 0) {
    return {
      targetStars,
      targetTierLabel,
      usedFallback: false,
      matches: exact.map((h) => ({
        hotel: h.hotel,
        distanceKm: h.distanceKm,
        matchKind: 'exact' as const,
        tierLabel: STARS_TO_TIER_LABEL[h.stars],
        stars: h.stars
      }))
    }
  }

  const adj = new Set(adjacentStars(targetStars))
  const fallback = withDistance
    .filter((h) => adj.has(h.stars))
    .sort((a, b) => a.distanceKm - b.distanceKm || a.hotel.name.localeCompare(b.hotel.name, 'en'))

  return {
    targetStars,
    targetTierLabel,
    usedFallback: true,
    matches: fallback.map((h) => ({
      hotel: h.hotel,
      distanceKm: h.distanceKm,
      matchKind: 'adjacent' as const,
      tierLabel: STARS_TO_TIER_LABEL[h.stars],
      stars: h.stars
    }))
  }
}

export interface CourseHotelTierAudit {
  /** Every course currently has a `tier` — listed for transparency. */
  readonly coursesMissingTier: readonly string[]
  /** Map hotels missing a 3/4/5 star value. */
  readonly mapHotelsMissingStars: readonly string[]
  /**
   * Marketing accommodation cards (`hotelsSpain`) that are not in the map
   * hotel pool (no coordinates in `NEARBY_HOTELS`) — cannot be distance-ranked.
   */
  readonly marketingHotelsWithoutMapCoords: readonly string[]
}

/** Data-quality snapshot for PRs / ops — no invented fields. */
export function auditCourseHotelTierData(): CourseHotelTierAudit {
  const mapHotels = getUniqueMapHotels()
  const mapNameKeys = new Set(mapHotels.map((h) => h.name.trim().toLowerCase()))

  return {
    coursesMissingTier: COURSES.filter((c) => !c.tier).map((c) => c.name),
    mapHotelsMissingStars: mapHotels.filter((h) => !isHotelStars(h.stars)).map((h) => h.name),
    marketingHotelsWithoutMapCoords: hotelsSpain
      .filter((h) => !mapNameKeys.has(h.name.trim().toLowerCase()))
      .map((h) => h.name)
  }
}
