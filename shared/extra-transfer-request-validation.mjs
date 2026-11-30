/**
 * Shared validation for portal extra transfer requests (already-booked customers).
 * Used by the API and mirrored by `src/lib/extra-transfer-request-validation.ts`.
 */

import { MAX_SQUAD_SIZE, SQUAD_SIZE_ERROR } from './squad-size.mjs'
import { getLocalDateIso, PAST_DATE_ERROR } from './travel-date-bounds.mjs'
import {
  INVALID_DATE_RANGE_CODE,
  INVALID_FIELD_CODE,
  INVALID_GROUP_SIZE_CODE,
  NOTES_MAX_LEN,
  PAST_TRAVEL_DATE_CODE,
  PICKUP_OUTSIDE_TRIP_ERROR,
  REQUIRED_FIELD_ERROR
} from './form-logical-validation.mjs'

export const EXTRA_TRANSFER_PLACE_KINDS = /** @type {const} */ ([
  'hotel',
  'golf_course',
  'airport',
  'other'
])

export const EXTRA_TRANSFER_REASONS = /** @type {const} */ ([
  '',
  'night_out',
  'golf',
  'airport',
  'restaurant',
  'other'
])

export const EXTRA_TRANSFER_STATUSES = /** @type {const} */ ([
  'new',
  'priced',
  'confirmed',
  'declined',
  'paid',
  'refunded',
  'cancelled_unpaid'
])

export const FROM_EQUALS_TO_ERROR = 'Pickup and drop-off cannot be the same place.'
export const FLIGHT_REQUIRED_ERROR = 'Add a flight number when Málaga Airport is on this run.'
export const OUTSIDE_TRIP_WARNING =
  'This date is outside the trip dates we have on file — we can still price it, but double-check with the desk if you are unsure.'
export const PLACE_OTHER_REQUIRED_ERROR = 'Please enter the place or address for “Somewhere else”.'
export const PLACE_COURSE_REQUIRED_ERROR = 'Please choose which golf course.'
export const TO_REQUIRED_ERROR = 'Choose where you are going.'

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/

const trimStr = (v) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim())

const asInt = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v)
  if (typeof v === 'string' && v.trim() && /^-?\d+$/.test(v.trim())) return Number(v.trim())
  return null
}

const asCoord = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim()) {
    const n = Number(v.trim())
    return Number.isFinite(n) ? n : null
  }
  return null
}

const placeKey = (kind, label, detail) =>
  `${trimStr(kind).toLowerCase()}|${trimStr(label).toLowerCase()}|${trimStr(detail).toLowerCase()}`

/**
 * Soft check — date outside trip window (warning only).
 * @returns {string | null}
 */
export const extraTransferOutsideTripWarning = (transferDate, tripFrom, tripTo) => {
  const day = trimStr(transferDate).slice(0, 10)
  const from = trimStr(tripFrom).slice(0, 10)
  const to = trimStr(tripTo).slice(0, 10)
  if (!YMD_RE.test(day) || !YMD_RE.test(from) || !YMD_RE.test(to)) return null
  if (day < from || day > to) return OUTSIDE_TRIP_WARNING
  return null
}

/**
 * @param {Record<string, unknown>} input
 * @param {{ now?: Date, maxPassengers?: number | null }} [opts]
 * @returns {{ ok: true, value: Record<string, unknown>, warning: string | null } | { ok: false, code: string, message: string }}
 */
