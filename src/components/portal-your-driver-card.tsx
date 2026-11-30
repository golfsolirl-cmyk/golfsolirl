import { MessageCircle, Phone } from 'lucide-react'
import {
  buildDriverWhatsAppMessage,
  driverPhoneTelHref,
  driverWhatsAppHref,
  type PortalDriverContact
} from '../lib/portal-transfer-driver-contact'
import { cx } from '../lib/utils'

export type PortalYourDriverCardProps = {
  readonly contact: PortalDriverContact | null
  readonly paidInFull: boolean
  readonly bookingRef?: string | null
  readonly flightNumber?: string | null
  readonly route?: string | null
  readonly guestFirstName?: string | null
  readonly className?: string
  /** Compact Home strip vs full Transfers tab card. */
  readonly compact?: boolean
}

export function PortalYourDriverCard({
  contact,
  paidInFull,
  bookingRef,
  flightNumber,
  route,
  guestFirstName,
  className,
  compact = false
}: PortalYourDriverCardProps) {
  if (!paidInFull || !contact) {
    return (
      <div
        className={cx(
          'rounded-2xl border border-forest-100 bg-offwhite/90 px-4 py-3 text-sm text-forest-700',
          className
        )}
      >
        <p className="font-semibold text-forest-900">Your driver</p>
        <p className="mt-1 leading-relaxed">
          Driver details appear here once your booking is paid in full.
        </p>
      </div>
    )
  }

  const name = contact.name?.trim() || 'Your driver'
  const phone = contact.phone?.trim() || ''
  const waMessage = buildDriverWhatsAppMessage({
    guestFirstName,
    bookingRef,
    flightNumber,
    route
  })

  return (
    <div
      className={cx(
        'rounded-2xl border border-fairway-200 bg-gradient-to-br from-fairway-50/90 to-white px-4 py-4 shadow-soft',
        className
      )}
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-700">Your driver</p>
      <p className={cx('font-display mt-1 font-semibold text-forest-950', compact ? 'text-lg' : 'text-xl')}>
        {name}
      </p>
      {phone ? (
        <p className="mt-1 font-mono text-sm text-forest-800">{phone}</p>
      ) : (
        <p className="mt-1 text-sm text-forest-600">Phone not on file — message Golf Sol if you need to reach them.</p>
      )}
      {phone ? (
        <div className={cx('mt-3 grid gap-2', compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2')}>
          <a
            className="inline-flex min-h-[2.75rem] items-center justify-center gap-2 rounded-full bg-forest-900 px-3 py-2.5 text-sm font-semibold text-white"
            href={driverPhoneTelHref(phone)}
          >
            <Phone aria-hidden className="h-4 w-4" />
            Call
          </a>
          <a
            className="inline-flex min-h-[2.75rem] items-center justify-center gap-2 rounded-full border-2 border-forest-200 bg-white px-3 py-2.5 text-sm font-semibold text-forest-900"
            href={driverWhatsAppHref(phone, waMessage)}
            rel="noopener noreferrer"
            target="_blank"
          >
            <MessageCircle aria-hidden className="h-4 w-4 text-fairway-700" />
            WhatsApp
          </a>
        </div>
      ) : null}
    </div>
  )
}
