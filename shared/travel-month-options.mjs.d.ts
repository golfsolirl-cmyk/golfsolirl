export const TRAVEL_SEASON_MONTHS: readonly number[]
export const TRAVEL_MONTH_NAMES: readonly string[]
export const FLEXIBLE_TRAVEL_MONTH_VALUE: string
export const FLEXIBLE_TRAVEL_MONTH_LABEL: string
export const PAST_TRAVEL_MONTH_ERROR: string

export function getCurrentYearMonth(now?: Date, timeZone?: string): string

export function buildTravelMonthOptions(
  now?: Date,
  timeZone?: string
): ReadonlyArray<{ readonly value: string; readonly label: string }>

export function isAllowedTravelMonthValue(raw: unknown, now?: Date, timeZone?: string): boolean

export function pastTravelMonthErrorMessage(
  raw: unknown,
  now?: Date,
  timeZone?: string
): string | null

export function assertFormTravelMonthNotPast(
  fields: unknown,
  now?: Date
): string | null