export const assertExtraTransferRequestPayload = (input, opts = {}) => {
  const now = opts.now instanceof Date ? opts.now : new Date()
  const raw = input && typeof input === 'object' ? input : {}

  const transferDate = trimStr(raw.transferDate || raw.transfer_date).slice(0, 10)
  if (!YMD_RE.test(transferDate)) {
    return { ok: false, code: INVALID_FIELD_CODE, message: REQUIRED_FIELD_ERROR }
  }
  const today = getLocalDateIso(now)
  if (transferDate < today) {
    return { ok: false, code: PAST_TRAVEL_DATE_CODE, message: PAST_DATE_ERROR }
  }

  const pickupHour = asInt(raw.pickupHour ?? raw.pickup_hour)
  const pickupMinute = asInt(raw.pickupMinute ?? raw.pickup_minute)
  if (pickupHour == null || pickupHour < 0 || pickupHour > 23) {
    return { ok: false, code: INVALID_FIELD_CODE, message: 'Choose a pickup hour.' }
  }
  if (pickupMinute == null || pickupMinute < 0 || pickupMinute > 59) {
    return { ok: false, code: INVALID_FIELD_CODE, message: 'Choose a pickup minute.' }
  }

  const maxPax =
    typeof opts.maxPassengers === 'number' && Number.isFinite(opts.maxPassengers) && opts.maxPassengers >= 1
      ? Math.min(MAX_SQUAD_SIZE, Math.round(opts.maxPassengers))
      : MAX_SQUAD_SIZE
  const passengers = asInt(raw.passengers)
  if (passengers == null || passengers < 1 || passengers > maxPax) {
    return {
      ok: false,
      code: INVALID_GROUP_SIZE_CODE,
      message: maxPax < MAX_SQUAD_SIZE
        ? `Passengers must be between 1 and your group size (${maxPax}).`
        : SQUAD_SIZE_ERROR
    }
  }

  const fromKind = trimStr(raw.fromKind || raw.from_kind)
  const toKind = trimStr(raw.toKind || raw.to_kind)
  if (!EXTRA_TRANSFER_PLACE_KINDS.includes(/** @type {*} */ (fromKind))) {
    return { ok: false, code: INVALID_FIELD_CODE, message: 'Choose a pickup place.' }
  }
  if (!EXTRA_TRANSFER_PLACE_KINDS.includes(/** @type {*} */ (toKind))) {
    return { ok: false, code: INVALID_FIELD_CODE, message: TO_REQUIRED_ERROR }
  }

  const fromLabel = trimStr(raw.fromLabel || raw.from_label)
  const toLabel = trimStr(raw.toLabel || raw.to_label)
  const fromDetail = trimStr(raw.fromDetail || raw.from_detail)
  const toDetail = trimStr(raw.toDetail || raw.to_detail)

  if (!fromLabel) {
    return { ok: false, code: INVALID_FIELD_CODE, message: 'Choose a pickup place.' }
  }
  if (!toLabel) {
    return { ok: false, code: INVALID_FIELD_CODE, message: TO_REQUIRED_ERROR }
  }
  if (fromKind === 'other' && !fromDetail) {
    return { ok: false, code: INVALID_FIELD_CODE, message: PLACE_OTHER_REQUIRED_ERROR }
  }
  if (toKind === 'other' && !toDetail) {
    return { ok: false, code: INVALID_FIELD_CODE, message: PLACE_OTHER_REQUIRED_ERROR }
  }
  if (fromKind === 'golf_course' && !fromDetail && !fromLabel) {
    return { ok: false, code: INVALID_FIELD_CODE, message: PLACE_COURSE_REQUIRED_ERROR }
  }
  if (toKind === 'golf_course' && !toDetail && !toLabel) {
    return { ok: false, code: INVALID_FIELD_CODE, message: PLACE_COURSE_REQUIRED_ERROR }
  }

  if (placeKey(fromKind, fromLabel, fromDetail) === placeKey(toKind, toLabel, toDetail)) {
    return { ok: false, code: INVALID_FIELD_CODE, message: FROM_EQUALS_TO_ERROR }
  }

  const reasonRaw = trimStr(raw.reason)
  const reason = reasonRaw || ''
  if (!EXTRA_TRANSFER_REASONS.includes(/** @type {*} */ (reason))) {
    return { ok: false, code: INVALID_FIELD_CODE, message: 'Choose a valid reason, or leave it blank.' }
  }

  const notes = trimStr(raw.notes)
  if (notes.length > NOTES_MAX_LEN) {
    return {
      ok: false,
      code: INVALID_FIELD_CODE,
      message: `Please keep notes under ${NOTES_MAX_LEN} characters.`
    }
  }

  const airportInvolved = fromKind === 'airport' || toKind === 'airport'
  const flightNumber = trimStr(raw.flightNumber || raw.flight_number).slice(0, 32)
  if (airportInvolved && !flightNumber) {
    return { ok: false, code: INVALID_FIELD_CODE, message: FLIGHT_REQUIRED_ERROR }
  }

  const tripFrom = trimStr(raw.tripDateFrom || raw.trip_date_from).slice(0, 10) || null
  const tripTo = trimStr(raw.tripDateTo || raw.trip_date_to).slice(0, 10) || null
  // Soft warning only — do not hard-fail (product: gentle warning if outside).
  const warning = extraTransferOutsideTripWarning(transferDate, tripFrom, tripTo)
  // Keep PICKUP_OUTSIDE_TRIP_ERROR available for callers that want a hard check.
  void PICKUP_OUTSIDE_TRIP_ERROR
  void INVALID_DATE_RANGE_CODE

  const fromLat = asCoord(raw.fromLat ?? raw.from_lat)
  const fromLng = asCoord(raw.fromLng ?? raw.from_lng)
  const toLat = asCoord(raw.toLat ?? raw.to_lat)
  const toLng = asCoord(raw.toLng ?? raw.to_lng)
  let approxDriveMinutes = asInt(raw.approxDriveMinutes ?? raw.approx_drive_minutes)
  if (approxDriveMinutes != null && (approxDriveMinutes < 1 || approxDriveMinutes > 24 * 60)) {
    approxDriveMinutes = null
  }

  const enquiryReferenceId = trimStr(raw.enquiryReferenceId || raw.enquiry_reference_id).slice(0, 64) || null

  return {
    ok: true,
    warning,
    value: {
      transfer_date: transferDate,
      pickup_hour: pickupHour,
      pickup_minute: pickupMinute,
      passengers,
      from_kind: fromKind,
      from_label: fromLabel.slice(0, 200),
      from_detail: fromDetail.slice(0, 400),
      from_lat: fromLat,
      from_lng: fromLng,
      to_kind: toKind,
      to_label: toLabel.slice(0, 200),
      to_detail: toDetail.slice(0, 400),
      to_lat: toLat,
      to_lng: toLng,
      reason,
      notes: notes.slice(0, NOTES_MAX_LEN),
      flight_number: airportInvolved ? flightNumber : '',
      approx_drive_minutes: approxDriveMinutes,
      enquiry_reference_id: enquiryReferenceId,
      trip_date_from: tripFrom && YMD_RE.test(tripFrom) ? tripFrom : null,
      trip_date_to: tripTo && YMD_RE.test(tripTo) ? tripTo : null
    }
  }
}

export const isMissingExtraTransferRequestsError = (error) => {
  if (!error) return false
  const m = String(error.message || error || '').toLowerCase()
  return (
    m.includes('portal_extra_transfer_requests') &&
    (m.includes('does not exist') || m.includes('schema cache') || m.includes('could not find'))
  )
}
