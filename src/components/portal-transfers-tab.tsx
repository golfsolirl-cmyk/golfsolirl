import { Car, ExternalLink, QrCode } from 'lucide-react'
import { TransferPaymentStatusBadge } from './transfer-payment-status-badge'
import { PortalTransferLegMapLazy } from './portal-transfer-leg-map-lazy'
import { PortalYourDriverCard } from './portal-your-driver-card'
import { buildDriverPassUrl } from '../lib/transfer-payment-pass'
import { isTransferPaidInFull, type PortalDriverContact } from '../lib/portal-transfer-driver-contact'
import { cx } from '../lib/utils'

export type PortalTransfersTabBooking = {
  readonly id: string
  readonly pickup_label: string
  readonly dropoff_label: string
  readonly pickup_lat?: number | null
  readonly pickup_lng?: number | null
  readonly dropoff_lat?: number | null
  readonly dropoff_lng?: number | null
  readonly scheduled_at?: string | null
  readonly client_timing_note?: string | null
  readonly inbound_flight_number?: string | null
  readonly passengers?: number | null
  readonly vehicle_label?: string | null
  readonly golf_bags?: number | null
  readonly luggage_bags?: number | null
  readonly enquiry_reference_id?: string | null
  readonly payment_status?: string | null
  readonly deposit_percent?: number | null
  readonly status?: string | null
  readonly cancel_reason?: string | null
  readonly driver_pass_token?: string | null
  readonly driver_contact?: PortalDriverContact | null
}

export type PortalTransfersTabProps = {
  readonly bookings: readonly PortalTransfersTabBooking[]
  readonly guestFirstName?: string | null
}

function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/Madrid'
  })
}

function formatTime(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Madrid'
  })
}

function Detail({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.65rem] font-bold uppercase tracking-wide text-forest-500">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium text-forest-950">{value}</dd>
    </div>
  )
}

function canShowMap(t: PortalTransfersTabBooking): boolean {
  return (
    t.pickup_lat != null &&
    t.pickup_lng != null &&
    t.dropoff_lat != null &&
    t.dropoff_lng != null &&
    Number.isFinite(t.pickup_lat) &&
    Number.isFinite(t.pickup_lng) &&
    Number.isFinite(t.dropoff_lat) &&
    Number.isFinite(t.dropoff_lng)
  )
}

function activeBookings(rows: readonly PortalTransfersTabBooking[]) {
  return rows.filter((t) => String(t.status ?? '').toLowerCase() !== 'cancelled')
}

