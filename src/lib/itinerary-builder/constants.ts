import type {
  CartPref,
  CourseStyle,
  GroupKind,
  HandicapMix,
  HotelStarsPref,
  IrishAirport,
  ItineraryStepId,
  StayVibe,
  TeeWindow,
  TripDuration
} from './types'

export const ITINERARY_STEPS: readonly {
  readonly id: ItineraryStepId
  readonly progressLabel: string
  readonly title: string
  readonly lead: string
}[] = [
  {
    id: 'trip',
    progressLabel: 'The trip',
    title: 'Captain — who’s in the squad?',
    lead: 'Name the shape of the group and when you’re thinking of going — we’ll build the week around that.'
  },
  {
    id: 'golf',
    progressLabel: 'The golf',
    title: 'The golf — heart of the week',
    lead: 'Rounds, rest days, the courses you fancy, and how the four-balls like to play them.'
  },
  {
    id: 'base',
    progressLabel: 'The base',
    title: 'Where’s the squad staying?',
    lead: 'On the resort, near the courses, or in town for the bars — then pick a hotel or let us recommend.'
  },
  {
    id: 'transfers',
    progressLabel: 'Getting around',
    title: 'Getting around',
    lead: 'Meet & Greet by Irish drivers at Arrivals, course runs, and the journey home.'
  },
  {
    id: 'extras',
    progressLabel: 'Extras',
    title: 'Any extras, Captain?',
    lead: 'Club hire, a group dinner or prizegiving night — and anything else we should know.'
  },
  {
    id: 'glance',
    progressLabel: 'Your trip',
    title: 'The week at a glance',
    lead: 'A day-by-day sketch. Tweak any step, share it with the squad, or print it.'
  },
  {
    id: 'details',
    progressLabel: 'Send',
    title: 'Captain’s details',
    lead: 'We’ll take it from here — no prices on this page, just a clear brief for our Irish desk.'
  }
] as const

export const PROGRESS_STEP_IDS: readonly ItineraryStepId[] = [
  'trip',
  'golf',
  'base',
  'transfers',
  'extras',
  'glance'
]

/** UI tiles — `stag` intentionally omitted (legacy id still valid on GroupKind). */
export const GROUP_KIND_OPTIONS: readonly { id: GroupKind; label: string; hint: string }[] = [
  { id: 'society', label: 'Club & society trips', hint: 'Club outing or society week' },
  { id: 'mates', label: "Friends' golf week", hint: 'A group of friends on the Costa' },
  { id: 'couple', label: 'Couple', hint: 'Two of you — golf optional for one' },
  { id: 'birthday', label: 'Milestone birthday golf trip', hint: 'Marking a big one on the Costa' },
  { id: 'corporate', label: 'Corporate golf break', hint: 'Work trip with rounds at the centre' }
]

/** Labels for enquiry/admin display, including legacy `stag`. */
export const GROUP_KIND_LABELS: Record<GroupKind, string> = {
  society: 'Club & society trips',
  mates: "Friends' golf week",
  couple: 'Couple',
  stag: "Friends' golf week",
  birthday: 'Milestone birthday golf trip',
  corporate: 'Corporate golf break'
}

export const DURATION_OPTIONS: readonly { id: TripDuration; label: string; hint: string; nights: number }[] = [
  { id: 'long_weekend', label: 'Long weekend', hint: '3–4 nights', nights: 3 },
  { id: 'week', label: 'A week', hint: 'About 7 nights', nights: 7 },
  { id: 'custom', label: 'Custom', hint: 'You set the nights', nights: 5 }
]

export const HANDICAP_OPTIONS: readonly { id: HandicapMix; label: string; hint: string }[] = [
  { id: 'mixed', label: 'Mixed handicaps', hint: 'A bit of everything in the group' },
  { id: 'low', label: 'Low handicappers', hint: 'Serious golfers who want a proper test' },
  { id: 'high_beginners', label: 'High handicaps & beginners', hint: 'Fun, fair, and enjoyable' }
]

export const IRISH_AIRPORTS: readonly { id: IrishAirport; label: string }[] = [
  { id: 'DUB', label: 'Dublin (DUB)' },
  { id: 'ORK', label: 'Cork (ORK)' },
  { id: 'SNN', label: 'Shannon (SNN)' },
  { id: 'NOC', label: 'Knock (NOC)' },
  { id: 'BFS', label: 'Belfast (BFS)' }
]

