/**
 * Normalises optional client `formPayload` for structured admin submission detail.
 * Shape: { form: string, fields: Record<string, string> }
 *
 * Itinerary Builder (`/plan-your-trip`) writes about 36 brief fields, one row per
 * calendar day (up to 17), day JSON, and terms acceptance last. The default
 * long-weekend plan is 47 keys; the longest plan is 62. A cap of 40 dropped
 * `_termsAccepted`, so every submission failed the terms check after the guest
 * had ticked the box. Longer plans also lost day rows.
 */
export const MAX_FORM_PAYLOAD_KEYS = 80
export const MAX_FORM_ID_LEN = 64
export const MAX_FORM_FIELD_KEY_LEN = 56
export const MAX_FORM_FIELD_VALUE_LEN = 4000

/** Always kept when the field list is over the cap. Terms are appended last by every website form. */
const PINNED_FIELD_KEYS = ['_termsAccepted', '_termsAcceptedAt', '_gdprNoticeAcknowledgedAt']

const coerceFieldValue = (v0) => {
  if (typeof v0 === 'string') return v0.trim().slice(0, MAX_FORM_FIELD_VALUE_LEN)
  if (typeof v0 === 'number' && Number.isFinite(v0)) return String(v0)
  if (typeof v0 === 'boolean') return v0 ? 'yes' : 'no'
  return ''
}

const selectEntries = (entries) => {
  if (entries.length <= MAX_FORM_PAYLOAD_KEYS) return entries
  const pin = new Set(PINNED_FIELD_KEYS)
  const pinned = entries.filter(([k]) => pin.has(k))
  const rest = entries.filter(([k]) => !pin.has(k))
  const room = Math.max(0, MAX_FORM_PAYLOAD_KEYS - pinned.length)
  const keep = new Set(rest.slice(0, room).map(([k]) => k))
  for (const [k] of pinned) keep.add(k)
  return entries.filter(([k]) => keep.has(k))
}

export const sanitizeFormPayload = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null
  }
  const form = typeof raw.form === 'string' ? raw.form.trim().slice(0, MAX_FORM_ID_LEN) : ''
  const fieldsRaw = raw.fields
  if (!form || !fieldsRaw || typeof fieldsRaw !== 'object' || Array.isArray(fieldsRaw)) {
    return null
  }
  const entries = []
  for (const [k0, v0] of Object.entries(fieldsRaw)) {
    const k = typeof k0 === 'string' ? k0.trim().slice(0, MAX_FORM_FIELD_KEY_LEN) : ''
    if (!k) continue
    entries.push([k, coerceFieldValue(v0)])
  }
  const kept = selectEntries(entries)
  if (kept.length === 0) return null
  const fields = {}
  for (const [k, v] of kept) fields[k] = v
  return { form, fields }
}
