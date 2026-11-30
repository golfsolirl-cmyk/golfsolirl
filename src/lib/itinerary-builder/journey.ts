/**
 * Day-by-day itinerary journey legs for the customer map.
 * Uses only known hotel/course coordinates — never invents pins.
 * Drive times via PR #115 helper: haversine × 1.3 at ~70 km/h.
 */

import { COURSES } from '../../data/coastal-golf-data'
import {
  approxRoadDriveBetween,
  resolveMapHotelByName,
  type ApproxRoadDrive
} from '../map-drive-pairing'
import { aboutDriveMinutesPhrase } from '../map-simple-route'
import { placeNamesMatch } from '../normalize-place-name'
import { MALAGA_AIRPORT_PIN } from '../unique-map-hotels'
import { TEE_WINDOW_OPTIONS } from './constants'
import type { ItineraryDay, ItineraryPlan } from './types'
import { buildItineraryDays } from './build-days'

export type JourneyPlaceKind = 'airport' | 'hotel' | 'course'

export type JourneyPlace = {
  readonly kind: JourneyPlaceKind
  readonly name: string
  /** Short label for plain-English copy (e.g. "Hotel", "La Cala"). */
  readonly shortLabel: string
  readonly lat: number | null
  readonly lng: number | null
}

export type JourneyLeg = {
  readonly id: string
  readonly from: JourneyPlace
  readonly to: JourneyPlace
  readonly drive: ApproxRoadDrive | null
  /** e.g. "Day 2: Hotel to La Cala, about 25 min" */
  readonly plainLabel: string
  readonly courseName: string | null
  readonly teeHint: string | null
}

export type JourneyDayView = {
  readonly dayIndex: number
  readonly label: string
  readonly kind: ItineraryDay['kind']
  readonly dateLabel: string | null
  readonly weekdayHint: string
  readonly courseName: string | null
  readonly teeHint: string | null
  readonly summary: string
  readonly legs: readonly JourneyLeg[]
  /** Places mentioned that have no coordinates — list only, no pin. */
  readonly unmappedLabels: readonly string[]
  /** One-line headline for the day (first leg or rest-day copy). */
  readonly headline: string
}

