/**
 * Server-side travel date / time bounds (Europe/Madrid civil day).
 * Keep behaviour aligned with `src/lib/travel-date-bounds.ts`.
 */

export const BOOKING_TIME_ZONE = 'Europe/Madrid'

export const PAST_DATE_ERROR =
  'Please choose a date from today onwards — past dates cannot be booked.'
export const PAST_TIME_ERROR = 'Please choose a time from now onwards for today’s date.'
export const PAST_DATETIME_ERROR =
  'Please choose a date and time from now onwards — past slots cannot be booked.'
export const RETURN_BEFORE_DEPARTURE_ERROR =
  'Return date must be on or after the departure / arrival date.'

const ISO_LEN = 10
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/
const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/
const DATETIME_LOCAL_RE = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)/

const getZonedParts = (now = new Date(), timeZone = BOOKING_TIME_ZONE) => {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  })
  const parts = fmt.formatToParts(now)
  const read = (type) => {
    const v = parts.find((p) => p.type === type)?.value
    return v ? Number(v) : NaN
  }
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute')
  }
}

export const getLocalDateIso = (d = new Date(), timeZone = BOOKING_TIME_ZONE) => {
  const { year, month, day } = getZonedParts(d, timeZone)
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const dayLocal = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${dayLocal}`
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export const getLocalTimeHm = (d = new Date(), timeZone = BOOKING_TIME_ZONE) => {
  const { hour, minute } = getZonedParts(d, timeZone)
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

const sliceIso = (raw) => String(raw ?? '').trim().slice(0, ISO_LEN)

const normalizeHhmm = (raw) => {
  const s = String(raw ?? '').trim()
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
export const travelStartMinIso = (now = new Date()) => getLocalDateIso(now)

/** Earliest selectable travel end: not before today and not before travel start. */
export const travelEndMinIso = (travelStartIso, now = new Date()) => {
  const today = getLocalDateIso(now)
  const start = sliceIso(travelStartIso)
  if (start.length !== ISO_LEN || start < today) {
    return today
  }
  return start
}

/** Min for `datetime-local` (now in booking zone). */
export const datetimeLocalMinIso = (now = new Date()) =>
  `${getLocalDateIso(now)}T${getLocalTimeHm(now)}`

export const plannedTravelDatesErrorMessage = (df, dt, now = new Date()) => {
  const today = getLocalDateIso(now)
  const dff = sliceIso(df)
  const dtt = sliceIso(dt)
  if (dff.length !== ISO_LEN || dtt.length !== ISO_LEN) return null
  if (dff < today || dtt < today) return PAST_DATE_ERROR
  if (dtt < dff) return RETURN_BEFORE_DEPARTURE_ERROR
  return null
}

export const pastDateErrorMessage = (dateIso, now = new Date()) => {
  const day = sliceIso(dateIso)
  if (!YMD_RE.test(day)) return null
  if (day < getLocalDateIso(now)) return PAST_DATE_ERROR
  return null
}

export const pastDateTimeErrorMessage = (dateIso, timeHm, now = new Date()) => {
  const dayErr = pastDateErrorMessage(dateIso, now)
  if (dayErr) return dayErr
  const day = sliceIso(dateIso)
  if (day !== getLocalDateIso(now)) return null
  const hm = normalizeHhmm(timeHm)
  if (!hm || !HHMM_RE.test(hm)) return null
  if (hm < getLocalTimeHm(now)) return PAST_TIME_ERROR
  return null
}

export const pastDatetimeLocalErrorMessage = (raw, now = new Date()) => {
  const s = String(raw ?? '').trim()
  if (!s) return null
  const match = s.match(DATETIME_LOCAL_RE)
  if (!match) return null
  return pastDateTimeErrorMessage(match[1], `${match[2]}:${match[3]}`, now)
}

/**
 * Reject past travel dates/times on website enquiry form payloads.
 * Does not apply to admin edits of historic records (those bypass this path).
 */
export const assertFormTravelDatesNotPast = (fields, now = new Date()) => {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return null

  const str = (key) => {
    const v = fields[key]
    if (typeof v === 'string') return v.trim()
    if (typeof v === 'number' && Number.isFinite(v)) return String(v)
    return ''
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

  for (const [key, raw] of Object.entries(fields)) {
    if (typeof raw !== 'string') continue
    const v = raw.trim()
    if (!v) continue
    if (key.startsWith('_') && !['_travelDateFrom', '_travelDateTo', '_arrivalTime'].includes(key)) {
      continue
    }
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
