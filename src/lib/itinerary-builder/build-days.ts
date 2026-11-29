import { DURATION_OPTIONS, IRISH_AIRPORTS, TEE_WINDOW_OPTIONS } from './constants'
import type { ItineraryDay, ItineraryPlan } from './types'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

function resolveNights(plan: ItineraryPlan): number {
  const base =
    plan.duration === 'custom'
      ? Math.max(2, Math.min(14, plan.customNights || 5))
      : DURATION_OPTIONS.find((d) => d.id === plan.duration)?.nights ?? 3
  return Math.max(2, Math.min(16, base + Math.max(0, plan.extraNights || 0)))
}

function teePhrase(plan: ItineraryPlan): string {
  const tee = TEE_WINDOW_OPTIONS.find((t) => t.id === plan.teeWindow)
  return tee ? `${tee.label.toLowerCase()} tee` : 'tee time TBC'
}

function hotelPhrase(plan: ItineraryPlan): string {
  if (plan.hotelMode === 'recommend' || !plan.hotel) return 'your hotel (we’ll recommend)'
  return plan.hotel
}

function departureLabel(plan: ItineraryPlan): string {
  const a = IRISH_AIRPORTS.find((x) => x.id === plan.departureAirport)
  return a ? a.label : 'Ireland'
}

/**
 * Build a golfer-language day-by-day sketch from the plan.
 * Never invents drive times or course facts — only uses selected names / “you pick”.
 */
export function buildItineraryDays(plan: ItineraryPlan): ItineraryDay[] {
  const nights = resolveNights(plan)
  const calendarDays = nights + 1
  const roundsWanted = Math.max(0, Math.min(plan.rounds || 0, calendarDays - 1))
  const coursePool =
    plan.courseMode === 'pick' && plan.courses.length > 0
      ? [...plan.courses]
      : []

  /** Indices (0-based) that get a round — skip day 0 (arrive); prefer not packing last day if possible. */
  const golfDayIndexes: number[] = []
  const available: number[] = []
  for (let i = 1; i < calendarDays; i++) {
    const isLast = i === calendarDays - 1
    if (isLast && calendarDays > 3) continue
    available.push(i)
  }
  if (available.length === 0 && calendarDays > 1) available.push(1)

  if (plan.includeRestDays && roundsWanted < available.length) {
    const step = available.length / roundsWanted
    for (let r = 0; r < roundsWanted; r++) {
      const idx = available[Math.min(available.length - 1, Math.floor(r * step))]
      if (idx != null && !golfDayIndexes.includes(idx)) golfDayIndexes.push(idx)
    }
    while (golfDayIndexes.length < roundsWanted) {
      const next = available.find((i) => !golfDayIndexes.includes(i))
      if (next == null) break
      golfDayIndexes.push(next)
    }
  } else {
    for (let r = 0; r < roundsWanted && r < available.length; r++) {
      golfDayIndexes.push(available[r]!)
    }
  }
  golfDayIndexes.sort((a, b) => a - b)

  let courseCursor = 0
  const days: ItineraryDay[] = []

  for (let i = 0; i < calendarDays; i++) {
    const dayNum = i + 1
    const weekdayHint = WEEKDAYS[i % 7]!
    const isArrive = i === 0
    const isDepart = i === calendarDays - 1
    const isGolf = golfDayIndexes.includes(i)
    const hotel = hotelPhrase(plan)

    if (isArrive) {
      const bits = [
        `Fly in from ${departureLabel(plan)} → Málaga (AGP)`,
        plan.meetAndGreet ? 'met at Arrivals by your Irish driver' : 'land at AGP',
        plan.airportHotelTransfer ? `transfer to ${hotel}` : `check in at ${hotel}`,
        'first pint'
      ]
      days.push({
        dayIndex: dayNum,
        label: `Day ${dayNum}`,
        weekdayHint,
        kind: 'arrive',
        courseName: null,
        summary: bits.join(', ')
      })
      continue
    }

    if (isGolf) {
      let courseName: string | null = null
      let courseBit: string
      if (plan.courseMode === 'suggest' || coursePool.length === 0) {
        courseBit = `Round ${golfDayIndexes.indexOf(i) + 1} — we’ll pick the course`
        courseName = null
      } else {
        courseName = coursePool[courseCursor % coursePool.length] ?? null
        courseCursor += 1
        courseBit = `Round ${golfDayIndexes.indexOf(i) + 1} at ${courseName}`
      }
      const transferBit = plan.courseTransfers ? 'transfer included' : null
      const cart =
        plan.cartPref === 'buggy'
          ? 'buggies preferred'
          : plan.cartPref === 'trolley'
            ? 'trolleys preferred'
            : null
      const parts = [courseBit, teePhrase(plan), transferBit, cart].filter(Boolean)
      if (isDepart && plan.returnAirport) {
        parts.push('then return to AGP for your flight home')
      }
      days.push({
        dayIndex: dayNum,
        label: `Day ${dayNum}`,
        weekdayHint,
        kind: isDepart ? 'mixed' : 'golf',
        courseName,
        summary: parts.join(', ')
      })
      continue
    }

    if (isDepart) {
      const bits = [
        plan.returnAirport
          ? 'Check out, Meet & Greet style send-off, return to Málaga AGP'
          : 'Check out and head home',
        'safe travels'
      ]
      days.push({
        dayIndex: dayNum,
        label: `Day ${dayNum}`,
        weekdayHint,
        kind: 'depart',
        courseName: null,
        summary: bits.join(' — ')
      })
      continue
    }

    const restBits = ['Rest day', 'no golf', 'pool, town, or a recovery round of pints']
    if (plan.nightsOutTransfers) restBits.push('nights-out transfer available if you want it')
    days.push({
      dayIndex: dayNum,
      label: `Day ${dayNum}`,
      weekdayHint,
      kind: 'rest',
      courseName: null,
      summary: restBits.join(', ')
    })
  }

  return days
}

export function resolvePlanNights(plan: ItineraryPlan): number {
  return resolveNights(plan)
}

export function needsMinibus(plan: ItineraryPlan): boolean {
  return plan.golfers + plan.nonGolfers > 7
}

export function formatItineraryInterestSummary(plan: ItineraryPlan, days: ItineraryDay[]): string {
  const group = plan.groupKind
    ? // Prefer human label; never surface legacy raw ids like "stag" in desk copy.
      ({
        society: 'Club & society trips',
        mates: "Friends' golf week",
        couple: 'Couple',
        stag: "Friends' golf week",
        birthday: 'Milestone birthday golf trip',
        corporate: 'Corporate golf break'
      }[plan.groupKind] ?? plan.groupKind)
    : 'group'
  const nights = resolveNights(plan)
  const lines = [
    `Itinerary Builder · ${group} · ${plan.golfers} golfers` +
      (plan.nonGolfers ? ` + ${plan.nonGolfers} non-golfers` : ''),
    `${nights} nights · ${plan.rounds} rounds · ${departureLabel(plan)} → AGP`,
    ...days.map((d) => `${d.label} (${d.weekdayHint}): ${d.summary}`)
  ]
  if (plan.notes.trim()) lines.push(`Notes: ${plan.notes.trim()}`)
  return lines.join('\n')
}
