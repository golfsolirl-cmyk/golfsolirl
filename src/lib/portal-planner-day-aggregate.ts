import type { ClientEnquiryRowLite } from './client-data-card'
import type { JourneyDayView, JourneyLeg } from './itinerary-builder/journey'
import { approxDriveMinutesFromStraightLine } from './approx-drive-minutes'
import { aboutDriveMinutesPhrase } from './map-simple-route'

export type PortalPlannerItemStatus = 'requested' | 'price_ready' | 'confirmed' | 'paid'

export type PortalPlannerTransferSlice = {
  readonly id: string
  readonly pickup_label: string
  readonly dropoff_label: string
  readonly scheduled_at: string | null
  readonly payment_status?: string | null
  readonly status?: string | null
  readonly cancel_reason?: string | null
  readonly admin_price_eur?: number | null
  readonly pickup_lat?: number | null
  readonly pickup_lng?: number | null
  readonly dropoff_lat?: number | null
  readonly dropoff_lng?: number | null
  readonly approx_drive_minutes?: number | null
  readonly passengers?: number | null
  readonly vehicle_label?: string | null
}

export type PortalPlannerDayItem =
  | {
      readonly kind: 'journey_leg'
      readonly id: string
      readonly status: PortalPlannerItemStatus
      readonly leg: JourneyLeg
      readonly dayIndex: number
    }
  | {
      readonly kind: 'transfer'
      readonly id: string
      readonly status: PortalPlannerItemStatus
      readonly transfer: PortalPlannerTransferSlice
    }

export type PortalPlannerAggregatedDay = {
  readonly key: string
  readonly sortKey: string
  readonly label: string
  readonly dateLabel: string | null
  readonly headline: string
  readonly items: readonly PortalPlannerDayItem[]
}

const MADRID_TZ = 'Europe/Madrid'

const CONFIRMED_STATUSES = new Set([
  'allocated',
  'driver_accepted',
  'en_route',
  'picked_up',
  'completed'
])

export function transferPlannerStatus(t: PortalPlannerTransferSlice): PortalPlannerItemStatus {
  const pay = String(t.payment_status ?? '').toLowerCase()
  if (pay === 'paid') return 'paid'
  const st = String(t.status ?? '').toLowerCase()
  if (CONFIRMED_STATUSES.has(st)) return 'confirmed'
  const price = t.admin_price_eur
  if (price != null && Number(price) > 0) return 'price_ready'
  return 'requested'
}

export function journeyLegPlannerStatus(
  enquiries: readonly ClientEnquiryRowLite[]
): PortalPlannerItemStatus {
  const latest = enquiries[0]
  if (!latest) return 'requested'
  const pay = String(latest.payment_status ?? '').toLowerCase()
  if (pay === 'paid') return 'paid'
  if (latest.amount_due_eur != null && latest.amount_due_eur > 0) return 'price_ready'
  return 'requested'
}

export const PORTAL_PLANNER_STATUS_LABEL: Record<PortalPlannerItemStatus, string> = {
  requested: 'Requested',
  price_ready: 'Price ready',
  confirmed: 'Confirmed',
  paid: 'Paid'
}

export const PORTAL_PLANNER_STATUS_CLASS: Record<PortalPlannerItemStatus, string> = {
  requested: 'bg-forest-100 text-forest-800',
  price_ready: 'bg-gold-100 text-forest-950',
  confirmed: 'bg-fairway-100 text-fairway-900',
  paid: 'bg-emerald-100 text-emerald-900'
}

function isoDateKeyInMadrid(iso: string | null): string | null {
  if (!iso?.trim()) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: MADRID_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(d)
  const y = parts.find((p) => p.type === 'year')?.value
  const m = parts.find((p) => p.type === 'month')?.value
  const day = parts.find((p) => p.type === 'day')?.value
  if (!y || !m || !day) return null
  return `${y}-${m}-${day}`
}

function ddMmFromIsoKey(key: string): string {
  const [y, m, d] = key.split('-')
  if (!y || !m || !d) return key
  return `${d}/${m}/${y}`
}

export function resolveTransferDriveMinutes(t: PortalPlannerTransferSlice): number | null {
  if (t.approx_drive_minutes != null && Number.isFinite(t.approx_drive_minutes)) {
    return Math.round(t.approx_drive_minutes)
  }
  const a = t.pickup_lat
  const b = t.pickup_lng
  const c = t.dropoff_lat
  const d = t.dropoff_lng
  if (
    a == null ||
    b == null ||
    c == null ||
    d == null ||
    !Number.isFinite(a) ||
    !Number.isFinite(b) ||
    !Number.isFinite(c) ||
    !Number.isFinite(d)
  ) {
    return null
  }
  return approxDriveMinutesFromStraightLine(a, b, c, d).minutes
}

