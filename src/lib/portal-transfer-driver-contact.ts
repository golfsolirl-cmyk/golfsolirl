/**
 * Client-visible driver contact — only when booking is paid in full and a phone/name exists.
 * Server must enforce the same gate before returning these fields.
 */

export type PortalDriverContact = {
  readonly name: string | null
  readonly phone: string | null
}

export function isTransferPaidInFull(paymentStatus: string | null | undefined): boolean {
  return String(paymentStatus ?? '').trim().toLowerCase() === 'paid'
}

/** Strip to digits for wa.me / tel: (keeps leading + for tel). */
export function driverPhoneTelHref(phone: string): string {
  const raw = phone.trim()
  const digits = raw.replace(/[^\d+]/g, '')
  const normalized = digits.startsWith('+') ? digits : digits.replace(/\D/g, '')
  return `tel:${normalized}`
}

export function driverWhatsAppHref(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '')
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}

export function buildDriverWhatsAppMessage(opts: {
  readonly guestFirstName?: string | null
  readonly bookingRef?: string | null
  readonly flightNumber?: string | null
  readonly route?: string | null
}): string {
  const name = (opts.guestFirstName || '').trim() || 'there'
  const parts = [
    `Hi, I'm ${name} — Golf Sol Ireland guest.`,
    opts.bookingRef?.trim() ? `Booking ref: ${opts.bookingRef.trim()}.` : null,
    opts.flightNumber?.trim() ? `Flight: ${opts.flightNumber.trim()}.` : null,
    opts.route?.trim() ? `Transfer: ${opts.route.trim()}.` : null,
    'My flight may land early — can we confirm pickup timing?'
  ]
  return parts.filter(Boolean).join(' ')
}

/**
 * Gate: paid in full + at least a name or phone from the assignment row.
 * Never returns email.
 */
export function clientVisibleDriverContact(opts: {
  readonly paymentStatus: string | null | undefined
  readonly driverName?: string | null
  readonly driverPhone?: string | null
}): PortalDriverContact | null {
  if (!isTransferPaidInFull(opts.paymentStatus)) {
    return null
  }
  const name = String(opts.driverName ?? '').trim() || null
  const phone = String(opts.driverPhone ?? '').trim() || null
  if (!name && !phone) {
    return null
  }
  return { name, phone }
}
