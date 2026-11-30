import { SITE_ORIGIN } from './site-seo'

/** Payload encoded in legacy client trip-pass barcodes (CODE128). */
export type TransferPassPaymentLevel = 'deposit' | 'paid'

export type ParsedTransferPaymentPass = {
  bookingId: string
  paymentLevel: TransferPassPaymentLevel
}

export type DriverPassTokenScan = {
  kind: 'token'
  token: string
}

export type DriverPassLegacyScan = {
  kind: 'legacy'
  bookingId: string
  paymentLevel: TransferPassPaymentLevel
}

export type DriverPassScan = DriverPassTokenScan | DriverPassLegacyScan

const PASS_PREFIX = 'GSOLPAY'
const DRIVER_PASS_TOKEN_RE = /^[a-f0-9]{48}$/i
const BOOKING_ID_RE = /^[0-9a-f-]{36}$/i

export const buildDriverPassUrl = (driverPassToken: string, siteOrigin: string = SITE_ORIGIN) => {
  const token = driverPassToken.trim().toLowerCase()
  if (!DRIVER_PASS_TOKEN_RE.test(token)) {
    return null
  }
  const origin = siteOrigin.replace(/\/+$/, '')
  return `${origin}/pass/${token}`
}

/** Extract trip-pass token from QR URL or bare hex; legacy GSOLPAY barcodes return `legacy`. */
export const parseDriverPassTokenFromScan = (raw: string): DriverPassScan | null => {
  const normalized = raw.trim()
  if (!normalized) {
    return null
  }

  const tryPath = (pathname: string) => {
    const m = pathname.match(/\/pass\/([a-f0-9]{48})/i)
    if (m?.[1]) {
      return { kind: 'token' as const, token: m[1].toLowerCase() }
    }
    return null
  }

  if (/^https?:\/\//i.test(normalized)) {
    try {
      const url = new URL(normalized)
      const fromPath = tryPath(url.pathname)
      if (fromPath) {
        return fromPath
      }
    } catch {
      /* fall through */
    }
  }

  const inlinePath = tryPath(normalized.startsWith('/') ? normalized : `/${normalized}`)
  if (inlinePath) {
    return inlinePath
  }

  if (DRIVER_PASS_TOKEN_RE.test(normalized)) {
    return { kind: 'token', token: normalized.toLowerCase() }
  }

  const legacy = parseTransferPaymentPass(normalized)
  if (legacy) {
    return {
      kind: 'legacy',
      bookingId: legacy.bookingId,
      paymentLevel: legacy.paymentLevel
    }
  }

  return null
}

export const encodeTransferPaymentPass = (bookingId: string, paymentLevel: TransferPassPaymentLevel) => {
  const id = bookingId.trim()
  const code = paymentLevel === 'paid' ? 'PAID' : 'DEP'
  return `${PASS_PREFIX}|${id}|${code}`
}

export const parseTransferPaymentPass = (raw: string): ParsedTransferPaymentPass | null => {
  const normalized = raw.trim()
  const parts = normalized.split('|')
  if (parts.length !== 3 || parts[0] !== PASS_PREFIX) {
    return null
  }
  const bookingId = parts[1]?.trim()
  const levelRaw = parts[2]?.trim().toUpperCase()
  if (!bookingId || !BOOKING_ID_RE.test(bookingId)) {
    return null
  }
  if (levelRaw === 'PAID') {
    return { bookingId, paymentLevel: 'paid' }
  }
  if (levelRaw === 'DEP') {
    return { bookingId, paymentLevel: 'deposit' }
  }
  return null
}

/** Trip pass activates after deposit or full payment (driver sees live status on scan). */
export const transferPassIsScannable = (paymentStatus: string | null | undefined) => {
  const pay = String(paymentStatus ?? 'unpaid').toLowerCase()
  return pay === 'paid' || pay === 'deposit'
}

export const transferPassPaymentLevelFromStatus = (
  paymentStatus: string | null | undefined
): TransferPassPaymentLevel | null => {
  const pay = String(paymentStatus ?? 'unpaid').toLowerCase()
  if (pay === 'paid') {
    return 'paid'
  }
  if (pay === 'deposit') {
    return 'deposit'
  }
  return null
}

export const formatTransferPassHumanId = (enquiryReferenceId: string | null | undefined, bookingId: string) => {
  const ref = (enquiryReferenceId ?? '').trim()
  if (ref) {
    return ref
  }
  return bookingId.slice(0, 8).toUpperCase()
}