function shortCourseLabel(name: string): string {
  return name
    .replace(/\bGolf (Club|Resort|Course)\b/gi, '')
    .replace(/\bReal Club\b/gi, '')
    .replace(/\bLinks\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || name
}

function shortHotelLabel(name: string | null, recommend: boolean): string {
  if (recommend || !name) return 'your hotel'
  const cleaned = name
    .replace(/^Hotel\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned || 'Hotel'
}

function resolveCoursePlace(courseName: string | null): JourneyPlace | null {
  if (!courseName) return null
  const match = COURSES.find((c) => placeNamesMatch(c.name, courseName))
  if (match) {
    return {
      kind: 'course',
      name: match.name,
      shortLabel: shortCourseLabel(match.name),
      lat: match.lat,
      lng: match.lng
    }
  }
  return {
    kind: 'course',
    name: courseName,
    shortLabel: shortCourseLabel(courseName),
    lat: null,
    lng: null
  }
}

function resolveHotelPlace(plan: ItineraryPlan): JourneyPlace {
  const recommend = plan.hotelMode === 'recommend' || !plan.hotel
  const label = shortHotelLabel(plan.hotel, recommend)
  if (recommend || !plan.hotel) {
    return {
      kind: 'hotel',
      name: 'Your hotel (we’ll recommend)',
      shortLabel: label,
      lat: null,
      lng: null
    }
  }
  const match = resolveMapHotelByName(plan.hotel)
  if (match && Number.isFinite(match.lat) && Number.isFinite(match.lng)) {
    return {
      kind: 'hotel',
      name: match.name,
      shortLabel: shortHotelLabel(match.name, false),
      lat: match.lat,
      lng: match.lng
    }
  }
  return {
    kind: 'hotel',
    name: plan.hotel,
    shortLabel: label,
    lat: null,
    lng: null
  }
}

const AGP_PLACE: JourneyPlace = {
  kind: 'airport',
  name: MALAGA_AIRPORT_PIN.name,
  shortLabel: 'Málaga Airport',
  lat: MALAGA_AIRPORT_PIN.lat,
  lng: MALAGA_AIRPORT_PIN.lng
}

function teeHintFromPlan(plan: ItineraryPlan): string | null {
  const tee = TEE_WINDOW_OPTIONS.find((t) => t.id === plan.teeWindow)
  return tee ? `${tee.label} tee` : null
}

function formatDdMmYyyy(isoDate: string, dayOffset: number): string | null {
  const raw = isoDate.trim().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null
  const [y, m, d] = raw.split('-').map(Number)
  if (!y || !m || !d) return null
  const dt = new Date(Date.UTC(y, m - 1, d + dayOffset))
  if (Number.isNaN(dt.getTime())) return null
  const dd = String(dt.getUTCDate()).padStart(2, '0')
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const yyyy = String(dt.getUTCFullYear())
  return `${dd}/${mm}/${yyyy}`
}

function aboutMinutesPhrase(drive: ApproxRoadDrive | null): string {
  if (!drive) return ''
  return `, ${aboutDriveMinutesPhrase(drive.minutes)}`
}

function makeLeg(
  dayIndex: number,
  legKey: string,
  from: JourneyPlace,
  to: JourneyPlace,
  courseName: string | null,
  teeHint: string | null
): JourneyLeg {
  const bothMapped =
    from.lat != null &&
    from.lng != null &&
    to.lat != null &&
    to.lng != null &&
    Number.isFinite(from.lat) &&
    Number.isFinite(from.lng) &&
    Number.isFinite(to.lat) &&
    Number.isFinite(to.lng)

  const drive = bothMapped
    ? approxRoadDriveBetween(from.lat!, from.lng!, to.lat!, to.lng!)
    : null

  const plainLabel = `Day ${dayIndex}: ${from.shortLabel} to ${to.shortLabel}${aboutMinutesPhrase(drive)}`

  return {
    id: `d${dayIndex}-${legKey}`,
    from,
    to,
    drive,
    plainLabel,
    courseName,
    teeHint
  }
}

function collectUnmapped(places: readonly JourneyPlace[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const p of places) {
    if (p.lat != null && p.lng != null) continue
    const key = p.name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(p.name)
  }
  return out
}

/**
 * Build map-ready day views from a planner plan.
 * Legs follow: Day 1 AGP→hotel; golf days hotel↔course; final day hotel→AGP.
 */
export function buildItineraryJourney(
  plan: ItineraryPlan,
  days: readonly ItineraryDay[] = buildItineraryDays(plan)
): JourneyDayView[] {
  const hotel = resolveHotelPlace(plan)
  const teeHint = teeHintFromPlan(plan)
  const startIso = plan.travelDateFrom.trim()

  return days.map((day) => {
    const dateLabel = formatDdMmYyyy(startIso, day.dayIndex - 1)
    const legs: JourneyLeg[] = []
    const coursePlace = resolveCoursePlace(day.courseName)
    const isGolf = day.kind === 'golf' || day.kind === 'mixed'

    // Day 1: airport → hotel
    if (day.kind === 'arrive') {
      legs.push(makeLeg(day.dayIndex, 'agp-hotel', AGP_PLACE, hotel, null, null))
    }

    // Golf days: hotel → course → hotel (only when a course name exists)
    if (isGolf && coursePlace) {
      legs.push(makeLeg(day.dayIndex, 'hotel-course', hotel, coursePlace, day.courseName, teeHint))
      legs.push(makeLeg(day.dayIndex, 'course-hotel', coursePlace, hotel, day.courseName, teeHint))
    }

    // Final / depart day: hotel → AGP
    if (day.kind === 'depart' || day.kind === 'mixed') {
      legs.push(makeLeg(day.dayIndex, 'hotel-agp', hotel, AGP_PLACE, null, null))
    }

    const placesForUnmapped = [
      ...legs.flatMap((l) => [l.from, l.to]),
      ...(legs.length === 0 ? [hotel] : [])
    ]
    const unmappedLabels = collectUnmapped(placesForUnmapped)

    let headline: string
    if (isGolf) {
      const golfOut = legs.find((l) => l.to.kind === 'course')
      headline = golfOut?.plainLabel ?? `Day ${day.dayIndex}: Golf day`
    } else if (legs.length > 0) {
      headline = legs[0]!.plainLabel
    } else if (day.kind === 'rest') {
      headline = `Day ${day.dayIndex}: Rest day at ${hotel.shortLabel}`
    } else {
      headline = `Day ${day.dayIndex}: ${day.summary}`
    }

    return {
      dayIndex: day.dayIndex,
      label: day.label,
      kind: day.kind,
      dateLabel,
      weekdayHint: day.weekdayHint,
      courseName: day.courseName,
      teeHint: isGolf ? teeHint : null,
      summary: day.summary,
      legs,
      unmappedLabels,
      headline
    }
  })
}

/** Flat list of every leg for “whole trip” view / static summary. */
export function flattenJourneyLegs(days: readonly JourneyDayView[]): readonly JourneyLeg[] {
  return days.flatMap((d) => d.legs)
}

/** Plain-English static lines for print / email (no map). */
export function formatJourneySummaryLines(days: readonly JourneyDayView[]): string[] {
  const lines: string[] = []
  for (const day of days) {
    const dateBit = day.dateLabel ? ` (${day.dateLabel})` : ''
    if (day.legs.length === 0) {
      lines.push(`${day.label}${dateBit}: ${day.headline.replace(/^Day \d+:\s*/, '')}`)
      continue
    }
    for (const leg of day.legs) {
      const driveBit =
        leg.drive != null ? ` · about ${leg.drive.minutes} min · ${leg.drive.roadKm} km` : ''
      const teeBit = leg.teeHint && leg.to.kind === 'course' ? ` · ${leg.teeHint}` : ''
      lines.push(
        `${day.label}${dateBit}: ${leg.from.shortLabel} → ${leg.to.shortLabel}${driveBit}${teeBit}`
      )
    }
    for (const label of day.unmappedLabels) {
      lines.push(`${day.label}: ${label} (location on map soon)`)
    }
  }
  return lines
}

export const JOURNEY_DRIVE_NOTE =
  'Drive times are estimates only — not live traffic.' as const