export const COURSE_STYLE_OPTIONS: readonly { id: CourseStyle; label: string; hint: string }[] = [
  { id: 'championship', label: 'Bucket-list / championship', hint: 'The big names and proper tests' },
  { id: 'mix', label: 'A mix', hint: 'One headline round, the rest enjoyable' },
  { id: 'easy', label: 'Easy & enjoyable', hint: 'Fair, fun, group-friendly layouts' }
]

export const TEE_WINDOW_OPTIONS: readonly { id: TeeWindow; label: string; hint: string }[] = [
  { id: 'morning', label: 'Morning', hint: 'Early tee, afternoon free' },
  { id: 'midday', label: 'Midday', hint: 'Around the middle of the day' },
  { id: 'afternoon', label: 'Afternoon', hint: 'Later tee, easier mornings' }
]

export const CART_PREF_OPTIONS: readonly { id: CartPref; label: string }[] = [
  { id: 'buggy', label: 'Buggies' },
  { id: 'trolley', label: 'Trolleys' },
  { id: 'either', label: 'Either / mix' }
]

export const STAY_VIBE_OPTIONS: readonly { id: StayVibe; label: string; hint: string }[] = [
  { id: 'on_course', label: 'Stay on course', hint: 'Golf resort — walk to the first tee' },
  { id: 'near_courses', label: 'Near the courses', hint: 'Short hop to the golf each morning' },
  { id: 'in_town', label: 'In town', hint: 'Bars, restaurants, and a bit of buzz' }
]

export const HOTEL_STARS_OPTIONS: readonly { id: HotelStarsPref; label: string }[] = [
  { id: 'any', label: 'Any standard' },
  { id: '3', label: '3★' },
  { id: '4', label: '4★' },
  { id: '5', label: '5★' }
]

/** Squad size hard cap — every public form / planner step. */
export const MAX_SQUAD_SIZE = 8

export const GOLFER_COUNT_OPTIONS = Array.from({ length: MAX_SQUAD_SIZE }, (_, i) => i + 1)

export const NON_GOLFER_COUNT_OPTIONS = Array.from({ length: MAX_SQUAD_SIZE + 1 }, (_, i) => i)

export function clampSquadGolfers(n: number, fallback = 4): number {
  if (!Number.isFinite(n)) return Math.min(MAX_SQUAD_SIZE, Math.max(1, fallback))
  return Math.min(MAX_SQUAD_SIZE, Math.max(1, Math.round(n)))
}

export function clampSquadNonGolfers(n: number, golfers: number): number {
  const g = clampSquadGolfers(golfers)
  const maxNon = Math.max(0, MAX_SQUAD_SIZE - g)
  if (!Number.isFinite(n)) return 0
  return Math.min(maxNon, Math.max(0, Math.round(n)))
}

export const ROUND_COUNT_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1)

export const MONTH_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'flexible', label: 'Flexible / not sure yet' },
  { value: '2026-03', label: 'March 2026' },
  { value: '2026-04', label: 'April 2026' },
  { value: '2026-05', label: 'May 2026' },
  { value: '2026-06', label: 'June 2026' },
  { value: '2026-07', label: 'July 2026' },
  { value: '2026-08', label: 'August 2026' },
  { value: '2026-09', label: 'September 2026' },
  { value: '2026-10', label: 'October 2026' },
  { value: '2026-11', label: 'November 2026' },
  { value: '2027-03', label: 'March 2027' },
  { value: '2027-04', label: 'April 2027' },
  { value: '2027-05', label: 'May 2027' },
  { value: '2027-09', label: 'September 2027' },
  { value: '2027-10', label: 'October 2027' }
]

export const BEST_TIME_OPTIONS = [
  'Morning',
  'Lunchtime',
  'Afternoon',
  'Evening',
  'Any time'
] as const

/** localStorage key for Add-to-my-trip pins from /golf-courses and /accommodation. */
export const TRIP_PINS_STORAGE_KEY = 'gsol-trip-pins-v1'

/** Hash prefix for shareable plans. */
export const SHARE_HASH_PREFIX = 'ib='
