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
 * Drive window (see `map-drive-pairing.ts`):
 *   roadKm ≈ haversine × 1.3 · minutes ≈ roadKm / 70 × 60 · radius 45 min
 * Exact tier within radius first; else adjacent tiers within radius.
 * If nothing is within ~45 min (or no tier match in radius), nearest 3 overall.
 */

import { COURSES, type CoastalCourse, type CourseTier } from '../data/coastal-golf-data'
import { hotelsSpain } from '../pages/golf-experience/data/hotels'
import { getUniqueMapHotels, type MapHotelPin } from './unique-map-hotels'
import {
  approxRoadDriveBetween,
  formatApproxDriveLabel,
  MAP_PAIR_DRIVE_DISCLAIMER,
  MAP_PAIR_FALLBACK_COUNT,
  MAP_PAIR_RADIUS_MINUTES,
  type ApproxRoadDrive,
  type DrivePairScope
} from './map-drive-pairing'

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
  /** Straight-line km (legacy). Prefer `drive` for UI. */
  readonly distanceKm: number
  readonly drive: ApproxRoadDrive
  readonly matchKind: HotelMatchKind
  readonly tierLabel: StayTierLabel
  readonly stars: HotelStars
  readonly scope: DrivePairScope
}

export interface CourseHotelMatchResult {
  readonly targetStars: HotelStars
  readonly targetTierLabel: StayTierLabel
  /** True when adjacent tiers or nearest-3 fallback was used. */
  readonly usedFallback: boolean
  readonly usedAdjacentTier: boolean
  readonly usedNearestFallback: boolean
  readonly matches: readonly MatchedHotelRecommendation[]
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

export { formatApproxDriveLabel, MAP_PAIR_DRIVE_DISCLAIMER, MAP_PAIR_RADIUS_MINUTES }

function isHotelStars(n: number): n is HotelStars {
  return n === 3 || n === 4 || n === 5
}

function tierKind(stars: HotelStars, target: HotelStars): HotelMatchKind {
  if (stars === target) return 'exact'
  if (adjacentStars(target).includes(stars)) return 'adjacent'
  return 'exact'
}

/**
 * Rank hotels for a course by stay-tier + ~45 min drive window, nearest first.
 */
export function matchHotelsForCourse(
  course: CoastalCourse,
  hotels: readonly MapHotelPin[] = getUniqueMapHotels()
): CourseHotelMatchResult {
  const targetStars = COURSE_TIER_TO_STARS[course.tier]
  const targetTierLabel = STARS_TO_TIER_LABEL[targetStars]

  const ranked = hotels
    .filter((h) => Number.isFinite(h.lat) && Number.isFinite(h.lng) && isHotelStars(h.stars))
    .map((hotel) => {
      const drive = approxRoadDriveBetween(course.lat, course.lng, hotel.lat, hotel.lng)
      const stars = hotel.stars as HotelStars
      return {
        hotel,
        drive,
        distanceKm: drive.straightKm,
        stars,
        matchKind: tierKind(stars, targetStars),
        tierLabel: STARS_TO_TIER_LABEL[stars]
      }
    })
    .sort(
      (a, b) =>
        a.drive.minutes - b.drive.minutes ||
        a.drive.roadKm - b.drive.roadKm ||
        a.hotel.name.localeCompare(b.hotel.name, 'en')
    )

  const toRec = (
    rows: typeof ranked,
    scope: DrivePairScope
  ): MatchedHotelRecommendation[] =>
    rows.map((h) => ({
      hotel: h.hotel,
      distanceKm: h.distanceKm,
      drive: h.drive,
      matchKind: h.matchKind,
      tierLabel: h.tierLabel,
      stars: h.stars,
      scope
    }))

  const within = ranked.filter((h) => h.drive.minutes <= MAP_PAIR_RADIUS_MINUTES)

  if (within.length === 0) {
    return {
      targetStars,
      targetTierLabel,
      usedFallback: true,
      usedAdjacentTier: false,
      usedNearestFallback: true,
      matches: toRec(ranked.slice(0, MAP_PAIR_FALLBACK_COUNT), 'nearest_fallback')
    }
  }

  const exact = within.filter((h) => h.stars === targetStars)
  if (exact.length > 0) {
    return {
      targetStars,
      targetTierLabel,
      usedFallback: false,
      usedAdjacentTier: false,
      usedNearestFallback: false,
      matches: toRec(exact, 'within_radius')
    }
  }

  const adjSet = new Set(adjacentStars(targetStars))
  const adjacent = within.filter((h) => adjSet.has(h.stars))
  if (adjacent.length > 0) {
    return {
      targetStars,
      targetTierLabel,
      usedFallback: true,
      usedAdjacentTier: true,
      usedNearestFallback: false,
      matches: toRec(adjacent, 'within_radius')
    }
  }

  return {
    targetStars,
    targetTierLabel,
    usedFallback: true,
    usedAdjacentTier: false,
    usedNearestFallback: true,
    matches: toRec(ranked.slice(0, MAP_PAIR_FALLBACK_COUNT), 'nearest_fallback')
  }
}

export interface CourseHotelTierAudit {
  readonly coursesMissingTier: readonly string[]
  readonly mapHotelsMissingStars: readonly string[]
  readonly marketingHotelsWithoutMapCoords: readonly string[]
}

/** Data-quality snapshot for PRs / ops — no invented fields. */
export function auditCourseHotelTierData(): CourseHotelTierAudit {
  const mapHotels = getUniqueMapHotels()

  return {
    coursesMissingTier: COURSES.filter((c) => !c.tier).map((c) => c.name),
    mapHotelsMissingStars: mapHotels.filter((h) => !isHotelStars(h.stars)).map((h) => h.name),
    marketingHotelsWithoutMapCoords: hotelsSpain
      .filter((h) => !Number.isFinite(h.lat) || !Number.isFinite(h.lng))
      .map((h) => h.name)
  }
}
