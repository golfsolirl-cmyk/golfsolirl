/**
 * Shared logical validation for website enquiry / quote forms.
 * Used by the API (server) and mirrored by `src/lib/form-logical-validation.ts`.
 *
 * Error codes (stable for clients):
 * - INVALID_DATE_RANGE — homeward/return before tee-off/arrival
 * - PAST_TRAVEL_DATE — any travel date/time in the past
 * - INVALID_PERSON_NAME — first/surname not letters-only
 * - INVALID_EMAIL
 * - INVALID_PHONE
 * - INVALID_GROUP_SIZE
 * - INVALID_ROUNDS
 * - INVALID_NIGHTS
 * - INVALID_FIELD — generic required / whitespace / length / select / time
 */

import { MAX_SQUAD_SIZE, SQUAD_SIZE_ERROR, clampSquadSize } from './squad-size.mjs'
import {
  RETURN_BEFORE_DEPARTURE_ERROR,
  PAST_DATE_ERROR,
  assertFormTravelDatesNotPast,
  plannedTravelDatesErrorMessage,
  travelEndMinIso,
  travelStartMinIso,
  getLocalDateIso
} from './travel-date-bounds.mjs'

export const INVALID_DATE_RANGE_CODE = 'INVALID_DATE_RANGE'
export const PAST_TRAVEL_DATE_CODE = 'PAST_TRAVEL_DATE'
export const INVALID_PERSON_NAME_CODE = 'INVALID_PERSON_NAME'
export const INVALID_EMAIL_CODE = 'INVALID_EMAIL'
export const INVALID_PHONE_CODE = 'INVALID_PHONE'
export const INVALID_GROUP_SIZE_CODE = 'INVALID_GROUP_SIZE'
export const INVALID_ROUNDS_CODE = 'INVALID_ROUNDS'
export const INVALID_NIGHTS_CODE = 'INVALID_NIGHTS'
export const INVALID_FIELD_CODE = 'INVALID_FIELD'

export const HOMEWARD_ADJUSTED_MESSAGE =
  'We updated the homeward date so it is on or after your tee-off / arrival date.'

export const NAME_LETTERS_ERROR =
  'Please use letters only for first name and surname (spaces, hyphens and apostrophes are fine).'

export const EMAIL_FORMAT_ERROR = 'Please enter a valid email address.'

export const REQUIRED_FIELD_ERROR =
  'Please complete all required fields — empty or spaces-only values are not accepted.'

export const MESSAGE_TOO_LONG_ERROR = 'Please keep your message under 4,000 characters.'

export const ROUNDS_EXCEED_DAYS_ERROR =
  'Rounds of golf cannot exceed the number of days in your trip. Shorten the rounds or extend the dates.'

export const NIGHTS_MISMATCH_ERROR =
  'Nights should match the span between your arrival and homeward dates.'

export const PICKUP_OUTSIDE_TRIP_ERROR =
  'Transfer / pickup date must fall within your trip dates (arrival through homeward).'

export const TEE_OFF_OUTSIDE_TRIP_ERROR = 'Tee-off date must fall within your trip dates.'

export const GOLFERS_EXCEED_GROUP_ERROR =
  'Number of golfers cannot be more than the total group size.'

export const NOTES_MAX_LEN = 4000
export const MIN_SQUAD = 1
export { MAX_SQUAD_SIZE, SQUAD_SIZE_ERROR }

