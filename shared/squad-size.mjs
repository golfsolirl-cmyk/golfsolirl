/** Hard cap for golfers / passengers / party size on public (and API) submissions. */
export const MAX_SQUAD_SIZE = 8

export const SQUAD_SIZE_ERROR = `Squad size must be between 1 and ${MAX_SQUAD_SIZE}.`

const PAX_FIELD_KEYS = new Set([
  '_pax',
  'Golfers',
  'Non-golfers',
  'Passengers',
  'passengers',
  'Group size',
  'groupSize',
  'Party size',
  'partySize',
  'Guests',
  'guests',
  'Number of golfers',
  'How many golfers'
])

function parsePeopleCount(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.round(raw)
  if (typeof raw !== 'string') return null
  const m = raw.trim().match(/^(\d+)/)
  if (!m) return null
  return Number(m[1])
}

export function clampSquadSize(n, { min = 1, max = MAX_SQUAD_SIZE, fallback = 4 } = {}) {
  if (!Number.isFinite(n)) return Math.min(max, Math.max(min, fallback))
  return Math.min(max, Math.max(min, Math.round(n)))
}

/**
 * Clamp known party-size fields on a formPayload.fields object (mutates a copy).
 * Also enforces golfers + non-golfers ≤ MAX when both are present.
 */
export function clampFormPayloadSquadFields(fields) {
  if (!fields || typeof fields !== 'object') return fields
  const next = { ...fields }

  for (const key of Object.keys(next)) {
    if (!PAX_FIELD_KEYS.has(key) && !/_pax$/i.test(key) && !/pax/i.test(key) && !/golfer/i.test(key) && !/passenger/i.test(key) && !/party.?size/i.test(key) && !/group.?size/i.test(key)) {
      continue
    }
    // Skip non-numeric narrative fields
    const parsed = parsePeopleCount(next[key])
    if (parsed == null) continue
    const min = key === 'Non-golfers' ? 0 : 1
    const clamped = clampSquadSize(parsed, { min, fallback: min === 0 ? 0 : 4 })
    // Preserve original string shape when it had a suffix ("4 golfers")
    if (typeof next[key] === 'string' && /\D/.test(next[key].trim())) {
      next[key] = next[key].replace(/^\d+/, String(clamped))
    } else {
      next[key] = String(clamped)
    }
  }

  const golfers = parsePeopleCount(next.Golfers)
  const nonGolfers = parsePeopleCount(next['Non-golfers'])
  if (golfers != null && nonGolfers != null) {
    const g = clampSquadSize(golfers, { min: 1 })
    const ng = Math.min(Math.max(0, nonGolfers), Math.max(0, MAX_SQUAD_SIZE - g))
    next.Golfers = String(g)
    next['Non-golfers'] = String(ng)
    if (next._pax != null) next._pax = String(g + ng)
  }

  return next
}
