import {
  ENQUIRY_STRUCTURED_FIELD_KEYS,
  WEBSITE_ENQUIRY_FORM
} from '../enquiry-form-registry'
import { termsAcceptanceFormFields } from '../terms-acceptance'
import {
  CART_PREF_OPTIONS,
  COURSE_STYLE_OPTIONS,
  GROUP_KIND_LABELS,
  HANDICAP_OPTIONS,
  IRISH_AIRPORTS,
  STAY_VIBE_OPTIONS,
  TEE_WINDOW_OPTIONS,
  clampSquadGolfers,
  clampSquadNonGolfers
} from './constants'
import type { GroupKind } from './types'
import {
  buildItineraryDays,
  formatItineraryInterestSummary,
  needsMinibus,
  resolvePlanNights
} from './build-days'
import { buildItineraryJourney, formatJourneySummaryLines } from './journey'
import type { ItineraryDay, ItineraryPlan } from './types'

function labelOf<T extends string>(
  options: readonly { id: T; label: string }[],
  id: T | null | undefined
): string {
  if (!id) return ''
  return options.find((o) => o.id === id)?.label ?? id
}

/**
 * Build enquiry POST body for the itinerary builder.
 * Human-readable Day N fields for admin/email; compact JSON under 4k for restore.
 */
