/**
 * Client mirror of `shared/form-logical-validation.mjs`.
 * Uses namespace import because `*.mjs` ambient types are untyped.
 */
import * as raw from '../../shared/form-logical-validation.mjs'
import { travelEndMinIso as travelEndMinIsoLocal, travelStartMinIso as travelStartMinIsoLocal } from './travel-date-bounds'

export const INVALID_DATE_RANGE_CODE = String(raw.INVALID_DATE_RANGE_CODE)
export const PAST_TRAVEL_DATE_CODE = String(raw.PAST_TRAVEL_DATE_CODE)
export const INVALID_PERSON_NAME_CODE = String(raw.INVALID_PERSON_NAME_CODE)
export const INVALID_EMAIL_CODE = String(raw.INVALID_EMAIL_CODE)
export const INVALID_PHONE_CODE = String(raw.INVALID_PHONE_CODE)
export const INVALID_GROUP_SIZE_CODE = String(raw.INVALID_GROUP_SIZE_CODE)
export const INVALID_ROUNDS_CODE = String(raw.INVALID_ROUNDS_CODE)
export const INVALID_NIGHTS_CODE = String(raw.INVALID_NIGHTS_CODE)
export const INVALID_FIELD_CODE = String(raw.INVALID_FIELD_CODE)

export const HOMEWARD_ADJUSTED_MESSAGE = String(raw.HOMEWARD_ADJUSTED_MESSAGE)
export const NAME_LETTERS_ERROR = String(raw.NAME_LETTERS_ERROR)
export const EMAIL_FORMAT_ERROR = String(raw.EMAIL_FORMAT_ERROR)
export const REQUIRED_FIELD_ERROR = String(raw.REQUIRED_FIELD_ERROR)
export const MESSAGE_TOO_LONG_ERROR = String(raw.MESSAGE_TOO_LONG_ERROR)
export const ROUNDS_EXCEED_DAYS_ERROR = String(raw.ROUNDS_EXCEED_DAYS_ERROR)
export const NIGHTS_MISMATCH_ERROR = String(raw.NIGHTS_MISMATCH_ERROR)
export const PICKUP_OUTSIDE_TRIP_ERROR = String(raw.PICKUP_OUTSIDE_TRIP_ERROR)
export const TEE_OFF_OUTSIDE_TRIP_ERROR = String(raw.TEE_OFF_OUTSIDE_TRIP_ERROR)
export const GOLFERS_EXCEED_GROUP_ERROR = String(raw.GOLFERS_EXCEED_GROUP_ERROR)
export const NOTES_MAX_LEN = Number(raw.NOTES_MAX_LEN)
export const MIN_SQUAD = Number(raw.MIN_SQUAD)
export const MAX_SQUAD_SIZE = Number(raw.MAX_SQUAD_SIZE)
export const SQUAD_SIZE_ERROR = String(raw.SQUAD_SIZE_ERROR)

export type LogicalValidationOk = {
  ok: true
  value?: string | number
  firstName?: string
  surname?: string
  email?: string
}
export type LogicalValidationErr = { ok: false; code: string; message: string }
export type LogicalValidationResult = LogicalValidationOk | LogicalValidationErr

export const parsePeopleCount = (rawValue: unknown): number | null =>
  raw.parsePeopleCount(rawValue) as number | null

export const tripNightSpan = (fromIso: string, toIso: string): number | null =>
  raw.tripNightSpan(fromIso, toIso) as number | null

export const tripDayCount = (fromIso: string, toIso: string): number | null =>
  raw.tripDayCount(fromIso, toIso) as number | null

export const reconcileTravelEndDate = (
  startIso: string,
  endIso: string,
  now?: Date
): { end: string; adjusted: boolean; message: string | null } =>
  raw.reconcileTravelEndDate(startIso, endIso, now) as {
    end: string
    adjusted: boolean
    message: string | null
  }

export const validatePersonNamePart = (value: string, label?: string): LogicalValidationResult =>
  raw.validatePersonNamePart(value, label) as LogicalValidationResult

export const validateEmailFormat = (
  value: string,
  opts?: { required?: boolean }
): LogicalValidationResult => raw.validateEmailFormat(value, opts) as LogicalValidationResult

export const validateRequiredTrimmed = (value: string, label?: string): LogicalValidationResult =>
  raw.validateRequiredTrimmed(value, label) as LogicalValidationResult

export const validateNotesLength = (value: string): LogicalValidationResult =>
  raw.validateNotesLength(value) as LogicalValidationResult

export const validateGroupSizeValue = (
  value: string,
  opts?: { allowZero?: boolean; label?: string }
): LogicalValidationResult => raw.validateGroupSizeValue(value, opts) as LogicalValidationResult

export const classifyTravelDatePair = (
  fromIso: string,
  toIso: string,
  now?: Date
): LogicalValidationResult => raw.classifyTravelDatePair(fromIso, toIso, now) as LogicalValidationResult

export const assertLogicalEnquiryFields = (
  fields: Record<string, unknown> | null | undefined,
  now?: Date
): LogicalValidationResult => raw.assertLogicalEnquiryFields(fields, now) as LogicalValidationResult

export const validateCaptainContact = (args: {
  firstName: string
  surname: string
  email: string
  phoneWhatsApp: string
  emailRequired?: boolean
  validatePhone?: (rawPhone: string) => { ok: true; phoneE164: string } | { ok: false; message: string }
}): LogicalValidationResult => raw.validateCaptainContact(args) as LogicalValidationResult

/** Prefer local TS helpers so client mins stay in sync with date inputs. */
export const travelStartMinIso = (now?: Date): string => travelStartMinIsoLocal(now)
export const travelEndMinIso = (travelStartIso: string, now?: Date): string =>
  travelEndMinIsoLocal(travelStartIso, now)

export const clampSquadSize = (
  n: number,
  opts?: { min?: number; max?: number; fallback?: number }
): number => raw.clampSquadSize(n, opts) as number
