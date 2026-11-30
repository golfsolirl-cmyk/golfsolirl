/**
 * Approximate hotel ↔ course drive pairing for golf/trip maps.
 *
 * No live routing in the repo — estimate road distance and time as:
 *   roadKm   = haversineKm × MAP_PAIR_ROAD_FACTOR (1.3)
 *   minutes  = round((roadKm / MAP_PAIR_AVG_KMH) × 60)  with MAP_PAIR_AVG_KMH = 70
 *
 * Pairing radius: MAP_PAIR_RADIUS_MINUTES (45). If nothing falls inside the
 * radius, return the nearest MAP_PAIR_FALLBACK_COUNT (3) and label them as
 * beyond the usual drive window. Times are approximate — never a live ETA.
 *
 * Public UI must not show € prices.
 */

import { COURSES, type CoastalCourse } from '../data/coastal-golf-data'
import { haversineKm } from './approx-drive-minutes'
import { getUniqueMapHotels, type MapHotelPin } from './unique-map-hotels'

/** Straight-line → road distance multiplier (Costa corridor winding). */
export const MAP_PAIR_ROAD_FACTOR = 1.3

/** Assumed average road speed for the pairing estimate (km/h). */
export const MAP_PAIR_AVG_KMH = 70

/** Inclusive drive-time radius for “nearby” pairing. */
export const MAP_PAIR_RADIUS_MINUTES = 45

/** When nothing is inside the radius, show this many nearest options. */
export const MAP_PAIR_FALLBACK_COUNT = 3

export type ApproxRoadDrive = {
  readonly straightKm: number
  readonly roadKm: number
  readonly minutes: number
}

export type DrivePairScope = 'within_radius' | 'nearest_fallback'

function roundKm(km: number): number {
  return Math.round(km * 10) / 10
}

export function approxRoadDriveBetween(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): ApproxRoadDrive {
  const straightKm = roundKm(haversineKm(lat1, lng1, lat2, lng2))
  const roadKm = roundKm(straightKm * MAP_PAIR_ROAD_FACTOR)
  const minutes = Math.max(1, Math.round((roadKm / MAP_PAIR_AVG_KMH) * 60))
  return { straightKm, roadKm, minutes }
}

/** e.g. `~18 min · 21.2 km` */
export function formatApproxDriveLabel(drive: ApproxRoadDrive): string {
  return `~${drive.minutes} min · ${drive.roadKm} km`
}

export const MAP_PAIR_DRIVE_DISCLAIMER =
  `Approx. drive: road km ≈ straight-line × ${MAP_PAIR_ROAD_FACTOR} at ~${MAP_PAIR_AVG_KMH} km/h — not live traffic.` as const

export interface MatchedCourseByDrive {
  readonly course: CoastalCourse
  readonly drive: ApproxRoadDrive
  readonly distanceKm: number
  readonly scope: DrivePairScope
}

export interface HotelCourseDriveMatchResult {
  readonly usedNearestFallback: boolean
  readonly matches: readonly MatchedCourseByDrive[]
}

/**
 * Courses for a hotel within ~45 min drive, nearest first.
 * If none are within 45 min, nearest 3 courses, labelled.
 */
export function matchCoursesForHotelByDrive(
  hotel: { readonly lat: number; readonly lng: number },
  courses: readonly CoastalCourse[] = COURSES
): HotelCourseDriveMatchResult {
  const ranked = courses
    .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng))
    .map((course) => {
      const drive = approxRoadDriveBetween(hotel.lat, hotel.lng, course.lat, course.lng)
      return { course, drive, distanceKm: drive.straightKm }
    })
    .sort(
      (a, b) =>
        a.drive.minutes - b.drive.minutes ||
        a.drive.roadKm - b.drive.roadKm ||
        a.course.name.localeCompare(b.course.name, 'en')
    )

  const within = ranked.filter((c) => c.drive.minutes <= MAP_PAIR_RADIUS_MINUTES)
  if (within.length === 0) {
    return {
      usedNearestFallback: true,
      matches: ranked.slice(0, MAP_PAIR_FALLBACK_COUNT).map((c) => ({
        ...c,
        scope: 'nearest_fallback' as const
      }))
    }
  }

  return {
    usedNearestFallback: false,
    matches: within.map((c) => ({ ...c, scope: 'within_radius' as const }))
  }
}

