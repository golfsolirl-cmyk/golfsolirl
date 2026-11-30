/**
 * Rebuild enough of an ItineraryPlan from enquiry form_payload.fields
 * so the client dashboard can show the journey map.
 */

import { ENQUIRY_STRUCTURED_FIELD_KEYS } from '../enquiry-form-registry'
import { createEmptyItineraryPlan, type ItineraryPlan, type TeeWindow } from './types'
import { isKnownCourseName, isKnownHotelName } from './catalog'
import { DURATION_OPTIONS } from './constants'

function yes(v: unknown): boolean {
  return String(v ?? '')
    .trim()
    .toLowerCase()
    .startsWith('y')
}

function parseCourses(raw: unknown): string[] {
  const s = String(raw ?? '').trim()
  if (!s || /^you pick/i.test(s)) return []
  return s
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x && isKnownCourseName(x))
}

function parseHotel(raw: unknown): string | null {
  const s = String(raw ?? '').trim()
  if (!s || /^recommend/i.test(s)) return null
  return isKnownHotelName(s) ? s : null
}

function parseTeeWindow(raw: unknown): TeeWindow | null {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase()
  if (s.includes('morning')) return 'morning'
  if (s.includes('midday') || s.includes('middle')) return 'midday'
  if (s.includes('afternoon')) return 'afternoon'
  return null
}

function parseNights(raw: unknown): number | null {
  const n = Number(String(raw ?? '').trim())
  if (!Number.isFinite(n) || n < 2 || n > 16) return null
  return Math.round(n)
}

/**
 * Returns null when the payload is not an itinerary-builder submission
 * or lacks enough shape to draw a journey.
 */
export function itineraryPlanFromEnquiryFields(
  fields: Record<string, unknown> | null | undefined
): ItineraryPlan | null {
  if (!fields || typeof fields !== 'object') return null
  const flag = String(fields._itineraryBuilder ?? '')
    .trim()
    .toLowerCase()
  if (flag !== 'yes' && String(fields.Topic ?? '') !== 'Itinerary Builder') {
    // Still allow if Day N rows exist
    const hasDay = Object.keys(fields).some((k) => /^Day\s+\d+\b/i.test(k))
    if (!hasDay) return null
  }

  const plan = createEmptyItineraryPlan()
  const hotel = parseHotel(fields['Hotel preference'])
  const courses = parseCourses(fields.Courses)
  const nights = parseNights(fields.Nights)
  const travelKey = ENQUIRY_STRUCTURED_FIELD_KEYS.travelDateFrom
  const travelRaw = fields['Travel start date'] ?? fields[travelKey]
  const travelDate = typeof travelRaw === 'string' ? travelRaw.trim().slice(0, 10) : ''

  plan.hotel = hotel
  plan.hotelMode = hotel ? 'pick' : 'recommend'
  plan.courses = courses
  plan.courseMode = courses.length > 0 ? 'pick' : 'suggest'
  plan.rounds = courses.length > 0 ? courses.length : Math.max(1, Number(fields.Rounds) || 3)
  plan.teeWindow = parseTeeWindow(fields['Tee window'])
  plan.meetAndGreet = yes(fields['Meet & Greet'])
  plan.airportHotelTransfer = yes(fields['Airport–hotel transfer']) || yes(fields['Airport-hotel transfer'])
  plan.courseTransfers = yes(fields['Course transfers'])
  plan.returnAirport = yes(fields['Return to airport'])
  plan.travelDateFrom = /^\d{4}-\d{2}-\d{2}$/.test(travelDate) ? travelDate : ''
  plan.includeRestDays = yes(fields['Rest days'])

  if (nights != null) {
    const match = DURATION_OPTIONS.find((d) => d.nights === nights)
    if (match) {
      plan.duration = match.id
      plan.extraNights = 0
    } else {
      plan.duration = 'custom'
      plan.customNights = nights
      plan.extraNights = 0
    }
  }

  return plan
}
