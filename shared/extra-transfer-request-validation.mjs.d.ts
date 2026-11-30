export const EXTRA_TRANSFER_PLACE_KINDS: readonly ['hotel', 'golf_course', 'airport', 'other']
export const EXTRA_TRANSFER_REASONS: readonly ['', 'night_out', 'golf', 'airport', 'restaurant', 'other']
export const EXTRA_TRANSFER_STATUSES: readonly ['new', 'priced', 'confirmed', 'declined', 'paid']

export const FROM_EQUALS_TO_ERROR: string
export const FLIGHT_REQUIRED_ERROR: string
export const OUTSIDE_TRIP_WARNING: string
export const PLACE_OTHER_REQUIRED_ERROR: string
export const PLACE_COURSE_REQUIRED_ERROR: string
export const TO_REQUIRED_ERROR: string

export function extraTransferOutsideTripWarning(
  transferDate: string,
  tripFrom: string | null | undefined,
  tripTo: string | null | undefined
): string | null

export function assertExtraTransferRequestPayload(
  input: Record<string, unknown>,
  opts?: { now?: Date; maxPassengers?: number | null }
):
  | { ok: true; value: Record<string, unknown>; warning: string | null }
  | { ok: false; code: string; message: string }

export function isMissingExtraTransferRequestsError(error: unknown): boolean