export interface MatchedHotelByDrive {
  readonly hotel: MapHotelPin
  readonly drive: ApproxRoadDrive
  /** Min drive among the courses used for ranking. */
  readonly distanceKm: number
  readonly scope: DrivePairScope
  /** Course that produced the best (shortest) drive for this hotel. */
  readonly nearestCourseId: string
}

export interface CourseHotelDriveMatchResult {
  readonly usedNearestFallback: boolean
  readonly matches: readonly MatchedHotelByDrive[]
}

/**
 * Hotels within ~45 min of any selected course, nearest first (min drive to the set).
 * If none are within 45 min, nearest 3 overall, labelled.
 */
export function matchHotelsForCoursesByDrive(
  courses: readonly CoastalCourse[],
  hotels: readonly MapHotelPin[] = getUniqueMapHotels()
): CourseHotelDriveMatchResult {
  const usableCourses = courses.filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng))
  if (usableCourses.length === 0) {
    return { usedNearestFallback: false, matches: [] }
  }

  const ranked = hotels
    .filter((h) => Number.isFinite(h.lat) && Number.isFinite(h.lng))
    .map((hotel) => {
      let best = approxRoadDriveBetween(
        usableCourses[0].lat,
        usableCourses[0].lng,
        hotel.lat,
        hotel.lng
      )
      let nearestCourseId = usableCourses[0].id
      for (let i = 1; i < usableCourses.length; i++) {
        const c = usableCourses[i]
        const drive = approxRoadDriveBetween(c.lat, c.lng, hotel.lat, hotel.lng)
        if (
          drive.minutes < best.minutes ||
          (drive.minutes === best.minutes && drive.roadKm < best.roadKm)
        ) {
          best = drive
          nearestCourseId = c.id
        }
      }
      return {
        hotel,
        drive: best,
        distanceKm: best.straightKm,
        nearestCourseId
      }
    })
    .sort(
      (a, b) =>
        a.drive.minutes - b.drive.minutes ||
        a.drive.roadKm - b.drive.roadKm ||
        a.hotel.name.localeCompare(b.hotel.name, 'en')
    )

  const within = ranked.filter((h) => h.drive.minutes <= MAP_PAIR_RADIUS_MINUTES)
  if (within.length === 0) {
    return {
      usedNearestFallback: true,
      matches: ranked.slice(0, MAP_PAIR_FALLBACK_COUNT).map((h) => ({
        ...h,
        scope: 'nearest_fallback' as const
      }))
    }
  }

  return {
    usedNearestFallback: false,
    matches: within.map((h) => ({ ...h, scope: 'within_radius' as const }))
  }
}

/** Resolve catalog courses by exact name (case-insensitive). */
export function resolveCoursesByNames(
  names: readonly string[],
  catalog: readonly CoastalCourse[] = COURSES
): readonly CoastalCourse[] {
  const byLower = new Map(catalog.map((c) => [c.name.toLowerCase(), c]))
  const out: CoastalCourse[] = []
  for (const name of names) {
    const hit = byLower.get(name.trim().toLowerCase())
    if (hit && !out.some((c) => c.id === hit.id)) out.push(hit)
  }
  return out
}

/** Resolve a mapped hotel by exact name (case-insensitive). */
export function resolveMapHotelByName(
  name: string,
  hotels: readonly MapHotelPin[] = getUniqueMapHotels()
): MapHotelPin | null {
  const key = name.trim().toLowerCase()
  if (!key) return null
  return hotels.find((h) => h.name.toLowerCase() === key) ?? null
}
