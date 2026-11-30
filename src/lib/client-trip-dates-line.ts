import {
  parseClientEnquiryFormPayload,
  type ClientEnquiryRowLite
} from './client-data-card'
import { formatDateDdMmYy } from './date-format-ie'

const fieldStr = (fields: Record<string, string>, keys: readonly string[]): string => {
  for (const key of keys) {
    const v = fields[key]?.trim()
    if (v) return v
  }
  return ''
}

const FROM_KEYS = [
  '_travelDateFrom',
  'Travel start date',
  'Start date',
  'Arrival date',
  'travelDateFrom',
  'Travel from',
  'Travel dates from'
] as const

const TO_KEYS = [
  '_travelDateTo',
  'Travel end date',
  'End date',
  'Departure date',
  'Return date',
  'travelDateTo',
  'Travel to',
  'Travel dates to'
] as const

/**
 * One-line trip dates for the slim header (DD/MM/YYYY). Uses the first enquiry
 * that has travel dates; returns null when nothing usable is on file.
 */
export function clientTripDatesLineFromEnquiries(
  enquiries: readonly ClientEnquiryRowLite[]
): string | null {
  for (const row of enquiries) {
    const { fields } = parseClientEnquiryFormPayload(row.form_payload)
    const fromRaw = fieldStr(fields, FROM_KEYS)
    const toRaw = fieldStr(fields, TO_KEYS)
    if (!fromRaw && !toRaw) continue
    const from = fromRaw ? formatDateDdMmYy(fromRaw) : ''
    const to = toRaw ? formatDateDdMmYy(toRaw) : ''
    if (from && to) return `${from} – ${to}`
    if (from) return from
    if (to) return to
  }
  return null
}
