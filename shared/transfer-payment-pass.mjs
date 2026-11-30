/** Shared trip-pass helpers (browser + server). */

const PASS_PREFIX = 'GSOLPAY'
const DRIVER_PASS_TOKEN_RE = /^[a-f0-9]{48}$/i
const BOOKING_ID_RE = /^[0-9a-f-]{36}$/i

/**
 * @param {string} bookingId
 * @param {'deposit' | 'paid'} paymentLevel
 */
export const encodeTransferPaymentPass = (bookingId, paymentLevel) => {
  const id = String(bookingId || '').trim()
  const code = paymentLevel === 'paid' ? 'PAID' : 'DEP'
  return `${PASS_PREFIX}|${id}|${code}`
}

/**
 * @param {string | null | undefined} enquiryReferenceId
 * @param {string} bookingId
 */
export const formatTransferPassHumanId = (enquiryReferenceId, bookingId) => {
  const ref = String(enquiryReferenceId ?? '').trim()
  if (ref) {
    return ref
  }
  return String(bookingId ?? '').slice(0, 8).toUpperCase()
}

/**
 * @param {string} driverPassToken
 * @param {string} [siteOrigin]
 */
export const buildDriverPassUrl = (driverPassToken, siteOrigin = 'https://www.golfsolirl.com') => {
  const token = String(driverPassToken || '')
    .trim()
    .toLowerCase()
  if (!DRIVER_PASS_TOKEN_RE.test(token)) {
    return null
  }
  const origin = String(siteOrigin || 'https://www.golfsolirl.com').replace(/\/+$/, '')
  return `${origin}/pass/${token}`
}

/**
 * @param {string} passUrl
 * @param {string} driverToken
 */
export const buildDriverModePassUrl = (passUrl, driverToken) => {
  const base = String(passUrl || '').trim()
  const tok = String(driverToken || '').trim()
  if (!base || !tok) {
    return base
  }
  const joiner = base.includes('?') ? '&' : '?'
  return `${base}${joiner}driver=${encodeURIComponent(tok)}`
}

export { DRIVER_PASS_TOKEN_RE, BOOKING_ID_RE, PASS_PREFIX }