export function buildItineraryEnquiryBody(args: {
  plan: ItineraryPlan
  fullName: string
  email: string
  phoneWhatsApp: string
  bestTimeToCall: string
  spamGuard: Record<string, unknown>
}): {
  fullName: string
  email: string
  phoneWhatsApp: string
  bestTimeToCall: string
  interest: string
  requestedServices: { transfers: boolean; accommodation: boolean; golf_courses: boolean }
  spamGuard: Record<string, unknown>
  formPayload: { form: string; fields: Record<string, string> }
  days: ItineraryDay[]
} {
  const { plan } = args
  const golfers = clampSquadGolfers(plan.golfers)
  const nonGolfers = clampSquadNonGolfers(plan.nonGolfers, golfers)
  const planClamped = { ...plan, golfers, nonGolfers }
  const days = buildItineraryDays(planClamped)
  const interest = formatItineraryInterestSummary(planClamped, days)
  const nights = resolvePlanNights(planClamped)
  const totalPax = golfers + nonGolfers
  const groupLabel =
    plan.groupKind && plan.groupKind in GROUP_KIND_LABELS
      ? GROUP_KIND_LABELS[plan.groupKind as GroupKind]
      : ''

  // Terms keys first so sanitizeFormPayload never truncates acceptance when day rows are many.
  const fields: Record<string, string> = {
    ...termsAcceptanceFormFields(),
    Page: '/plan-your-trip',
    Topic: 'Itinerary Builder',
    'Form type label': 'Itinerary Builder',
    [ENQUIRY_STRUCTURED_FIELD_KEYS.sourcePage]: '/plan-your-trip',
    [ENQUIRY_STRUCTURED_FIELD_KEYS.serviceStages]: JSON.stringify({
      transfers: true,
      accommodation: true,
      golf_courses: true
    }),
    [ENQUIRY_STRUCTURED_FIELD_KEYS.servicePrimary]: 'golf',
    [ENQUIRY_STRUCTURED_FIELD_KEYS.addTransfers]:
      plan.meetAndGreet || plan.airportHotelTransfer || plan.courseTransfers || plan.returnAirport
        ? 'yes'
        : 'no',
    [ENQUIRY_STRUCTURED_FIELD_KEYS.pax]: String(totalPax),
    Group: groupLabel,
    Golfers: String(golfers),
    'Non-golfers': String(nonGolfers),
    When: plan.whenMonth === 'flexible' ? 'Flexible' : plan.whenMonth,
    _whenMonth: plan.whenMonth,
    Nights: String(nights),
    ...(plan.travelDateFrom.trim().length === 10
      ? {
          'Travel start date': plan.travelDateFrom.trim().slice(0, 10),
          [ENQUIRY_STRUCTURED_FIELD_KEYS.travelDateFrom]: plan.travelDateFrom.trim().slice(0, 10),
          'Travel end date': (() => {
            const [y, m, d] = plan.travelDateFrom.trim().slice(0, 10).split('-').map(Number)
            const dt = new Date(Date.UTC(y, m - 1, d + nights))
            return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
          })(),
          [ENQUIRY_STRUCTURED_FIELD_KEYS.travelDateTo]: (() => {
            const [y, m, d] = plan.travelDateFrom.trim().slice(0, 10).split('-').map(Number)
            const dt = new Date(Date.UTC(y, m - 1, d + nights))
            return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
          })()
        }
      : {}),
    'Departure airport': labelOf(IRISH_AIRPORTS, plan.departureAirport),
    'Arrival airport': 'Málaga (AGP)',
    Handicaps: labelOf(HANDICAP_OPTIONS, plan.handicapMix),
    Rounds: String(plan.rounds),
    'Rest days': plan.includeRestDays ? 'yes' : 'no',
    'Course style': labelOf(COURSE_STYLE_OPTIONS, plan.courseStyle),
    Courses:
      plan.courseMode === 'suggest' || plan.courses.length === 0
        ? 'You pick for us'
        : plan.courses.join(', '),
    'Tee window': labelOf(TEE_WINDOW_OPTIONS, plan.teeWindow),
    'Buggy / trolley': labelOf(CART_PREF_OPTIONS, plan.cartPref),
    'Group competition / prizegiving': plan.groupCompetition || plan.prizegiving ? 'yes' : 'no',
    'Stay vibe': labelOf(STAY_VIBE_OPTIONS, plan.stayVibe),
    'Hotel preference':
      plan.hotelMode === 'recommend' || !plan.hotel ? 'Recommend one' : plan.hotel,
    'Hotel stars': plan.hotelStars === 'any' ? 'Any' : `${plan.hotelStars}★`,
    'Meet & Greet': plan.meetAndGreet ? 'yes — Irish drivers at Arrivals' : 'no',
    'Airport–hotel transfer': plan.airportHotelTransfer ? 'yes' : 'no',
    'Course transfers': plan.courseTransfers ? 'yes' : 'no',
    'Return to airport': plan.returnAirport ? 'yes' : 'no',
    'Club transport': plan.clubTransport ? 'yes' : 'no',
    'Nights-out transfers': plan.nightsOutTransfers ? 'yes' : 'no',
    Vehicle: needsMinibus(planClamped)
      ? `Likely 8-seater / minibus (${totalPax} travelling)`
      : `Standard vehicle OK (${totalPax} travelling)`,
    'Club hire': plan.clubHire ? 'yes' : 'no',
    'Group dinner': plan.groupDinner ? 'yes' : 'no',
    Prizegiving: plan.prizegiving ? 'yes' : 'no'
  }

  if (plan.extraNights > 0) fields['Extra nights'] = String(plan.extraNights)
  if (plan.notes.trim()) fields.Notes = plan.notes.trim()

  days.forEach((d) => {
    fields[`${d.label} (${d.weekdayHint})`] = d.summary
  })

  const journeyLines = formatJourneySummaryLines(buildItineraryJourney(planClamped, days))
  if (journeyLines.length > 0) {
    const block = journeyLines.join('\n')
    if (block.length <= 3500) {
      fields['Day-by-day travel'] = block
    }
  }

  const daysJson = JSON.stringify(
    days.map((d) => ({ i: d.dayIndex, w: d.weekdayHint, k: d.kind, c: d.courseName, s: d.summary }))
  )
  if (daysJson.length <= 3900) {
    fields._itineraryDaysJson = daysJson
  }
  fields._itineraryBuilder = 'yes'

  return {
    fullName: args.fullName.trim(),
    email: args.email.trim(),
    phoneWhatsApp: args.phoneWhatsApp.trim(),
    bestTimeToCall: args.bestTimeToCall.trim(),
    interest,
    requestedServices: {
      transfers: Boolean(
        plan.meetAndGreet || plan.airportHotelTransfer || plan.courseTransfers || plan.returnAirport
      ),
      accommodation: true,
      golf_courses: true
    },
    spamGuard: args.spamGuard,
    formPayload: {
      form: WEBSITE_ENQUIRY_FORM.itineraryBuilder,
      fields
    },
    days
  }
}
