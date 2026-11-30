export const INVALID_DATE_RANGE_CODE: 'INVALID_DATE_RANGE'
export const PAST_TRAVEL_DATE_CODE: 'PAST_TRAVEL_DATE'
export const INVALID_PERSON_NAME_CODE: 'INVALID_PERSON_NAME'
export const INVALID_EMAIL_CODE: 'INVALID_EMAIL'
export const INVALID_PHONE_CODE: 'INVALID_PHONE'
export const INVALID_GROUP_SIZE_CODE: 'INVALID_GROUP_SIZE'
export const INVALID_ROUNDS_CODE: 'INVALID_ROUNDS'
export const INVALID_NIGHTS_CODE: 'INVALID_NIGHTS'
export const INVALID_FIELD_CODE: 'INVALID_FIELD'

export const HOMEWARD_ADJUSTED_MESSAGE: string
export const NAME_LETTERS_ERROR: string
export const EMAIL_FORMAT_ERROR: string
export const REQUIRED_FIELD_ERROR: string
export const MESSAGE_TOO_LONG_ERROR: string
export const ROUNDS_EXCEED_DAYS_ERROR: string
export const NIGHTS_MISMATCH_ERROR: string
export const PICKUP_OUTSIDE_TRIP_ERROR: string
export const TEE_OFF_OUTSIDE_TRIP_ERROR: string
export const GOLFERS_EXCEED_GROUP_ERROR: string
export const NOTES_MAX_LEN: number
export const MIN_SQUAD: number
export const MAX_SQUAD_SIZE: number
export const SQUAD_SIZE_ERROR: string

export type LogicalValidationOk = { ok: true; value?: string | number; firstName?: string; surname?: string; email?: string }
export type LogicalValidationErr = { ok: false; code: string; message: string }
export type LogicalValidationResult = LogicalValidationOk | LogicalValidationErr

export function parsePeopleCount(raw: unknown): number | null
export function tripNightSpan(fromIso: string, toIso: string): number | null
export function tripDayCount(fromIso: string, toIso: string): number | null
export function reconcileTravelEndDate(
  startIso: string,
  endIso: string,
  now?: Date
): { end: string; adjusted: boolean; message: string | null }
export function validatePersonNamePart(raw: string, label?: string): LogicalValidationResult
export function validateEmailFormat(raw: string, opts?: { required?: boolean }): LogicalValidationResult
export function validateRequiredTrimmed(raw: string, label?: string): LogicalValidationResult
export function validateNotesLength(raw: string): LogicalValidationResult
export function validateGroupSizeValue(
  raw: string,
  opts?: { allowZero?: boolean; label?: string }
): LogicalValidationResult
export function classifyTravelDatePair(
  fromIso: string,
  toIso: string,
  now?: Date
): LogicalValidationResult
export function assertLogicalEnquiryFields(
  fields: Record<string, unknown> | null | undefined,
  now?: Date
): LogicalValidationResult
export function validateCaptainContact(args: {
  firstName: string
  surname: string
  email: string
  phoneWhatsApp: string
  emailRequired?: boolean
  validatePhone?: (raw: string) => { ok: true; phoneE164: string } | { ok: false; message: string }
}): LogicalValidationResult
export function travelStartMinIso(now?: Date): string
export function travelEndMinIso(travelStartIso: string, now?: Date): string
export function clampSquadSize(
  n: number,
  opts?: { min?: number; max?: number; fallback?: number }
): number
