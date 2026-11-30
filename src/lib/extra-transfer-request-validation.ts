/**
 * Client mirror of `shared/extra-transfer-request-validation.mjs`.
 */
import * as raw from '../../shared/extra-transfer-request-validation.mjs'

export const EXTRA_TRANSFER_PLACE_KINDS = raw.EXTRA_TRANSFER_PLACE_KINDS as readonly [
  'hotel',
  'golf_course',
  'airport',
  'other'
]
export const EXTRA_TRANSFER_REASONS = raw.EXTRA_TRANSFER_REASONS as readonly [
  '',
  'night_out',
  'golf',
  'airport',
  'restaurant',
  'other'
]
export const EXTRA_TRANSFER_STATUSES = raw.EXTRA_TRANSFER_STATUSES as readonly [
  'new',
  'priced',
  'confirmed',
  'declined',
  'paid',
  'refunded',
  'cancelled_unpaid'
]

export const FROM_EQUALS_TO_ERROR = String(raw.FROM_EQUALS_TO_ERROR)
export const FLIGHT_REQUIRED_ERROR = String(raw.FLIGHT_REQUIRED_ERROR)
export const OUTSIDE_TRIP_WARNING = String(raw.OUTSIDE_TRIP_WARNING)
export const PLACE_OTHER_REQUIRED_ERROR = String(raw.PLACE_OTHER_REQUIRED_ERROR)
export const PLACE_COURSE_REQUIRED_ERROR = String(raw.PLACE_COURSE_REQUIRED_ERROR)
export const TO_REQUIRED_ERROR = String(raw.TO_REQUIRED_ERROR)

export const extraTransferOutsideTripWarning = raw.extraTransferOutsideTripWarning as (
  transferDate: string,
  tripFrom: string | null | undefined,
  tripTo: string | null | undefined
) => string | null

export const assertExtraTransferRequestPayload = raw.assertExtraTransferRequestPayload as (
  input: Record<string, unknown>,
  opts?: { now?: Date; maxPassengers?: number | null }
) =>
  | { ok: true; value: Record<string, unknown>; warning: string | null }
  | { ok: false; code: string; message: string }

export const isMissingExtraTransferRequestsError = raw.isMissingExtraTransferRequestsError as (
  error: unknown
) => boolean

export type ExtraTransferPlaceKind = 'hotel' | 'golf_course' | 'airport' | 'other'
export type ExtraTransferReason = '' | 'night_out' | 'golf' | 'airport' | 'restaurant' | 'other'
export type ExtraTransferStatus =
  | 'new'
  | 'priced'
  | 'confirmed'
  | 'declined'
  | 'paid'
  | 'refunded'
  | 'cancelled_unpaid'

export type ExtraTransferRequestRow = {
  readonly id: string
  readonly owner_id: string
  readonly transfer_date: string
  readonly pickup_hour: number
  readonly pickup_minute: number
  readonly passengers: number
  readonly from_kind: ExtraTransferPlaceKind
  readonly from_label: string
  readonly from_detail: string
  readonly from_lat: number | null
  readonly from_lng: number | null
  readonly to_kind: ExtraTransferPlaceKind
  readonly to_label: string
  readonly to_detail: string
  readonly to_lat: number | null
  readonly to_lng: number | null
  readonly reason: string
  readonly notes: string
  readonly flight_number: string
  readonly approx_drive_minutes: number | null
  readonly status: ExtraTransferStatus
  readonly client_price_eur: number | null
  readonly price_sent_at: string | null
  readonly customer_accepted_at: string | null
  readonly enquiry_reference_id: string | null
  readonly trip_date_from: string | null
  readonly trip_date_to: string | null
  readonly created_at: string
  readonly updated_at: string
  readonly admin_price_eur?: number | null
  readonly admin_note?: string | null
}