export function PortalTransfersTab({ bookings, guestFirstName }: PortalTransfersTabProps) {
  const rows = activeBookings(bookings).slice().sort((a, b) => {
    const ta = a.scheduled_at ? new Date(a.scheduled_at).getTime() : Number.POSITIVE_INFINITY
    const tb = b.scheduled_at ? new Date(b.scheduled_at).getTime() : Number.POSITIVE_INFINITY
    return ta - tb
  })

  if (rows.length === 0) {
    return (
      <section className="rounded-[1.75rem] border border-forest-100 bg-white px-5 py-8 shadow-soft sm:px-7">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest-900 text-white">
            <Car aria-hidden className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-semibold text-forest-950">Your transfers</h2>
            <p className="mt-2 max-w-xl text-base leading-relaxed text-forest-600">
              When Golf Sol Ireland books a private transfer for your trip, the route map and pickup details will show
              here.
            </p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <div className="min-w-0 space-y-6">
      <section className="rounded-[1.75rem] border border-forest-100 bg-white px-5 py-6 shadow-soft sm:px-7">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">Transfers</p>
        <h2 className="font-display mt-2 text-2xl font-semibold text-forest-950 sm:text-3xl">Your private rides</h2>
        <p className="mt-2 max-w-2xl text-base text-forest-600">
          Each booking shows the route map and pickup details. Driver contact appears after the booking is paid in full.
        </p>
      </section>

      <ul className="space-y-5">
        {rows.map((t) => {
          const dateLabel = formatDate(t.scheduled_at)
          const timeLabel = formatTime(t.scheduled_at)
          const timingNote = t.client_timing_note?.trim() || null
          const flight = t.inbound_flight_number?.trim() || null
          const ref = t.enquiry_reference_id?.trim() || null
          const paid = isTransferPaidInFull(t.payment_status)
          const passToken = t.driver_pass_token?.trim() || ''
          const passUrl = passToken ? buildDriverPassUrl(passToken) : null
          const route = `${t.pickup_label} → ${t.dropoff_label}`

          return (
            <li
              className="min-w-0 overflow-hidden rounded-[1.75rem] border border-forest-100 bg-white shadow-soft"
              key={t.id}
            >
              <div className="border-b border-forest-100 px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-center gap-2">
                  <TransferPaymentStatusBadge
                    deposit_percent={t.deposit_percent}
                    payment_status={t.payment_status}
                    size="sm"
                  />
                  {ref ? <span className="font-mono text-xs font-semibold text-forest-800">{ref}</span> : null}
                </div>
                <h3 className="font-display mt-2 break-words text-lg font-semibold leading-snug text-forest-950 sm:text-xl">
                  {route}
                </h3>
              </div>

              <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-3">
                  {canShowMap(t) ? (
                    <PortalTransferLegMapLazy
                      dropoffLabel={t.dropoff_label}
                      dropoffLat={t.dropoff_lat!}
                      dropoffLng={t.dropoff_lng!}
                      pickupLabel={t.pickup_label}
                      pickupLat={t.pickup_lat!}
                      pickupLng={t.pickup_lng!}
                    />
                  ) : (
                    <p className="rounded-xl border border-dashed border-forest-200 bg-offwhite/80 px-3 py-4 text-sm text-forest-600">
                      Route map appears when pickup and drop-off pins are on file.
                    </p>
                  )}
                </div>

                <div className="min-w-0 space-y-4">
                  <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {dateLabel ? <Detail label="Date" value={dateLabel} /> : null}
                    {timeLabel ? <Detail label="Pickup time" value={`${timeLabel} (Costa)`} /> : null}
                    {!timeLabel && timingNote ? <Detail label="Timing" value={timingNote} /> : null}
                    <Detail label="Pickup" value={t.pickup_label} />
                    <Detail label="Drop-off" value={t.dropoff_label} />
                    {flight ? <Detail label="Flight" value={flight} /> : null}
                    {t.passengers != null ? (
                      <Detail label="Passengers" value={String(t.passengers)} />
                    ) : null}
                    {t.golf_bags != null ? <Detail label="Golf bags" value={String(t.golf_bags)} /> : null}
                    {t.luggage_bags != null ? <Detail label="Bags" value={String(t.luggage_bags)} /> : null}
                    {t.vehicle_label?.trim() ? (
                      <Detail label="Vehicle" value={t.vehicle_label.trim()} />
                    ) : null}
                    {ref ? <Detail label="Booking reference" value={ref} /> : null}
                  </dl>

                  <PortalYourDriverCard
                    bookingRef={ref}
                    contact={t.driver_contact ?? null}
                    flightNumber={flight}
                    guestFirstName={guestFirstName}
                    paidInFull={paid}
                    route={route}
                  />

                  {passUrl && (paid || String(t.payment_status).toLowerCase() === 'deposit') ? (
                    <a
                      className={cx(
                        'inline-flex min-h-[2.75rem] w-full items-center justify-center gap-2 rounded-full border-2 border-forest-200 bg-white px-4 py-2.5 text-sm font-semibold text-forest-900 sm:w-auto'
                      )}
                      href={passUrl}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <QrCode aria-hidden className="h-4 w-4" />
                      Open driver pass
                      <ExternalLink aria-hidden className="h-3.5 w-3.5 opacity-70" />
                    </a>
                  ) : null}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
