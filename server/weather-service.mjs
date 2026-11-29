/**
 * Public trip-weather proxy — Open-Meteo forecast (≤16 days) or archive climate averages.
 * No API key. Failures throw so the gateway can return an error; the UI hides the card quietly.
 */
import { assertApiRateLimit } from './api-rate-limit.mjs'

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/
const TIMEZONE = 'Europe/Madrid'
const FORECAST_HORIZON_DAYS = 15
const MAX_STAY_DAYS = 16
const CLIMATE_YEARS = 5
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive'

/** Costa del Sol bases — coords tuned for coastal / golf-corridor centres. */
const AREA_COORDS = [
  { keys: ['marbella', 'nueva andaluc', 'puerto ban'], label: 'Marbella', lat: 36.51, lon: -4.885 },
  { keys: ['málaga', 'malaga', 'agp'], label: 'Málaga', lat: 36.721, lon: -4.421 },
  { keys: ['mijas', 'la cala'], label: 'Mijas', lat: 36.596, lon: -4.637 },
  { keys: ['estepona'], label: 'Estepona', lat: 36.427, lon: -5.146 },
  { keys: ['sotogrande', 'san roque', 'la reserva'], label: 'Sotogrande', lat: 36.287, lon: -5.278 },
  { keys: ['benalmádena', 'benalmadena'], label: 'Benalmádena', lat: 36.598, lon: -4.517 },
  { keys: ['fuengirola'], label: 'Fuengirola', lat: 36.544, lon: -4.624 },
  { keys: ['torremolinos'], label: 'Torremolinos', lat: 36.622, lon: -4.499 },
  { keys: ['nerja'], label: 'Nerja', lat: 36.745, lon: -3.877 }
]

const DEFAULT_LOCATION = { label: 'Costa del Sol', lat: 36.51, lon: -4.885 }

/** @type {Map<string, { expires: number, body: object }>} */
const responseCache = new Map()
const CACHE_TTL_MS = 60 * 60 * 1000

const throwStatus = (message, code = 400) => {
  const error = new Error(message)
  error.statusCode = code
  throw error
}

const parseIso = (raw) => {
  const s = typeof raw === 'string' ? raw.trim().slice(0, 10) : ''
  if (!ISO_RE.test(s)) return null
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return s
}