export function aggregatePortalPlannerDays(input: {
  readonly journeyDays: readonly JourneyDayView[]
  readonly transfers: readonly PortalPlannerTransferSlice[]
  readonly enquiries: readonly ClientEnquiryRowLite[]
  readonly travelStartIso?: string | null
}): PortalPlannerAggregatedDay[] {
  const legStatus = journeyLegPlannerStatus(input.enquiries)
  const byKey = new Map<string, PortalPlannerAggregatedDay>()

  const ensureDay = (
    key: string,
    label: string,
    dateLabel: string | null,
    headline: string,
    sortKey: string
  ) => {
    const existing = byKey.get(key)
    if (existing) return existing
    const row: PortalPlannerAggregatedDay = {
      key,
      sortKey,
      label,
      dateLabel,
      headline,
      items: []
    }
    byKey.set(key, row)
    return row
  }

  for (const day of input.journeyDays) {
    let sortKey = `journey-${String(day.dayIndex).padStart(3, '0')}`
    let dayKey = `day-${day.dayIndex}`
    let dateLabel = day.dateLabel

    if (input.travelStartIso?.trim()) {
      const start = input.travelStartIso.trim().slice(0, 10)
      if (/^\d{4}-\d{2}-\d{2}$/.test(start)) {
        const [y, m, d] = start.split('-').map(Number)
        const dt = new Date(Date.UTC(y!, m! - 1, d! + (day.dayIndex - 1)))
        if (!Number.isNaN(dt.getTime())) {
          const iso =
            `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
          dayKey = `date-${iso}`
          sortKey = iso
          dateLabel = dateLabel ?? ddMmFromIsoKey(iso)
        }
      }
    }

    const bucket = ensureDay(dayKey, day.label, dateLabel, day.headline, sortKey)
    for (const leg of day.legs) {
      ;(bucket.items as PortalPlannerDayItem[]).push({
        kind: 'journey_leg',
        id: leg.id,
        status: legStatus,
        leg,
        dayIndex: day.dayIndex
      })
    }
    if (day.legs.length === 0) {
      ;(bucket.items as PortalPlannerDayItem[]).push({
        kind: 'journey_leg',
        id: `day-${day.dayIndex}-summary`,
        status: legStatus,
        leg: {
          id: `day-${day.dayIndex}-summary`,
          from: { kind: 'hotel', name: day.summary, shortLabel: day.label, lat: null, lng: null },
          to: { kind: 'hotel', name: day.summary, shortLabel: day.label, lat: null, lng: null },
          drive: null,
          plainLabel: day.summary,
          courseName: day.courseName,
          teeHint: day.teeHint
        },
        dayIndex: day.dayIndex
      })
    }
  }

  const liveTransfers = input.transfers.filter((t) => {
    const st = String(t.status ?? '').toLowerCase()
    return st !== 'cancelled' && st !== 'canceled'
  })

  for (const t of liveTransfers) {
    const isoKey = isoDateKeyInMadrid(t.scheduled_at)
    const dayKey = isoKey ? `date-${isoKey}` : `transfer-unscheduled-${t.id}`
    const sortKey = isoKey ?? `zzz-${t.id}`
    const dateLabel = isoKey ? ddMmFromIsoKey(isoKey) : null
    const label = isoKey ? `Transfer · ${dateLabel}` : 'Transfer (time TBC)'
    const bucket = ensureDay(
      dayKey,
      label,
      dateLabel,
      `${t.pickup_label} → ${t.dropoff_label}`,
      sortKey
    )
    ;(bucket.items as PortalPlannerDayItem[]).push({
      kind: 'transfer',
      id: t.id,
      status: transferPlannerStatus(t),
      transfer: t
    })
  }

  return [...byKey.values()].sort((a, b) => a.sortKey.localeCompare(b.sortKey))
}

export function formatPlannerDownloadText(
  days: readonly PortalPlannerAggregatedDay[],
  reference?: string | null
): string {
  const lines: string[] = []
  lines.push('Golf Sol Ireland — your trip itinerary')
  if (reference?.trim()) lines.push(`Reference: ${reference.trim()}`)
  lines.push('')
  for (const day of days) {
    const dateBit = day.dateLabel ? ` (${day.dateLabel})` : ''
    lines.push(`${day.label}${dateBit}`)
    lines.push(day.headline)
    for (const item of day.items) {
      if (item.kind === 'journey_leg') {
        const tag = PORTAL_PLANNER_STATUS_LABEL[item.status]
        const leg = item.leg
        const drive =
          leg.drive != null
            ? ` · ${aboutDriveMinutesPhrase(leg.drive.minutes)} · ${leg.drive.roadKm} km`
            : ''
        lines.push(`  · [${tag}] ${leg.from.shortLabel} → ${leg.to.shortLabel}${drive}`)
      } else {
        const t = item.transfer
        const tag = PORTAL_PLANNER_STATUS_LABEL[item.status]
        const mins = resolveTransferDriveMinutes(t)
        const drive = mins != null ? ` · about ${mins} min` : ''
        const when = t.scheduled_at ? ` · ${t.scheduled_at}` : ''
        lines.push(`  · [${tag}] Transfer: ${t.pickup_label} → ${t.dropoff_label}${when}${drive}`)
      }
    }
    lines.push('')
  }
  lines.push('Drive times are estimates only — not live traffic.')
  return lines.join('\n')
}