const ISO_LEN = 10
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** Letters (any script), spaces, hyphen, apostrophe — no digits or symbols. */
const PERSON_NAME_RE = /^[\p{L}]+(?:[\s'\-][\p{L}]+)*$/u

const str = (fields, key) => {
  const v = fields?.[key]
  if (typeof v === 'string') return v.trim()
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  return ''
}

const firstPresent = (fields, keys) => {
  for (const key of keys) {
    const v = str(fields, key)
    if (v) return { key, value: v }
  }
  return { key: '', value: '' }
}

export const parsePeopleCount = (raw) => {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (!Number.isInteger(raw)) return null
    return raw
  }
  if (typeof raw !== 'string') return null
  const t = raw.trim()
  if (!t) return null
  if (!/^\d+(\s|$)/.test(t) && !/^\d+$/.test(t)) {
    // reject decimals like "4.5 golfers"
    if (/\d+\.\d+/.test(t)) return null
  }
  if (/\./.test(t)) return null
  const m = t.match(/^(\d+)/)
  if (!m) return null
  return Number(m[1])
}

export const tripNightSpan = (fromIso, toIso) => {
  const a = String(fromIso ?? '').trim().slice(0, ISO_LEN)
  const b = String(toIso ?? '').trim().slice(0, ISO_LEN)
  if (!YMD_RE.test(a) || !YMD_RE.test(b)) return null
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  const start = Date.UTC(ay, am - 1, ad)
  const end = Date.UTC(by, bm - 1, bd)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null
  return Math.round((end - start) / 86400000)
}

export const tripDayCount = (fromIso, toIso) => {
  const nights = tripNightSpan(fromIso, toIso)
  if (nights == null) return null
  return nights + 1
}

/**
 * When tee-off/arrival moves after the current homeward date, bump homeward to the new minimum.
 * @returns {{ end: string, adjusted: boolean, message: string | null }}
 */
export const reconcileTravelEndDate = (startIso, endIso, now = new Date()) => {
  const start = String(startIso ?? '').trim().slice(0, ISO_LEN)
  const end = String(endIso ?? '').trim().slice(0, ISO_LEN)
  if (!YMD_RE.test(start)) {
    return { end: end && YMD_RE.test(end) ? end : '', adjusted: false, message: null }
  }
  const endMin = travelEndMinIso(start, now)
  if (!end || !YMD_RE.test(end)) {
    return { end: '', adjusted: false, message: null }
  }
  if (end < endMin) {
    return { end: endMin, adjusted: true, message: HOMEWARD_ADJUSTED_MESSAGE }
  }
  return { end, adjusted: false, message: null }
}

export const validatePersonNamePart = (raw, label = 'Name') => {
  const cleaned = String(raw ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
  if (!cleaned) {
    return { ok: false, code: INVALID_FIELD_CODE, message: `Please enter your ${label.toLowerCase()}.` }
  }
  if (!PERSON_NAME_RE.test(cleaned)) {
    return { ok: false, code: INVALID_PERSON_NAME_CODE, message: NAME_LETTERS_ERROR }
  }
  if (cleaned.length > 40) {
    return {
      ok: false,
      code: INVALID_FIELD_CODE,
      message: `${label} is too long — please keep it under 40 characters.`
    }
  }
  return { ok: true, value: cleaned }
}

export const validateEmailFormat = (raw, { required = true } = {}) => {
  const email = String(raw ?? '').trim().toLowerCase()
  if (!email) {
    if (!required) return { ok: true, value: '' }
    return { ok: false, code: INVALID_EMAIL_CODE, message: EMAIL_FORMAT_ERROR }
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, code: INVALID_EMAIL_CODE, message: EMAIL_FORMAT_ERROR }
  }
  if (email.length > 254) {
    return { ok: false, code: INVALID_EMAIL_CODE, message: EMAIL_FORMAT_ERROR }
  }
  return { ok: true, value: email }
}

export const validateRequiredTrimmed = (raw, label = 'This field') => {
  const v = String(raw ?? '').trim()
  if (!v) {
    return { ok: false, code: INVALID_FIELD_CODE, message: `${label} is required.` }
  }
  return { ok: true, value: v }
}

export const validateNotesLength = (raw) => {
  const v = String(raw ?? '')
  if (v.length > NOTES_MAX_LEN) {
    return { ok: false, code: INVALID_FIELD_CODE, message: MESSAGE_TOO_LONG_ERROR }
  }
  return { ok: true, value: v.trim() }
}

export const validateGroupSizeValue = (raw, { allowZero = false, label = 'Group size' } = {}) => {
  const t = String(raw ?? '').trim()
  if (!t) {
    return { ok: false, code: INVALID_GROUP_SIZE_CODE, message: `Please select a ${label.toLowerCase()}.` }
  }
  if (/\./.test(t) || /[^\d\sA-Za-z\-+]/.test(t.replace(/\s*(golfers?|passengers?|guests?)\s*$/i, ''))) {
    // allow "4 golfers" but not "4.5" or "-1"
  }
  const n = parsePeopleCount(t)
  if (n == null || !Number.isInteger(n)) {
    return {
      ok: false,
      code: INVALID_GROUP_SIZE_CODE,
      message: `${label} must be a whole number (no decimals).`
    }
  }
  const min = allowZero ? 0 : MIN_SQUAD
  if (n < min || n > MAX_SQUAD_SIZE) {
    return { ok: false, code: INVALID_GROUP_SIZE_CODE, message: SQUAD_SIZE_ERROR }
  }
  return { ok: true, value: n }
}

/**
 * Classify a travel date pair error for API `error.code`.
 * @returns {{ ok: true } | { ok: false, code: string, message: string }}
 */
export const classifyTravelDatePair = (fromIso, toIso, now = new Date()) => {
  const df = String(fromIso ?? '').trim().slice(0, ISO_LEN)
  const dt = String(toIso ?? '').trim().slice(0, ISO_LEN)
  if (!df && !dt) return { ok: true }
  if (df && !YMD_RE.test(df)) {
    return { ok: false, code: INVALID_FIELD_CODE, message: 'Please choose a valid arrival / tee-off date.' }
  }
  if (dt && !YMD_RE.test(dt)) {
    return { ok: false, code: INVALID_FIELD_CODE, message: 'Please choose a valid homeward / return date.' }
  }
  if (df && dt) {
    const msg = plannedTravelDatesErrorMessage(df, dt, now)
    if (!msg) return { ok: true }
    if (msg === RETURN_BEFORE_DEPARTURE_ERROR) {
      return { ok: false, code: INVALID_DATE_RANGE_CODE, message: msg }
    }
    return { ok: false, code: PAST_TRAVEL_DATE_CODE, message: msg }
  }
  const single = df || dt
  const today = getLocalDateIso(now)
  if (single < today) {
    return { ok: false, code: PAST_TRAVEL_DATE_CODE, message: PAST_DATE_ERROR }
  }
  return { ok: true }
}

/**
 * Full logical scan of enquiry formPayload.fields (+ optional top-level name parts).
 * @returns {{ ok: true } | { ok: false, code: string, message: string }}
 */
export const assertLogicalEnquiryFields = (fields, now = new Date()) => {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    return { ok: true }
  }

  const dateScan = assertFormTravelDatesNotPast(fields, now)
  if (dateScan) {
    const from = firstPresent(fields, [
      '_travelDateFrom',
      'Travel start date',
      'Start date',
      'Arrival date',
      'Landing date',
      'travelDateFrom'
    ]).value
    const to = firstPresent(fields, [
      '_travelDateTo',
      'Travel end date',
      'End date',
      'Departure date',
      'Return date',
      'Homeward date',
      'travelDateTo'
    ]).value
    if (from && to) {
      const classified = classifyTravelDatePair(from, to, now)
      if (!classified.ok) return classified
    }
    if (dateScan === RETURN_BEFORE_DEPARTURE_ERROR) {
      return { ok: false, code: INVALID_DATE_RANGE_CODE, message: dateScan }
    }
    return { ok: false, code: PAST_TRAVEL_DATE_CODE, message: dateScan }
  }

  const from = firstPresent(fields, [
    '_travelDateFrom',
    'Travel start date',
    'Start date',
    'Arrival date',
    'Landing date',
    'travelDateFrom'
  ]).value
  const to = firstPresent(fields, [
    '_travelDateTo',
    'Travel end date',
    'End date',
    'Departure date',
    'Return date',
    'Homeward date',
    'travelDateTo'
  ]).value

  if (from && to) {
    const classified = classifyTravelDatePair(from, to, now)
    if (!classified.ok) return classified
  }

  // Nights must not exceed the arrival→homeward span (shorter stays inside a window are fine).
  const nightsRaw =
    str(fields, 'Nights') || str(fields, '_bundleNights') || str(fields, 'bundleNights')
  if (nightsRaw && from && to) {
    const nights = parsePeopleCount(nightsRaw)
    const span = tripNightSpan(from, to)
    if (nights != null && span != null && nights > span) {
      return { ok: false, code: INVALID_NIGHTS_CODE, message: NIGHTS_MISMATCH_ERROR }
    }
  }

  // Rounds vs trip days
  const roundsRaw =
    str(fields, 'Rounds') || str(fields, '_bundleRounds') || str(fields, 'Rounds of golf')
  if (roundsRaw && from && to) {
    const rounds = parsePeopleCount(roundsRaw)
    const days = tripDayCount(from, to)
    if (rounds != null && days != null && rounds > days) {
      return { ok: false, code: INVALID_ROUNDS_CODE, message: ROUNDS_EXCEED_DAYS_ERROR }
    }
  }
  if (roundsRaw && !to && from && nightsRaw) {
    const rounds = parsePeopleCount(roundsRaw)
    const nights = parsePeopleCount(nightsRaw)
    if (rounds != null && nights != null && rounds > nights + 1) {
      return { ok: false, code: INVALID_ROUNDS_CODE, message: ROUNDS_EXCEED_DAYS_ERROR }
    }
  }

  // Pickup / collection / landing within trip
  const pickupDate = firstPresent(fields, [
    'Collection timing',
    'Service date (already here)',
    'Landing date',
    'Arrival date',
    '_collectionAt'
  ]).value
  if (pickupDate && from && to) {
    const day = pickupDate.includes('T') ? pickupDate.slice(0, 10) : pickupDate.slice(0, 10)
    if (YMD_RE.test(day) && (day < from.slice(0, 10) || day > to.slice(0, 10))) {
      return { ok: false, code: INVALID_DATE_RANGE_CODE, message: PICKUP_OUTSIDE_TRIP_ERROR }
    }
  }

  // Golfers <= group size
  const golfers = parsePeopleCount(
    str(fields, 'Golfers') || str(fields, 'Number of golfers') || str(fields, 'groupSize')
  )
  const group =
    parsePeopleCount(str(fields, 'Group size') || str(fields, 'Party size') || str(fields, 'Guests')) ||
    parsePeopleCount(str(fields, '_pax') || str(fields, 'Passengers'))
  const nonGolfers = parsePeopleCount(str(fields, 'Non-golfers'))
  if (golfers != null && group != null && golfers > group) {
    return { ok: false, code: INVALID_GROUP_SIZE_CODE, message: GOLFERS_EXCEED_GROUP_ERROR }
  }
  if (golfers != null && nonGolfers != null && group == null) {
    const total = golfers + nonGolfers
    if (total > MAX_SQUAD_SIZE) {
      return { ok: false, code: INVALID_GROUP_SIZE_CODE, message: SQUAD_SIZE_ERROR }
    }
  }

  // Party size fields alone
  for (const key of ['Golfers', 'Passengers', 'Group size', 'Party size', '_pax', 'groupSize']) {
    const raw = str(fields, key)
    if (!raw) continue
    const allowZero = key === 'Non-golfers'
    const check = validateGroupSizeValue(raw, { allowZero, label: key === '_pax' ? 'Passengers' : key })
    if (!check.ok) return check
  }

  // Notes / message length
  for (const key of Object.keys(fields)) {
    if (!/notes|message|brief|comment|request/i.test(key)) continue
    const v = fields[key]
    if (typeof v === 'string' && v.length > NOTES_MAX_LEN) {
      return { ok: false, code: INVALID_FIELD_CODE, message: MESSAGE_TOO_LONG_ERROR }
    }
  }

  // Reject [object Object] / non-string leftovers that coerce badly
  for (const [key, raw] of Object.entries(fields)) {
    if (raw == null) continue
    if (typeof raw === 'object') {
      return {
        ok: false,
        code: INVALID_FIELD_CODE,
        message: `Field “${key}” is not a valid text value.`
      }
    }
    if (typeof raw === 'string' && raw.trim() === '[object Object]') {
      return {
        ok: false,
        code: INVALID_FIELD_CODE,
        message: `Field “${key}” is not a valid text value.`
      }
    }
  }

  return { ok: true }
}

/**
 * Client helper: contact block before submit.
 */
export const validateCaptainContact = ({
  firstName,
  surname,
  email,
  phoneWhatsApp,
  emailRequired = true,
  validatePhone
}) => {
  const first = validatePersonNamePart(firstName, 'First name')
  if (!first.ok) return first
  const last = validatePersonNamePart(surname, 'Surname')
  if (!last.ok) return last
  const mail = validateEmailFormat(email, { required: emailRequired })
  if (!mail.ok) return mail
  if (typeof validatePhone === 'function') {
    const phone = validatePhone(phoneWhatsApp)
    if (!phone.ok) {
      return { ok: false, code: INVALID_PHONE_CODE, message: phone.message }
    }
  }
  return {
    ok: true,
    firstName: first.value,
    surname: last.value,
    email: mail.value
  }
}

export { travelStartMinIso, travelEndMinIso, clampSquadSize }
