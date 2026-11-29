/** Client helpers for the trip weather card (`GET /api/weather`). */

export type TripWeatherMode = 'forecast' | 'typical'

export type TripWeatherDay = {
  readonly date: string
  readonly weatherCode: number
  readonly tempMaxC: number
  readonly tempMinC: number
  readonly rainChancePct: number
  readonly windKmh: number
}

export type TripWeatherPayload = {
  readonly mode: TripWeatherMode
  readonly locationLabel: string
  readonly latitude: number
  readonly longitude: number
  readonly start: string
  readonly end: string
  readonly days: readonly TripWeatherDay[]
  readonly source: string
  readonly cached?: boolean
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/

export function isValidTripIsoDate(raw: string | null | undefined): raw is string {
  const s = (raw ?? '').trim().slice(0, 10)
  if (!ISO_RE.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function addDaysToIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`
}

/**
 * Resolve a stay window from start/end or start + nights.
 * Returns null when dates are incomplete or invalid.
 */
export function resolveTripStayWindow(args: {
  start?: string | null
  end?: string | null
  nights?: number | null
}): { start: string; end: string } | null {
  const start = (args.start ?? '').trim().slice(0, 10)
  if (!isValidTripIsoDate(start)) return null
  const endRaw = (args.end ?? '').trim().slice(0, 10)
  if (isValidTripIsoDate(endRaw)) {
    if (endRaw < start) return null
    return { start, end: endRaw }
  }
  const nights = args.nights
  if (nights == null || !Number.isFinite(nights) || nights < 0 || nights > 30) return null
  return { start, end: addDaysToIso(start, Math.floor(nights)) }
}

/** WMO weather interpretation → short captain-friendly label. */
export function weatherCodeLabel(code: number): string {
  const c = Math.round(code)
  if (c === 0) return 'Clear'
  if (c === 1) return 'Mostly clear'
  if (c === 2) return 'Partly cloudy'
  if (c === 3) return 'Cloudy'
  if (c === 45 || c === 48) return 'Fog'
  if (c === 51 || c === 53 || c === 55) return 'Drizzle'
  if (c === 56 || c === 57) return 'Freezing drizzle'
  if (c === 61 || c === 63 || c === 65) return 'Rain'
  if (c === 66 || c === 67) return 'Freezing rain'
  if (c === 71 || c === 73 || c === 75 || c === 77) return 'Snow'
  if (c === 80 || c === 81 || c === 82) return 'Showers'
  if (c === 85 || c === 86) return 'Snow showers'
  if (c === 95) return 'Thunder'
  if (c === 96 || c === 99) return 'Storm'
  return 'Mixed'
}

/** Compact emoji-style glyph for the day row (no external icon assets). */
export function weatherCodeGlyph(code: number): string {
  const c = Math.round(code)
  if (c === 0 || c === 1) return '☀'
  if (c === 2) return '⛅'
  if (c === 3) return '☁'
  if (c === 45 || c === 48) return 'fog'
  if (c >= 51 && c <= 67) return '🌧'
  if (c >= 71 && c <= 77) return '❄'
  if (c >= 80 && c <= 82) return '🌦'
  if (c >= 95) return '⛈'
  return '☁'
}

export function formatTripWeatherDayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return new Intl.DateTimeFormat('en-IE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC'
  }).format(dt)
}

export async function fetchTripWeather(args: {
  start: string
  end: string
  area?: string | null
  signal?: AbortSignal
}): Promise<TripWeatherPayload | null> {
  const params = new URLSearchParams({
    start: args.start,
    end: args.end
  })
  const area = (args.area ?? '').trim()
  if (area) params.set('area', area.slice(0, 120))

  try {
    const res = await fetch(`/api/weather?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: args.signal
    })
    if (!res.ok) return null
    const data = (await res.json()) as TripWeatherPayload
    if (!data?.days?.length || (data.mode !== 'forecast' && data.mode !== 'typical')) return null
    if (
      data.days.some(
        (d) =>
          !isValidTripIsoDate(d.date) ||
          !Number.isFinite(d.tempMaxC) ||
          !Number.isFinite(d.tempMinC) ||
          !Number.isFinite(d.rainChancePct) ||
          !Number.isFinite(d.windKmh)
      )
    ) {
      return null
    }
    return data
  } catch {
    return null
  }
}
