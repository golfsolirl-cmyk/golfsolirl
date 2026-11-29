import { getDatetimeLocalMin, getLocalDateIso, getLocalTimeHm } from './local-date-iso'

const ISO_LEN = 10
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/
const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/
const DATETIME_LOCAL_RE = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)/

export const PAST_DATE_ERROR = 'Please choose a date from today onwards — past dates cannot be booked.'
export const PAST_TIME_ERROR = 'Please choose a time from now onwards for today’s date.'
export const PAST_DATETIME_ERROR = 'Please choose a date and time from now onwards — past slots cannot be booked.'
export const RETURN_BEFORE_DEPARTURE_ERROR = 'Return date must be on or after the departure / arrival date.'

function sliceIso(raw: string) {
  return raw.trim().slice(0, ISO_LEN)
}

function normalizeHhmm(raw: string): string {
  const s = raw.trim()
  if (!s) return ''
  const match = s.match(/^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/)
  if (!match) return ''
  const h = Number(match[1])
  const m = Number(match[2])
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return ''
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Earliest selectable travel start (booking-zone today). */
export function travelStartMinIso(now = new Date()): string {
  return getLocalDateIso(now)
}

/** Earliest selectable travel end: not before today and not before travel start. */
export function travelEndMinIso(travelStartIso: string, now = new Date()): string {
  const today = getLocalDateIso(now)
  const start = sliceIso(travelStartIso)
  if (start.length !== ISO_LEN || start < today) {
    return today
  }
  return start
}

/** Min for `datetime-local` (now in booking zone). */
export function datetimeLocalMinIso(now = new Date()): string {
  return getDatetimeLocalMin(now)
}

/**
 * When the selected calendar day is today, return the earliest HH:mm allowed;
 * otherwise null (any time that day is fine for future dates).
 */
export function timeMinHmForDate(dateIso: string, now = new Date()): string | null {
  const day = sliceIso(dateIso)
  const today = getLocalDateIso(now)
  if (day.length !== ISO_LEN || day !== today) return null
  return getLocalTimeHm(now)
}

/** For planned trips with both ISO dates set; returns a user-facing error or null. */
export function plannedTravelDatesErrorMessage(df: string, dt: string, now = new Date()): string | null {
  const today = getLocalDateIso(now)
  const dff = sliceIso(df)
  const dtt = sliceIso(dt)
  if (dff.length !== ISO_LEN || dtt.length !== ISO_LEN) {
    return null
  }
  if (dff < today) {
    return PAST_DATE_ERROR
  }
  if (dtt < today) {
    return PAST_DATE_ERROR
  }
  if (dtt < dff) {
    return RETURN_BEFORE_DEPARTURE_ERROR
  }
  return null
}

/** Single ISO date must not be before today. */
export function pastDateErrorMessage(dateIso: string, now = new Date()): string | null {
  const day = sliceIso(dateIso)
  if (!YMD_RE.test(day)) return null
  if (day < getLocalDateIso(now)) return PAST_DATE_ERROR
  return null
}

/** Date + optional HH:mm — rejects past calendar days and past times on today. */
export function pastDateTimeErrorMessage(
  dateIso: string,
  timeHm: string,
  now = new Date()
): string | null {
  const dayErr = pastDateErrorMessage(dateIso, now)
  if (dayErr) return dayErr
  const day = sliceIso(dateIso)
  const today = getLocalDateIso(now)
  if (day !== today) return null
  const hm = normalizeHhmm(timeHm)
  if (!hm || !HHMM_RE.test(hm)) return null
  if (hm < getLocalTimeHm(now)) return PAST_TIME_ERROR
  return null
}

/** `datetime-local` value `yyyy-MM-ddTHH:mm` must be >= now. */
export function pastDatetimeLocalErrorMessage(raw: string, now = new Date()): string | null {
  const s = raw.trim()
  if (!s) return null
  const match = s.match(DATETIME_LOCAL_RE)
  if (!match) return null
  const day = match[1]!
  const hm = `${match[2]}:${match[3]}`
  return pastDateTimeErrorMessage(day, hm, now)
}

/**
 * Scan common enquiry field shapes for past travel dates / times.
 * Returns the first friendly error, or null.
 */
export function assertFormTravelDatesNotPast(
  fields: Record<string, unknown> | null | undefined,
  now = new Date()
): string | null {
  if (!fields || typeof fields !== 'object') return null

  const str = (key: string) => {
    const v = fields[key]
    return typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v) : ''
  }

  const from =
    str('_travelDateFrom') ||
    str('Travel start date') ||
    str('Start date') ||
    str('Arrival date') ||
    str('travelDateFrom')
  const to =
    str('_travelDateTo') ||
    str('Travel end date') ||
    str('End date') ||
    str('Departure date') ||
    str('Return date') ||
    str('travelDateTo')

  if (from && to) {
    const rangeErr = plannedTravelDatesErrorMessage(from, to, now)
    if (rangeErr) return rangeErr
  } else if (from) {
    const e = pastDateErrorMessage(from, now)
    if (e) return e
  } else if (to) {
    const e = pastDateErrorMessage(to, now)
    if (e) return e
  }

  const arrivalTime =
    str('_arrivalTime') || str('Arrival time') || str('arrivalTime') || str('Collection time')
  if (from && arrivalTime) {
    const e = pastDateTimeErrorMessage(from, arrivalTime, now)
    if (e) return e
  }

  const collectionAt = str('Collection date & time') || str('collectionAt') || str('_collectionAt')
  if (collectionAt) {
    const e = pastDatetimeLocalErrorMessage(collectionAt, now)
    if (e) return e
  }

  // Any remaining ISO date-looking values under common labels
  for (const [key, raw] of Object.entries(fields)) {
    if (typeof raw !== 'string') continue
    const v = raw.trim()
    if (!v) continue
    if (key.startsWith('_') && !['_travelDateFrom', '_travelDateTo'].includes(key)) continue
    if (DATETIME_LOCAL_RE.test(v)) {
      const e = pastDatetimeLocalErrorMessage(v, now)
      if (e) return e
      continue
    }
    if (YMD_RE.test(v.slice(0, 10)) && /date|arrival|depart|travel|start|end|return/i.test(key)) {
      const e = pastDateErrorMessage(v, now)
      if (e) return e
    }
  }

  return null
}
