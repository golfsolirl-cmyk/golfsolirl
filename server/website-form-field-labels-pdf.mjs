const PICKUP_FREE_TEXT = 'free_text'

const YMD_RE = /^\d{4}-\d{2}-\d{2}/
const DATETIME_RE = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)/

const pad2 = (n) => String(n).padStart(2, '0')

/** Format ISO / ymd as dd/mm/yyyy (Irish ordering) for PDFs and emails. */
const formatIeDate = (raw) => {
  const s = String(raw ?? '').trim()
  if (!s) return ''
  const m = s.match(DATETIME_RE)
  if (m) {
    const [y, mo, d] = m[1].split('-').map(Number)
    return `${pad2(d)}/${pad2(mo)}/${y}, ${m[2]}:${m[3]}`
  }
  const ymd = s.slice(0, 10)
  if (YMD_RE.test(ymd)) {
    const [y, mo, d] = ymd.split('-').map(Number)
    if (Number.isFinite(y) && Number.isFinite(mo) && Number.isFinite(d)) {
      return `${pad2(d)}/${pad2(mo)}/${y}`
    }
  }
  return s
}

const DATEISH_KEY =
  /date|timing|landing|arrival|depart|travel|start|end|return|homeward|tee.?off|collection timing|when/i

/**
 * Display value for PDF rows (mirrors client `formatWebsiteFormFieldValueForDisplay`).
 * @param {string} key
 * @param {string} raw
 */
export const pdfFieldValueDisplay = (key, raw) => {
  const k = String(key ?? '')
    .replace(/^form\./i, '')
    .trim()
  const v = String(raw ?? '').trim()
  if (!v || v === '[object Object]') {
    return ''
  }
  if (k === '_pickupType' && v === PICKUP_FREE_TEXT) {
    return 'Private vehicles: car, people carrier and minibus — matched to your group and bag count.'
  }
  if (
    (k === '_travelDateFrom' ||
      k === '_travelDateTo' ||
      k === 'Travel start date' ||
      k === 'Travel end date' ||
      k === 'Start date' ||
      k === 'End date' ||
      k === 'Arrival date' ||
      k === 'Landing date' ||
      k === 'Return date' ||
      k === 'Homeward date' ||
      k === 'Service date (already here)' ||
      k === 'Collection timing' ||
      DATEISH_KEY.test(k)) &&
    YMD_RE.test(v)
  ) {
    return formatIeDate(v)
  }
  return v
}

/**
 * Plain labels for website form `fields` keys (mirrors client `getWebsiteFormFieldLabel` — keep in sync for PDFs).
 * @param {string} key
 */
export const pdfFieldLabel = (key) => {
  const k = String(key ?? '')
    .replace(/^form\./i, '')
    .trim()
  const map = {
    _pax: 'Passengers',
    _pickupType: 'Pickup type',
    _pickupId: 'Pickup reference',
    _pickupLabel: 'Pickup location',
    _dropoffType: 'Drop-off type',
    _dropoffId: 'Drop-off reference',
    _dropoffLabel: 'Drop-off location',
    _quoteIntent: 'Quote intent',
    _travelDateFrom: 'Tee-off / travel start',
    _travelDateTo: 'Homeward / travel end',
    _alreadyAtMalagaAgp: 'Already at Málaga (AGP)',
    _bundleNights: 'Nights',
    _bundleRounds: 'Rounds',
    Passengers: 'Passengers',
    'Trip timing': 'Trip timing',
    'Collection point': 'Collection point',
    Destination: 'Destination',
    'Collection timing': 'Collection timing',
    ASAP: 'ASAP',
    'Travel start date': 'Tee-off / travel start',
    'Travel end date': 'Homeward / travel end',
    'Start date': 'Tee-off / travel start',
    'End date': 'Homeward / travel end',
    'Service date (already here)': 'Service date (already here)',
    'Public form': 'Public form',
    Interest: 'Interest',
    Golfers: 'Golfers',
    'Non-golfers': 'Non-golfers',
    'Group size': 'Group size',
    Nights: 'Nights',
    Rounds: 'Rounds'
  }
  if (map[k]) {
    return map[k]
  }
  if (k.startsWith('_')) {
    const rest = k.slice(1).replace(/_/g, ' ')
    return rest.replace(/\b\w/g, (c) => c.toUpperCase())
  }
  if (/[\s/]/.test(k) || /^[A-Z][a-z]/.test(k)) {
    return k
  }
  return k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/**
 * Filter blank / useless optional fields before PDF / email tables.
 * @param {Record<string, unknown>} fields
 * @returns {[string, string][]}
 */
export const pdfVisibleFieldEntries = (fields) => {
  if (!fields || typeof fields !== 'object') return []
  const out = []
  for (const [key, raw] of Object.entries(fields)) {
    if (raw == null) continue
    if (typeof raw === 'object') continue
    const display = pdfFieldValueDisplay(key, String(raw))
    if (!display.trim()) continue
    if (/^(yes|no|true|false)$/i.test(display) && /terms|gdpr|privacy|accepted/i.test(key)) {
      continue
    }
    out.push([key, display])
  }
  return out
}
