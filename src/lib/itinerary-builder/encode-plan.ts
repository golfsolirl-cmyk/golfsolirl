import {
  SHARE_HASH_PREFIX,
  clampSquadGolfers,
  clampSquadNonGolfers
} from './constants'
import {
  createEmptyItineraryPlan,
  ITINERARY_PLAN_VERSION,
  type GroupKind,
  type ItineraryPlan
} from './types'
import { isKnownCourseName, isKnownHotelName } from './catalog'

const KNOWN_GROUP_KINDS: readonly GroupKind[] = [
  'society',
  'mates',
  'couple',
  'stag',
  'birthday',
  'corporate'
]

function normalizeGroupKind(raw: unknown): GroupKind | null {
  if (typeof raw !== 'string') return null
  if (!(KNOWN_GROUP_KINDS as readonly string[]).includes(raw)) return null
  // Legacy share payloads: keep id for admin compatibility, surface as friends week in UI.
  if (raw === 'stag') return 'mates'
  return raw as GroupKind
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  bytes.forEach((b) => {
    bin += String.fromCharCode(b)
  })
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(raw: string): Uint8Array | null {
  try {
    const padded = raw.replace(/-/g, '+').replace(/_/g, '/')
    const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4))
    const bin = atob(padded + pad)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

/** Compact share payload — keep keys short for URL length. */
type CompactPlan = Record<string, unknown>

function compact(plan: ItineraryPlan): CompactPlan {
  return {
    v: plan.v,
    gk: plan.groupKind,
    g: plan.golfers,
    ng: plan.nonGolfers,
    wm: plan.whenMonth,
    td: plan.travelDateFrom || undefined,
    du: plan.duration,
    cn: plan.customNights,
    da: plan.departureAirport,
    hm: plan.handicapMix,
    r: plan.rounds,
    rd: plan.includeRestDays ? 1 : 0,
    cs: plan.courseStyle,
    cm: plan.courseMode,
    c: plan.courses,
    tw: plan.teeWindow,
    cp: plan.cartPref,
    gc: plan.groupCompetition ? 1 : 0,
    sv: plan.stayVibe,
    hs: plan.hotelStars,
    hm2: plan.hotelMode,
    h: plan.hotel,
    mg: plan.meetAndGreet ? 1 : 0,
    aht: plan.airportHotelTransfer ? 1 : 0,
    ct: plan.courseTransfers ? 1 : 0,
    ra: plan.returnAirport ? 1 : 0,
    cl: plan.clubTransport ? 1 : 0,
    no: plan.nightsOutTransfers ? 1 : 0,
    ch: plan.clubHire ? 1 : 0,
    gd: plan.groupDinner ? 1 : 0,
    pg: plan.prizegiving ? 1 : 0,
    en: plan.extraNights,
    n: plan.notes.slice(0, 500)
  }
}

function expand(raw: CompactPlan): ItineraryPlan | null {
  const base = createEmptyItineraryPlan()
  if (raw.v !== ITINERARY_PLAN_VERSION && raw.v !== 1) return null

  const courses = Array.isArray(raw.c)
    ? (raw.c as unknown[]).filter((x): x is string => typeof x === 'string' && isKnownCourseName(x))
    : []
  const hotel =
    typeof raw.h === 'string' && raw.h.trim() && isKnownHotelName(raw.h) ? raw.h.trim() : null

  return {
    ...base,
    groupKind: normalizeGroupKind(raw.gk) ?? base.groupKind,
    golfers: typeof raw.g === 'number' ? clampSquadGolfers(raw.g, base.golfers) : base.golfers,
    nonGolfers:
      typeof raw.ng === 'number'
        ? clampSquadNonGolfers(
            raw.ng,
            typeof raw.g === 'number' ? clampSquadGolfers(raw.g, base.golfers) : base.golfers
          )
        : base.nonGolfers,
    whenMonth: typeof raw.wm === 'string' ? raw.wm : base.whenMonth,
    travelDateFrom:
      typeof raw.td === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.td.trim().slice(0, 10))
        ? raw.td.trim().slice(0, 10)
        : base.travelDateFrom,
    duration: (raw.du as ItineraryPlan['duration']) ?? base.duration,
    customNights: typeof raw.cn === 'number' ? Math.max(2, Math.min(14, raw.cn)) : base.customNights,
    departureAirport: (raw.da as ItineraryPlan['departureAirport']) ?? base.departureAirport,
    handicapMix: (raw.hm as ItineraryPlan['handicapMix']) ?? base.handicapMix,
    rounds: typeof raw.r === 'number' ? Math.max(1, Math.min(10, raw.r)) : base.rounds,
    includeRestDays: raw.rd === 0 ? false : true,
    courseStyle: (raw.cs as ItineraryPlan['courseStyle']) ?? base.courseStyle,
    courseMode: raw.cm === 'pick' ? 'pick' : 'suggest',
    courses,
    teeWindow: (raw.tw as ItineraryPlan['teeWindow']) ?? base.teeWindow,
    cartPref: (raw.cp as ItineraryPlan['cartPref']) ?? base.cartPref,
    groupCompetition: raw.gc === 1,
    stayVibe: (raw.sv as ItineraryPlan['stayVibe']) ?? base.stayVibe,
    hotelStars: (raw.hs as ItineraryPlan['hotelStars']) ?? base.hotelStars,
    hotelMode: raw.hm2 === 'pick' ? 'pick' : 'recommend',
    hotel,
    meetAndGreet: raw.mg !== 0,
    airportHotelTransfer: raw.aht !== 0,
    courseTransfers: raw.ct !== 0,
    returnAirport: raw.ra !== 0,
    clubTransport: raw.cl === 1,
    nightsOutTransfers: raw.no === 1,
    clubHire: raw.ch === 1,
    groupDinner: raw.gd === 1,
    prizegiving: raw.pg === 1,
    extraNights: typeof raw.en === 'number' ? Math.max(0, Math.min(7, raw.en)) : 0,
    notes: typeof raw.n === 'string' ? raw.n.slice(0, 500) : ''
  }
}

export function encodeItineraryPlan(plan: ItineraryPlan): string {
  const json = JSON.stringify(compact(plan))
  const bytes = new TextEncoder().encode(json)
  return toBase64Url(bytes)
}

export function decodeItineraryPlan(encoded: string): ItineraryPlan | null {
  const bytes = fromBase64Url(encoded.trim())
  if (!bytes) return null
  try {
    const json = new TextDecoder().decode(bytes)
    const raw = JSON.parse(json) as CompactPlan
    if (!raw || typeof raw !== 'object') return null
    return expand(raw)
  } catch {
    return null
  }
}

export function buildShareUrl(plan: ItineraryPlan, origin?: string): string {
  const base =
    origin ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://www.golfsolirl.com')
  return `${base.replace(/\/+$/, '')}/plan-your-trip#${SHARE_HASH_PREFIX}${encodeItineraryPlan(plan)}`
}

export function readPlanFromLocation(search: string, hash: string): ItineraryPlan | null {
  const hashRaw = hash.startsWith('#') ? hash.slice(1) : hash
  if (hashRaw.startsWith(SHARE_HASH_PREFIX)) {
    return decodeItineraryPlan(hashRaw.slice(SHARE_HASH_PREFIX.length))
  }
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const q = params.get('ib') || params.get('plan')
  if (q) return decodeItineraryPlan(q)
  return null
}