const addDaysIso = (iso, days) => {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`
}

const daysBetweenInclusive = (start, end) => {
  const a = Date.parse(`${start}T00:00:00Z`)
  const b = Date.parse(`${end}T00:00:00Z`)
  return Math.floor((b - a) / 86_400_000) + 1
}

const todayMadridIso = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())
  const y = parts.find((p) => p.type === 'year')?.value
  const m = parts.find((p) => p.type === 'month')?.value
  const d = parts.find((p) => p.type === 'day')?.value
  return `${y}-${m}-${d}`
}

export const resolveWeatherLocation = (areaHint) => {
  const raw = typeof areaHint === 'string' ? areaHint.trim().toLowerCase() : ''
  if (!raw) return { ...DEFAULT_LOCATION }
  for (const entry of AREA_COORDS) {
    if (entry.keys.some((k) => raw.includes(k))) {
      return { label: entry.label, lat: entry.lat, lon: entry.lon }
    }
  }
  return { ...DEFAULT_LOCATION }
}

const fetchJson = async (url) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    })
    if (!res.ok) {
      throwStatus('Weather upstream unavailable.', 502)
    }
    return await res.json()
  } catch (err) {
    if (err && typeof err === 'object' && 'statusCode' in err) throw err
    throwStatus('Weather upstream unavailable.', 502)
  } finally {
    clearTimeout(timer)
  }
}

const round1 = (n) => Math.round(Number(n) * 10) / 10

const modeInt = (values) => {
  const counts = new Map()
  for (const v of values) {
    if (v == null || Number.isNaN(Number(v))) continue
    const k = Math.round(Number(v))
    counts.set(k, (counts.get(k) || 0) + 1)
  }
  let best = 1
  let bestN = -1
  for (const [k, n] of counts) {
    if (n > bestN) {
      best = k
      bestN = n
    }
  }
  return best
}

/**
 * Build daily forecast rows for [start, end] from Open-Meteo forecast API.
 */
const fetchForecastDays = async (loc, start, end) => {
  const url = new URL(FORECAST_URL)
  url.searchParams.set('latitude', String(loc.lat))
  url.searchParams.set('longitude', String(loc.lon))
  url.searchParams.set('timezone', TIMEZONE)
  url.searchParams.set('forecast_days', String(FORECAST_HORIZON_DAYS + 1))
  url.searchParams.set(
    'daily',
    'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max'
  )

  const data = await fetchJson(url.toString())
  const daily = data?.daily
  if (!daily?.time?.length) throwStatus('Weather upstream unavailable.', 502)

  const byDate = new Map()
  for (let i = 0; i < daily.time.length; i++) {
    byDate.set(daily.time[i], {
      date: daily.time[i],
      weatherCode: Number(daily.weather_code?.[i] ?? 1),
      tempMaxC: round1(daily.temperature_2m_max?.[i]),
      tempMinC: round1(daily.temperature_2m_min?.[i]),
      rainChancePct: Math.round(Number(daily.precipitation_probability_max?.[i] ?? 0)),
      windKmh: round1(daily.wind_speed_10m_max?.[i])
    })
  }

  const days = []
  let cursor = start
  while (cursor <= end) {
    const row = byDate.get(cursor)
    if (!row || [row.tempMaxC, row.tempMinC, row.windKmh].some((n) => !Number.isFinite(n))) {
      throwStatus('Weather upstream unavailable.', 502)
    }
    days.push(row)
    cursor = addDaysIso(cursor, 1)
  }
  return days
}

/**
 * Historical climate averages for the same calendar dates over recent years.
 */
const fetchTypicalDays = async (loc, start, end) => {
  const startParts = start.split('-').map(Number)
  const endParts = end.split('-').map(Number)
  const stayLen = daysBetweenInclusive(start, end)
  const monthDayKeys = []
  for (let i = 0; i < stayLen; i++) {
    monthDayKeys.push(addDaysIso(start, i).slice(5))
  }

  const thisYear = Number(todayMadridIso().slice(0, 4))
  const years = []
  for (let y = thisYear - CLIMATE_YEARS; y <= thisYear - 1; y++) {
    years.push(y)
  }

  /** @type {Map<string, { max: number[], min: number[], wind: number[], wet: number[], codes: number[] }>} */
  const buckets = new Map()
  for (const md of monthDayKeys) {
    buckets.set(md, { max: [], min: [], wind: [], wet: [], codes: [] })
  }

  await Promise.all(
    years.map(async (year) => {
      const yearStart = `${year}-${String(startParts[1]).padStart(2, '0')}-${String(startParts[2]).padStart(2, '0')}`
      const yearEnd = `${year}-${String(endParts[1]).padStart(2, '0')}-${String(endParts[2]).padStart(2, '0')}`
      // Guard leap-day / invalid calendar dates by probing via Date
      const safeStart = parseIso(yearStart) ?? `${year}-02-28`
      let safeEnd = parseIso(yearEnd)
      if (!safeEnd) {
        safeEnd = addDaysIso(safeStart, stayLen - 1)
      }
      if (safeEnd < safeStart) {
        safeEnd = addDaysIso(safeStart, stayLen - 1)
      }

      const url = new URL(ARCHIVE_URL)
      url.searchParams.set('latitude', String(loc.lat))
      url.searchParams.set('longitude', String(loc.lon))
      url.searchParams.set('timezone', TIMEZONE)
      url.searchParams.set('start_date', safeStart)
      url.searchParams.set('end_date', safeEnd)
      url.searchParams.set(
        'daily',
        'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max'
      )

      const data = await fetchJson(url.toString())
      const daily = data?.daily
      if (!daily?.time?.length) return

      for (let i = 0; i < daily.time.length; i++) {
        const md = String(daily.time[i]).slice(5)
        const bucket = buckets.get(md)
        if (!bucket) continue
        const tmax = Number(daily.temperature_2m_max?.[i])
        const tmin = Number(daily.temperature_2m_min?.[i])
        const wind = Number(daily.wind_speed_10m_max?.[i])
        const precip = Number(daily.precipitation_sum?.[i] ?? 0)
        const code = Number(daily.weather_code?.[i] ?? 1)
        if (![tmax, tmin, wind].every((n) => Number.isFinite(n))) continue
        bucket.max.push(tmax)
        bucket.min.push(tmin)
        bucket.wind.push(wind)
        bucket.wet.push(precip > 0.5 ? 1 : 0)
        bucket.codes.push(code)
      }
    })
  )

  const days = []
  for (let i = 0; i < stayLen; i++) {
    const date = addDaysIso(start, i)
    const md = date.slice(5)
    const bucket = buckets.get(md)
    if (!bucket || bucket.max.length === 0) {
      throwStatus('Weather upstream unavailable.', 502)
    }
    const avg = (arr) => arr.reduce((s, n) => s + n, 0) / arr.length
    days.push({
      date,
      weatherCode: modeInt(bucket.codes),
      tempMaxC: round1(avg(bucket.max)),
      tempMinC: round1(avg(bucket.min)),
      rainChancePct: Math.round((100 * bucket.wet.reduce((s, n) => s + n, 0)) / bucket.wet.length),
      windKmh: round1(avg(bucket.wind))
    })
  }
  return days
}

/**
 * @param {{ start?: string, end?: string, nights?: string|number, area?: string }} query
 * @param {NodeJS.ProcessEnv} env
 * @param {{ clientIp?: string }} [meta]
 */
export const handleWeatherRequest = async (query, env, meta = {}) => {
  assertApiRateLimit('weather', meta.clientIp || 'anon', env, {
    max: 40,
    windowMs: 900_000,
    message: 'Too many weather lookups. Please wait a few minutes.'
  })

  const start = parseIso(query?.start)
  if (!start) throwStatus('Valid start date required.', 400)

  let end = parseIso(query?.end)
  if (!end) {
    const nightsRaw = Number(query?.nights)
    if (!Number.isFinite(nightsRaw) || nightsRaw < 0 || nightsRaw > 30) {
      throwStatus('Valid end date or nights required.', 400)
    }
    end = addDaysIso(start, Math.floor(nightsRaw))
  }

  if (end < start) throwStatus('End date must be on or after start date.', 400)

  const stayDays = daysBetweenInclusive(start, end)
  if (stayDays > MAX_STAY_DAYS) throwStatus('Stay is too long for weather preview.', 400)

  const today = todayMadridIso()
  if (start < today) throwStatus('Start date is in the past.', 400)

  const loc = resolveWeatherLocation(query?.area)
  const forecastCutoff = addDaysIso(today, FORECAST_HORIZON_DAYS)
  const mode = end <= forecastCutoff ? 'forecast' : 'typical'

  const cacheKey = `${mode}|${loc.lat}|${loc.lon}|${start}|${end}`
  const cached = responseCache.get(cacheKey)
  if (cached && cached.expires > Date.now()) {
    return { ...cached.body, cached: true }
  }

  const days =
    mode === 'forecast' ? await fetchForecastDays(loc, start, end) : await fetchTypicalDays(loc, start, end)

  const body = {
    mode,
    locationLabel: loc.label,
    latitude: loc.lat,
    longitude: loc.lon,
    start,
    end,
    days,
    source: mode === 'forecast' ? 'open-meteo-forecast' : 'open-meteo-archive-climate',
    cached: false
  }

  responseCache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, body })
  return body
}
