/**
 * Season travel-month options for Costa del Sol trips (Mar–Nov).
 * Shared by planner UI and enquiry server validation.
 */

export const TRAVEL_SEASON_MONTHS = Object.freeze([3, 4, 5, 6, 7, 8, 9, 10, 11])

export const TRAVEL_MONTH_NAMES = Object.freeze([
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
])

export const FLEXIBLE_TRAVEL_MONTH_VALUE = 'flexible'
export const FLEXIBLE_TRAVEL_MONTH_LABEL = 'Flexible / not sure yet'

export const PAST_TRAVEL_MONTH_ERROR =
  'Please choose a travel month from this month onwards — past months cannot be selected.'

const BOOKING_TIME_ZONE = 'Europe/Madrid'

/**
 * Current civil year-month `YYYY-MM` in the booking timezone.
 * The current month is still valid until it ends.
 */
export const getCurrentYearMonth = (now = new Date(), timeZone = BOOKING_TIME_ZONE) => {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit'
  })
  const parts = fmt.formatToParts(now)
  const year = Number(parts.find((p) => p.type === 'year')?.value)
  const month = Number(parts.find((p) => p.type === 'month')?.value)
  if (!Number.isFinite(year) || !Number.isFinite(month)) {
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    return `${y}-${m}`
  }
  return `${year}-${String(month).padStart(2, '0')}`
}

const ymKey = (year, month) => `${year}-${String(month).padStart(2, '0')}`

/**
 * Dynamic Mar–Nov options from the current month forward through next season year.
 * Always includes “Flexible / not sure yet”.
 */
export const buildTravelMonthOptions = (now = new Date(), timeZone = BOOKING_TIME_ZONE) => {
  const currentYm = getCurrentYearMonth(now, timeZone)
  const startYear = Number(currentYm.slice(0, 4))
  const options = [
    { value: FLEXIBLE_TRAVEL_MONTH_VALUE, label: FLEXIBLE_TRAVEL_MONTH_LABEL }
  ]

  for (let year = startYear; year <= startYear + 1; year += 1) {
    for (const month of TRAVEL_SEASON_MONTHS) {
      const value = ymKey(year, month)
      if (value < currentYm) continue
      options.push({
        value,
        label: `${TRAVEL_MONTH_NAMES[month - 1]} ${year}`
      })
    }
  }

  return options
}

/** True when value is flexible / empty / allowed future (or current) season month. */
export const isAllowedTravelMonthValue = (raw, now = new Date(), timeZone = BOOKING_TIME_ZONE) => {
  const value = String(raw ?? '').trim()
  if (!value) return true
  const lower = value.toLowerCase()
  if (
    lower === FLEXIBLE_TRAVEL_MONTH_VALUE ||
    lower === 'flexible' ||
    lower.startsWith('flexible')
  ) {
    return true
  }

  // Accept `YYYY-MM` or labels like `March 2027`.
  let ym = ''
  const iso = value.match(/^(\d{4})-(\d{2})$/)
  if (iso) {
    ym = `${iso[1]}-${iso[2]}`
  } else {
    const named = value.match(/^([A-Za-z]+)\s+(\d{4})$/)
    if (named) {
      const monthIdx = TRAVEL_MONTH_NAMES.findIndex(
        (n) => n.toLowerCase() === named[1].toLowerCase()
      )
      if (monthIdx >= 0) {
        ym = ymKey(Number(named[2]), monthIdx + 1)
      }
    }
  }

  if (!ym) {
    // Unknown free-text — do not block (legacy / notes).
    return true
  }

  const monthNum = Number(ym.slice(5, 7))
  if (!TRAVEL_SEASON_MONTHS.includes(monthNum)) {
    return false
  }

  return ym >= getCurrentYearMonth(now, timeZone)
}

/**
 * Error message when a submitted travel month is in the past (or out of season).
 * Returns null when OK / not applicable.
 */
export const pastTravelMonthErrorMessage = (raw, now = new Date(), timeZone = BOOKING_TIME_ZONE) => {
  if (isAllowedTravelMonthValue(raw, now, timeZone)) return null
  return PAST_TRAVEL_MONTH_ERROR
}

/**
 * Scan enquiry form fields for a travel-month value (`When`, `_whenMonth`, etc.).
 */
export const assertFormTravelMonthNotPast = (fields, now = new Date()) => {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return null

  const str = (key) => {
    const v = fields[key]
    if (typeof v === 'string') return v.trim()
    return ''
  }

  const candidates = [
    str('When'),
    str('_whenMonth'),
    str('whenMonth'),
    str('Travel month'),
    str('travelMonth')
  ].filter(Boolean)

  for (const value of candidates) {
    const err = pastTravelMonthErrorMessage(value, now)
    if (err) return err
  }
  return null
}
