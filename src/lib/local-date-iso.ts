/**
 * Civil calendar dates without UTC off-by-one.
 * Booking “today” uses Europe/Madrid (Costa ops day). Display helpers may still
 * use the browser’s local zone when that is intentional.
 */

export const BOOKING_TIME_ZONE = 'Europe/Madrid'

/** Parts of `now` in a given IANA zone (24h clock). */
export function getZonedDateTimeParts(
  now = new Date(),
  timeZone: string = BOOKING_TIME_ZONE
): { year: number; month: number; day: number; hour: number; minute: number } {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  })
  const parts = fmt.formatToParts(now)
  const read = (type: Intl.DateTimeFormatPartTypes) => {
    const v = parts.find((p) => p.type === type)?.value
    return v ? Number(v) : NaN
  }
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute')
  }
}

/** Civil date as `yyyy-mm-dd` in the booking timezone (default Europe/Madrid). */
export function getLocalDateIso(d = new Date(), timeZone: string = BOOKING_TIME_ZONE): string {
  const { year, month, day } = getZonedDateTimeParts(d, timeZone)
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    // Extremely defensive fallback — browser local civil date.
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const dayLocal = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${dayLocal}`
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** `HH:mm` in the booking timezone. */
export function getLocalTimeHm(d = new Date(), timeZone: string = BOOKING_TIME_ZONE): string {
  const { hour, minute } = getZonedDateTimeParts(d, timeZone)
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/** `yyyy-MM-ddTHH:mm` for `datetime-local` min attributes (booking zone). */
export function getDatetimeLocalMin(d = new Date(), timeZone: string = BOOKING_TIME_ZONE): string {
  return `${getLocalDateIso(d, timeZone)}T${getLocalTimeHm(d, timeZone)}`
}
