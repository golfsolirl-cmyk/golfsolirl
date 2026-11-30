/**
 * Resolve hotel / course / trip dates / group size from the customer's
 * latest enquiry + profile — never invent places that are not on file.
 */
import { COURSES } from '../data/coastal-golf-data'
import {
  parseClientEnquiryFormPayload,
  type ClientEnquiryRowLite
} from './client-data-card'
import { getUniqueMapHotels, MALAGA_AIRPORT_PIN } from './unique-map-hotels'

export type ExtraTransferPlaceOption = {
  readonly kind: 'hotel' | 'golf_course' | 'airport'
  readonly label: string
  readonly detail: string
  readonly lat: number | null
  readonly lng: number | null
}

export type ExtraTransferBookingContext = {
  readonly hotel: ExtraTransferPlaceOption | null
  readonly courses: readonly ExtraTransferPlaceOption[]
  readonly airport: ExtraTransferPlaceOption
  readonly tripDateFrom: string | null
  readonly tripDateTo: string | null
  readonly groupSize: number | null
  readonly enquiryReferenceId: string | null
}

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/

const field = (fields: Record<string, string>, keys: readonly string[]) => {
  for (const k of keys) {
    const v = fields[k]?.trim()
    if (v) return v
  }
  return ''
}

const parseYmd = (raw: string): string | null => {
  const s = raw.trim()
  if (!s) return null
  if (YMD_RE.test(s.slice(0, 10))) return s.slice(0, 10)
  // dd/mm/yyyy
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (m) {
    const d = Number(m[1])
    const mo = Number(m[2])
    const y = Number(m[3])
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    }
  }
  return null
}

const parsePeople = (raw: string): number | null => {
  const m = raw.trim().match(/^(\d+)/)
  if (!m) return null
  const n = Number(m[1])
  return Number.isFinite(n) && n >= 1 ? n : null
}

const splitCourseNames = (raw: string): string[] =>
  raw
    .split(/[,;/|]|\band\b/i)
    .map((s) => s.trim())
    .filter(Boolean)

const matchHotel = (name: string) => {
  const hotels = getUniqueMapHotels()
  const needle = name.trim().toLowerCase()
  if (!needle) return null
  const exact = hotels.find((h) => h.name.trim().toLowerCase() === needle)
  if (exact) return exact
  return hotels.find((h) => h.name.trim().toLowerCase().includes(needle) || needle.includes(h.name.trim().toLowerCase())) ?? null
}

const matchCourse = (name: string) => {
  const needle = name.trim().toLowerCase()
  if (!needle) return null
  const exact = COURSES.find((c) => c.name.trim().toLowerCase() === needle)
  if (exact) return exact
  return COURSES.find((c) => c.name.trim().toLowerCase().includes(needle) || needle.includes(c.name.trim().toLowerCase())) ?? null
}

export function resolveExtraTransferBookingContext(
  enquiries: readonly ClientEnquiryRowLite[],
  accountReferenceId?: string | null
): ExtraTransferBookingContext {
  const airport: ExtraTransferPlaceOption = {
    kind: 'airport',
    label: MALAGA_AIRPORT_PIN.name,
    detail: '',
    lat: MALAGA_AIRPORT_PIN.lat,
    lng: MALAGA_AIRPORT_PIN.lng
  }

  const latest = enquiries[0] ?? null
  if (!latest) {
    return {
      hotel: null,
      courses: [],
      airport,
      tripDateFrom: null,
      tripDateTo: null,
      groupSize: null,
      enquiryReferenceId: accountReferenceId?.trim() || null
    }
  }

  const { fields } = parseClientEnquiryFormPayload(latest.form_payload)
  const hotelName = field(fields, ['Hotel', 'Hotel / area', 'Accommodation', 'hotel', '_hotelName', 'Stay'])
  const hotelPin = hotelName ? matchHotel(hotelName) : null
  const hotel: ExtraTransferPlaceOption | null = hotelName
    ? {
        kind: 'hotel',
        label: hotelPin?.name || hotelName,
        detail: '',
        lat: hotelPin?.lat ?? null,
        lng: hotelPin?.lng ?? null
      }
    : null

  const coursesRaw = field(fields, ['Courses', 'Golf courses', 'Course', 'Preferred courses', 'courses'])
  const courseNames = splitCourseNames(coursesRaw)
  const courses: ExtraTransferPlaceOption[] = []
  const seen = new Set<string>()
  for (const name of courseNames) {
    const matched = matchCourse(name)
    const label = matched?.name || name
    const key = label.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    courses.push({
      kind: 'golf_course',
      label,
      detail: label,
      lat: matched?.lat ?? null,
      lng: matched?.lng ?? null
    })
  }

  const tripDateFrom =
    parseYmd(
      field(fields, [
        '_travelDateFrom',
        'Travel start date',
        'Start date',
        'Arrival date',
        'Landing date',
        'Tee-off date',
        'travelDateFrom'
      ])
    ) || null
  const tripDateTo =
    parseYmd(
      field(fields, [
        '_travelDateTo',
        'Travel end date',
        'End date',
        'Departure date',
        'Return date',
        'Homeward date',
        'travelDateTo'
      ])
    ) || null

  const groupSize =
    parsePeople(field(fields, ['Group size', 'Party size', 'Guests', 'Passengers', '_pax', 'Golfers'])) || null

  const enquiryReferenceId =
    (typeof latest.reference_id === 'string' && latest.reference_id.trim()) ||
    accountReferenceId?.trim() ||
    null

  return {
    hotel,
    courses,
    airport,
    tripDateFrom,
    tripDateTo,
    groupSize,
    enquiryReferenceId
  }
}
