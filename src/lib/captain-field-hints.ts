/**
 * Golf-captain field hints — speech-bubble tips for key enquiry fields.
 * Shown once per field per session; max one visible at a time (enforced by the component).
 */

export const CAPTAIN_HINT_SESSION_PREFIX = 'gsol-captain-hint-seen-v1:'

/** Stable field keys used across forms (not payload keys). */
export type CaptainHintFieldId =
  | 'fullName'
  | 'email'
  | 'phone'
  | 'golfers'
  | 'passengers'
  | 'travelDateFrom'
  | 'travelDateTo'
  | 'arrivalDate'
  | 'arrivalTime'
  | 'collectionTime'
  | 'destination'
  | 'notes'
  | 'groupSize'
  | 'flightNo'
  | 'bestTime'

export const CAPTAIN_HINTS: Record<CaptainHintFieldId, string> = {
  fullName: 'Captain, what name should we put on the trip desk?',
  email: 'Captain, where should we send the plan — inbox for the group lead?',
  phone: 'Captain, your mobile is the trip key — we WhatsApp updates here.',
  golfers: 'Captain, how many in your four-balls (and extras)?',
  passengers: 'Captain, how many riding with the bags?',
  groupSize: 'Captain, name your squad size for the week.',
  travelDateFrom: 'Captain, pick your tee-off week start — from today onwards.',
  travelDateTo: 'Captain, when does the squad head home?',
  arrivalDate: 'Captain, which day do you land at Málaga?',
  arrivalTime: 'Captain, roughly when do you clear arrivals?',
  collectionTime: 'Captain, when should the driver collect you?',
  destination: 'Captain, hotel or villa drop-off — where are you based?',
  notes: 'Captain, any course wishes, twin rooms, or flight quirks?',
  flightNo: 'Captain, drop the flight number if you have it — helps the meet & greet.',
  bestTime: 'Captain, when’s a good window to catch you?'
}

export function captainHintSeenKey(fieldId: string): string {
  return `${CAPTAIN_HINT_SESSION_PREFIX}${fieldId}`
}

export function readCaptainHintSeen(fieldId: string): boolean {
  if (typeof window === 'undefined') return true
  try {
    return window.sessionStorage.getItem(captainHintSeenKey(fieldId)) === '1'
  } catch {
    return true
  }
}

export function writeCaptainHintSeen(fieldId: string): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(captainHintSeenKey(fieldId), '1')
  } catch {
    /* private mode / quota */
  }
}
