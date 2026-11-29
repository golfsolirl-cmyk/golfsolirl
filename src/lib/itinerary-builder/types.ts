/** Structured plan for the public Trip Itinerary Builder (`/plan-your-trip`). */

export const ITINERARY_PLAN_VERSION = 1 as const

export type ItineraryStepId =
  | 'trip'
  | 'golf'
  | 'base'
  | 'transfers'
  | 'extras'
  | 'glance'
  | 'details'

/** `stag` kept for legacy share hashes / stored plans; not offered in the UI. */
export type GroupKind = 'society' | 'mates' | 'couple' | 'stag' | 'birthday' | 'corporate'
export type TripDuration = 'long_weekend' | 'week' | 'custom'
export type HandicapMix = 'mixed' | 'low' | 'high_beginners'
export type IrishAirport = 'DUB' | 'ORK' | 'SNN' | 'NOC' | 'BFS'
export type CourseStyle = 'championship' | 'mix' | 'easy'
export type TeeWindow = 'morning' | 'midday' | 'afternoon'
export type CartPref = 'buggy' | 'trolley' | 'either'
export type StayVibe = 'on_course' | 'near_courses' | 'in_town'
export type HotelStarsPref = '3' | '4' | '5' | 'any'
export type CoursePickMode = 'pick' | 'suggest'
export type HotelPickMode = 'pick' | 'recommend'

/** One visual day on the glance timeline / email table. */
export type ItineraryDay = {
  readonly dayIndex: number
  readonly label: string
  readonly weekdayHint: string
  readonly kind: 'arrive' | 'golf' | 'rest' | 'depart' | 'mixed'
  readonly courseName: string | null
  readonly summary: string
}

export type ItineraryPlan = {
  readonly v: typeof ITINERARY_PLAN_VERSION
  groupKind: GroupKind | null
  golfers: number
  nonGolfers: number
  whenMonth: string
  /** Optional ISO arrival / week-start date for weather + admin timing. */
  travelDateFrom: string
  duration: TripDuration | null
  customNights: number
  departureAirport: IrishAirport | null
  handicapMix: HandicapMix | null
  rounds: number
  includeRestDays: boolean
  courseStyle: CourseStyle | null
  courseMode: CoursePickMode
  courses: string[]
  teeWindow: TeeWindow | null
  cartPref: CartPref | null
  groupCompetition: boolean
  stayVibe: StayVibe | null
  hotelStars: HotelStarsPref
  hotelMode: HotelPickMode
  hotel: string | null
  meetAndGreet: boolean
  airportHotelTransfer: boolean
  courseTransfers: boolean
  returnAirport: boolean
  clubTransport: boolean
  nightsOutTransfers: boolean
  clubHire: boolean
  groupDinner: boolean
  prizegiving: boolean
  extraNights: number
  notes: string
}

export function createEmptyItineraryPlan(): ItineraryPlan {
  return {
    v: ITINERARY_PLAN_VERSION,
    groupKind: null,
    golfers: 8,
    nonGolfers: 0,
    whenMonth: 'flexible',
    travelDateFrom: '',
    duration: 'long_weekend',
    customNights: 4,
    departureAirport: 'DUB',
    handicapMix: 'mixed',
    rounds: 3,
    includeRestDays: true,
    courseStyle: 'mix',
    courseMode: 'suggest',
    courses: [],
    teeWindow: 'morning',
    cartPref: 'either',
    groupCompetition: false,
    stayVibe: 'near_courses',
    hotelStars: 'any',
    hotelMode: 'recommend',
    hotel: null,
    meetAndGreet: true,
    airportHotelTransfer: true,
    courseTransfers: true,
    returnAirport: true,
    clubTransport: false,
    nightsOutTransfers: false,
    clubHire: false,
    groupDinner: false,
    prizegiving: false,
    extraNights: 0,
    notes: ''
  }
}
