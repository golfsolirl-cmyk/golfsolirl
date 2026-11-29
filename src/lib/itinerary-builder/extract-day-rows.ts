/** Client mirror of shared/itinerary-builder-days.mjs */

export function extractItineraryDayRows(fields: Record<string, unknown> | null | undefined): [string, string][] {
  if (!fields || typeof fields !== 'object') return []
  const collected: [string, string, number][] = []
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value !== 'string') continue
    const m = key.match(/^Day\s+(\d+)\b/i)
    if (!m) continue
    const dayNum = Number(m[1])
    if (!Number.isFinite(dayNum)) continue
    const summary = value.trim()
    if (!summary) continue
    collected.push([key, summary, dayNum])
  }
  collected.sort((a, b) => a[2] - b[2])
  return collected.map(([k, v]) => [k, v])
}

export function isItineraryBuilderPayload(formPayload: unknown): boolean {
  if (!formPayload || typeof formPayload !== 'object') return false
  const fp = formPayload as { form?: unknown; fields?: Record<string, unknown> }
  if (fp.form === 'itinerary_builder') return true
  const fields = fp.fields
  if (!fields || typeof fields !== 'object') return false
  return String(fields._itineraryBuilder || '').toLowerCase() === 'yes'
}
