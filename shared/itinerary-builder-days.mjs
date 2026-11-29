/**
 * Shared: extract day-by-day rows from itinerary builder form_payload.fields.
 * Used by branded enquiry email (server) and admin enquiry detail (client mirror).
 */

/**
 * @param {Record<string, unknown> | null | undefined} fields
 * @returns {[string, string][]}
 */
export function extractItineraryDayRows(fields) {
  if (!fields || typeof fields !== 'object') return []
  /** @type {[string, string, number][]} */
  const collected = []
  for (const [key, value] of Object.entries(fields)) {
    if (typeof key !== 'string' || typeof value !== 'string') continue
    const m = key.match(/^Day\s+(\d+)\b/i)
    if (!m) continue
    const dayNum = Number(m[1])
    if (!Number.isFinite(dayNum)) continue
    const summary = value.trim()
    if (!summary) continue
    collected.push([key, summary, dayNum])
  }
  collected.sort((a, b) => a[2] - b[2])
  return collected.map(([k, v]) => /** @type {[string, string]} */ ([k, v]))
}

/**
 * @param {Record<string, unknown> | null | undefined} formPayload
 */
export function isItineraryBuilderPayload(formPayload) {
  if (!formPayload || typeof formPayload !== 'object') return false
  if (formPayload.form === 'itinerary_builder') return true
  const fields = formPayload.fields
  if (!fields || typeof fields !== 'object') return false
  return String(fields._itineraryBuilder || '').toLowerCase() === 'yes'
}
