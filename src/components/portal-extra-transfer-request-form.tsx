import { useEffect, useMemo, useState } from 'react'
import { approxRoadDriveBetween } from '../lib/map-drive-pairing'
import { aboutDriveMinutesPhrase } from '../lib/map-simple-route'
import {
  assertExtraTransferRequestPayload,
  extraTransferOutsideTripWarning,
  type ExtraTransferPlaceKind,
  type ExtraTransferReason,
  type ExtraTransferRequestRow
} from '../lib/extra-transfer-request-validation'
import type { ExtraTransferBookingContext } from '../lib/extra-transfer-booking-context'
import { formatDateDdMmYyyy } from '../lib/date-format-ie'
import { getLocalDateIso } from '../lib/local-date-iso'
import { cx } from '../lib/utils'
import { useAuth } from '../providers/auth-provider'

type PlaceDraft = {
  kind: ExtraTransferPlaceKind | ''
  label: string
  detail: string
  lat: number | null
  lng: number | null
}

const REASON_CHIPS: { id: ExtraTransferReason; label: string }[] = [
  { id: 'night_out', label: 'Night out' },
  { id: 'golf', label: 'Golf' },
  { id: 'airport', label: 'Airport' },
  { id: 'restaurant', label: 'Restaurant' },
  { id: 'other', label: 'Other' }
]

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const MINS = [0, 15, 30, 45]

const statusCopy = (status: string) =>
  ({
    new: 'Received — waiting for a price',
    priced: 'Price ready — accept if you are happy',
    confirmed: 'Accepted',
    declined: 'Declined',
    paid: 'Paid',
    refunded: 'Refunded',
    cancelled_unpaid: 'Cancelled'
  })[status] || status

const chipClass = (active: boolean) =>
  cx(
    'min-h-11 rounded-xl border px-3.5 py-2.5 text-left font-ge text-sm font-semibold transition',
    active
      ? 'border-gs-green bg-gs-green text-white shadow-sm'
      : 'border-forest-200 bg-white text-forest-900 hover:border-gs-green/50'
  )

function PlaceChips(props: {
  readonly id: string
  readonly label: string
  readonly value: PlaceDraft
  readonly onChange: (next: PlaceDraft) => void
  readonly context: ExtraTransferBookingContext
  readonly exclude?: PlaceDraft | null
}) {
  const { context, value, onChange, exclude } = props
  const hotelDisabled =
    !context.hotel ||
    (exclude?.kind === 'hotel' && exclude.label === context.hotel.label)
  const airportDisabled =
    exclude?.kind === 'airport' && exclude.label === context.airport.label

  const pick = (next: PlaceDraft) => onChange(next)

  return (
    <fieldset className="space-y-2">
      <legend className="font-ge text-xs font-extrabold uppercase tracking-[0.16em] text-forest-700">
        {props.label}
      </legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button
          className={chipClass(value.kind === 'hotel')}
          disabled={hotelDisabled}
          onClick={() =>
            context.hotel &&
            pick({
              kind: 'hotel',
              label: context.hotel.label,
              detail: '',
              lat: context.hotel.lat,
              lng: context.hotel.lng
            })
          }
          type="button"
        >
          My hotel
          {context.hotel ? (
            <span className="mt-0.5 block text-[0.7rem] font-medium leading-snug opacity-90">
              {context.hotel.label}
            </span>
          ) : (
            <span className="mt-0.5 block text-[0.7rem] font-medium opacity-70">Not on file</span>
          )}
        </button>
        <button
          className={chipClass(value.kind === 'golf_course')}
          disabled={context.courses.length === 0}
          onClick={() => {
            const first = context.courses[0]
            if (!first) return
            pick({
              kind: 'golf_course',
              label: first.label,
              detail: first.detail || first.label,
              lat: first.lat,
              lng: first.lng
            })
          }}
          type="button"
        >
          My golf course
          {context.courses.length === 0 ? (
            <span className="mt-0.5 block text-[0.7rem] font-medium opacity-70">Not on file</span>
          ) : null}
        </button>
        <button
          className={chipClass(value.kind === 'airport')}
          disabled={airportDisabled}
          onClick={() =>
            pick({
              kind: 'airport',
              label: context.airport.label,
              detail: '',
              lat: context.airport.lat,
              lng: context.airport.lng
            })
          }
          type="button"
        >
          Málaga Airport (AGP)
        </button>
        <button
          className={chipClass(value.kind === 'other')}
          onClick={() =>
            pick({
              kind: 'other',
              label: 'Somewhere else',
              detail: value.kind === 'other' ? value.detail : '',
              lat: null,
              lng: null
            })
          }
          type="button"
        >
          Somewhere else
        </button>
      </div>
      {value.kind === 'golf_course' && context.courses.length > 1 ? (
        <label className="block">
          <span className="sr-only">Which course</span>
          <select
            className="mt-1 w-full rounded-xl border border-forest-200 bg-white px-3 py-3 font-ge text-base text-forest-950"
            onChange={(e) => {
              const c = context.courses.find((x) => x.label === e.target.value)
              if (!c) return
              pick({
                kind: 'golf_course',
                label: c.label,
                detail: c.detail || c.label,
                lat: c.lat,
                lng: c.lng
              })
            }}
            value={value.detail || value.label}
          >
            {context.courses.map((c) => (
              <option key={c.label} value={c.label}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {value.kind === 'other' ? (
        <label className="block">
          <span className="mb-1 block font-ge text-sm font-semibold text-forest-800">Place or address</span>
          <input
            className="w-full rounded-xl border border-forest-200 bg-white px-3 py-3 font-ge text-base text-forest-950"
            onChange={(e) =>
              pick({
                kind: 'other',
                label: 'Somewhere else',
                detail: e.target.value,
                lat: null,
                lng: null
              })
            }
            placeholder="Hotel name, restaurant, street…"
            value={value.detail}
          />
        </label>
      ) : null}
    </fieldset>
  )
}

export function PortalExtraTransferRequestPanel(props: {
  readonly firstName: string
  readonly context: ExtraTransferBookingContext
  readonly accessToken: string | null
}) {
  const { session } = useAuth()
  const token = props.accessToken || session?.access_token || null
  const today = getLocalDateIso(new Date())
  const maxPax = props.context.groupSize && props.context.groupSize >= 1 ? props.context.groupSize : 8

  const [from, setFrom] = useState<PlaceDraft>(() =>
    props.context.hotel
      ? {
          kind: 'hotel',
          label: props.context.hotel.label,
          detail: '',
          lat: props.context.hotel.lat,
          lng: props.context.hotel.lng
        }
      : { kind: '', label: '', detail: '', lat: null, lng: null }
  )
  const [to, setTo] = useState<PlaceDraft>({ kind: '', label: '', detail: '', lat: null, lng: null })
  const [date, setDate] = useState('')
  const [hour, setHour] = useState(10)
  const [minute, setMinute] = useState(0)
  const [passengers, setPassengers] = useState(1)
  const [reason, setReason] = useState<ExtraTransferReason>('')
  const [notes, setNotes] = useState('')
  const [flight, setFlight] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [tableMissing, setTableMissing] = useState(false)
  const [requests, setRequests] = useState<ExtraTransferRequestRow[]>([])
  const [acceptBusyId, setAcceptBusyId] = useState<string | null>(null)

  const airportInvolved = from.kind === 'airport' || to.kind === 'airport'

  const routeCaption = useMemo(() => {
    if (from.lat == null || from.lng == null || to.lat == null || to.lng == null) return null
    if (!from.label || !to.label) return null
    const drive = approxRoadDriveBetween(from.lat, from.lng, to.lat, to.lng)
    const fromName = from.kind === 'other' ? from.detail || from.label : from.label
    const toName = to.kind === 'other' ? to.detail || to.label : to.label
    return `From ${fromName} to ${toName}, ${aboutDriveMinutesPhrase(drive.minutes)}`
  }, [from, to])

  const approxMinutes = useMemo(() => {
    if (from.lat == null || from.lng == null || to.lat == null || to.lng == null) return null
    return approxRoadDriveBetween(from.lat, from.lng, to.lat, to.lng).minutes
  }, [from, to])

  useEffect(() => {
    if (!date) {
      setWarning(null)
      return
    }
    setWarning(
      extraTransferOutsideTripWarning(date, props.context.tripDateFrom, props.context.tripDateTo)
    )
  }, [date, props.context.tripDateFrom, props.context.tripDateTo])

  const loadMine = async () => {
    if (!token) return
    try {
      const res = await fetch('/api/extra-transfer-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action: 'list_mine' })
      })
      const data = (await res.json().catch(() => ({}))) as {
        requests?: ExtraTransferRequestRow[]
        tableMissing?: boolean
        code?: string
        message?: string
      }
      if (data.tableMissing || data.code === 'TABLE_MISSING') {
        setTableMissing(true)
        setRequests([])
        return
      }
      setTableMissing(false)
      if (res.ok && Array.isArray(data.requests)) {
        setRequests(data.requests)
      }
    } catch {
      /* ignore list errors — form still usable */
    }
  }

  useEffect(() => {
    void loadMine()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once when token available
  }, [token])

  const onSubmit = async () => {
    setError(null)
    setSuccess(null)
    if (!token) {
      setError('Sign in again to request a transfer.')
      return
    }
    if (!from.kind || !to.kind) {
      setError('Choose From and To.')
      return
    }

    const payload = {
      transferDate: date,
      pickupHour: hour,
      pickupMinute: minute,
      passengers,
      fromKind: from.kind,
      fromLabel: from.label,
      fromDetail: from.detail,
      fromLat: from.lat,
      fromLng: from.lng,
      toKind: to.kind,
      toLabel: to.label,
      toDetail: to.detail,
      toLat: to.lat,
      toLng: to.lng,
      reason,
      notes,
      flightNumber: flight,
      approxDriveMinutes: approxMinutes,
      tripDateFrom: props.context.tripDateFrom,
      tripDateTo: props.context.tripDateTo,
      enquiryReferenceId: props.context.enquiryReferenceId,
      maxPassengers: maxPax
    }

    const checked = assertExtraTransferRequestPayload(payload, { maxPassengers: maxPax })
    if (!checked.ok) {
      setError(checked.message)
      return
    }

    setBusy(true)
    try {
      const res = await fetch('/api/extra-transfer-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action: 'create', ...payload })
      })
      const data = (await res.json().catch(() => ({}))) as {
        message?: string
        code?: string
        warning?: string | null
        request?: ExtraTransferRequestRow
      }
      if (!res.ok || data.code === 'TABLE_MISSING') {
        if (data.code === 'TABLE_MISSING') setTableMissing(true)
        setError(data.message || 'Could not send your request.')
        return
      }
      setSuccess(
        props.firstName
          ? `Thanks ${props.firstName} — your transfer request is with the desk. We will email you when a price is ready.`
          : 'Your transfer request is with the desk. We will email you when a price is ready.'
      )
      if (data.warning) setWarning(data.warning)
      setTo({ kind: '', label: '', detail: '', lat: null, lng: null })
      setNotes('')
      setFlight('')
      setReason('')
      await loadMine()
    } catch {
      setError('Network error. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const acceptPrice = async (id: string, expectedAmountEur: number) => {
    if (!token) return
    setAcceptBusyId(id)
    setError(null)
    try {
      const res = await fetch('/api/extra-transfer-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action: 'accept', requestId: id, expectedAmountEur })
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) {
        setError(data.message || 'Could not accept the price.')
        return
      }
      setSuccess(props.firstName ? `${props.firstName}, you accepted the price.` : 'Price accepted.')
      await loadMine()
    } catch {
      setError('Network error. Try again.')
    } finally {
      setAcceptBusyId(null)
    }
  }

  if (tableMissing) {
    return (
      <section
        className="rounded-[1.75rem] border border-forest-100 bg-white p-5 shadow-soft sm:p-6"
        id="request-transfer"
      >
        <h2 className="font-ge text-xl font-extrabold text-forest-950">Request a transfer</h2>
        <p className="mt-2 font-ge text-sm text-forest-700">
          This feature will open here once the desk has finished setup. Message us if you need a run in the meantime.
        </p>
      </section>
    )
  }

  return (
    <section
      className="scroll-mt-28 space-y-6 rounded-[1.75rem] border border-forest-100 bg-white p-5 shadow-soft sm:p-6"
      id="request-transfer"
    >
      <div>
        <p className="font-ge text-xs font-extrabold uppercase tracking-[0.18em] text-gs-green">Extra transfer</p>
        <h2 className="mt-1 font-ge text-2xl font-extrabold text-forest-950">
          {props.firstName ? `${props.firstName}, request a transfer` : 'Request a transfer'}
        </h2>
        <p className="mt-2 max-w-xl font-ge text-sm leading-relaxed text-forest-700">
          Already booked? Ask for another private run — night out, golf, airport, or somewhere else. No price is shown
          until the desk sends one.
        </p>
      </div>

      <div className="grid gap-4">
        <label className="block">
          <span className="mb-1.5 block font-ge text-xs font-extrabold uppercase tracking-[0.14em] text-forest-700">
            Date
          </span>
          <input
            className="w-full rounded-xl border border-forest-200 bg-white px-3 py-3 font-ge text-base text-forest-950"
            min={today}
            onChange={(e) => setDate(e.target.value)}
            type="date"
            value={date}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block font-ge text-xs font-extrabold uppercase tracking-[0.14em] text-forest-700">
              Hour
            </span>
            <select
              className="w-full rounded-xl border border-forest-200 bg-white px-3 py-3 font-ge text-base"
              onChange={(e) => setHour(Number(e.target.value))}
              value={hour}
            >
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block font-ge text-xs font-extrabold uppercase tracking-[0.14em] text-forest-700">
              Min
            </span>
            <select
              className="w-full rounded-xl border border-forest-200 bg-white px-3 py-3 font-ge text-base"
              onChange={(e) => setMinute(Number(e.target.value))}
              value={minute}
            >
              {MINS.map((m) => (
                <option key={m} value={m}>
                  {String(m).padStart(2, '0')}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block font-ge text-xs font-extrabold uppercase tracking-[0.14em] text-forest-700">
            Passengers
          </span>
          <select
            className="w-full rounded-xl border border-forest-200 bg-white px-3 py-3 font-ge text-base"
            onChange={(e) => setPassengers(Number(e.target.value))}
            value={passengers}
          >
            {Array.from({ length: maxPax }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <PlaceChips
          context={props.context}
          exclude={to.kind ? to : null}
          id="from"
          label="From"
          onChange={setFrom}
          value={from}
        />
        <PlaceChips
          context={props.context}
          exclude={from.kind ? from : null}
          id="to"
          label="To"
          onChange={setTo}
          value={to}
        />

        {routeCaption ? (
          <p className="rounded-xl bg-forest-50 px-4 py-3 font-ge text-sm font-semibold text-forest-900">
            {routeCaption}
          </p>
        ) : null}

        <fieldset>
          <legend className="mb-2 font-ge text-xs font-extrabold uppercase tracking-[0.14em] text-forest-700">
            Reason (optional)
          </legend>
          <div className="flex flex-wrap gap-2">
            {REASON_CHIPS.map((r) => (
              <button
                className={chipClass(reason === r.id)}
                key={r.id}
                onClick={() => setReason((prev) => (prev === r.id ? '' : r.id))}
                type="button"
              >
                {r.label}
              </button>
            ))}
          </div>
        </fieldset>

        {airportInvolved ? (
          <label className="block">
            <span className="mb-1.5 block font-ge text-xs font-extrabold uppercase tracking-[0.14em] text-forest-700">
              Flight number
            </span>
            <input
              className="w-full rounded-xl border border-forest-200 bg-white px-3 py-3 font-ge text-base uppercase"
              onChange={(e) => setFlight(e.target.value)}
              placeholder="e.g. EI562"
              value={flight}
            />
          </label>
        ) : null}

        <label className="block">
          <span className="mb-1.5 block font-ge text-xs font-extrabold uppercase tracking-[0.14em] text-forest-700">
            Notes (optional)
          </span>
          <textarea
            className="min-h-[88px] w-full rounded-xl border border-forest-200 bg-white px-3 py-3 font-ge text-base"
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anything the driver should know…"
            value={notes}
          />
        </label>

        {warning ? (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 font-ge text-sm text-amber-950" role="status">
            {warning}
          </p>
        ) : null}
        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 font-ge text-sm text-rose-900" role="alert">
            {error}
          </p>
        ) : null}
        {success ? (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 font-ge text-sm text-emerald-950" role="status">
            {success}
          </p>
        ) : null}

        <button
          className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-forest-900 px-4 py-3.5 font-ge text-base font-bold text-white transition hover:bg-forest-800 disabled:opacity-60"
          disabled={busy}
          onClick={() => void onSubmit()}
          type="button"
        >
          {busy ? 'Sending…' : 'Send transfer request'}
        </button>
      </div>

      {requests.length > 0 ? (
        <div className="border-t border-forest-100 pt-5">
          <h3 className="font-ge text-lg font-extrabold text-forest-950">Your transfer requests</h3>
          <ul className="mt-3 space-y-3">
            {requests.map((r) => {
              const frozen = r.status === 'cancelled_unpaid' || r.status === 'refunded'
              const showPrice =
                r.client_price_eur != null &&
                r.price_sent_at &&
                (r.status === 'priced' ||
                  r.status === 'confirmed' ||
                  r.status === 'paid' ||
                  r.status === 'refunded' ||
                  r.status === 'cancelled_unpaid')
              return (
                <li
                  className={cx(
                    'rounded-2xl border border-forest-100 bg-forest-50/60 px-4 py-3',
                    frozen && 'opacity-60 grayscale-[0.35]'
                  )}
                  key={r.id}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-ge text-sm font-bold text-forest-950">
                      {formatDateDdMmYyyy(r.transfer_date)} ·{' '}
                      {String(r.pickup_hour).padStart(2, '0')}:{String(r.pickup_minute).padStart(2, '0')}
                    </p>
                    {r.status === 'cancelled_unpaid' ? (
                      <span className="rounded-full bg-rose-700 px-2.5 py-0.5 font-ge text-[10px] font-bold uppercase tracking-wide text-white">
                        Cancelled
                      </span>
                    ) : null}
                    {r.status === 'refunded' ? (
                      <span className="rounded-full bg-violet-700 px-2.5 py-0.5 font-ge text-[10px] font-bold uppercase tracking-wide text-white">
                        Refunded
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 font-ge text-sm text-forest-800">
                    {r.from_kind === 'other' ? r.from_detail || r.from_label : r.from_label}
                    {' → '}
                    {r.to_kind === 'other' ? r.to_detail || r.to_label : r.to_label}
                  </p>
                  <p className="mt-1 font-ge text-xs font-semibold uppercase tracking-wide text-forest-600">
                    {statusCopy(r.status)}
                    {showPrice
                      ? ` · ${new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(r.client_price_eur as number)}`
                      : ''}
                  </p>
                  {r.status === 'cancelled_unpaid' ? (
                    <p className="mt-2 font-ge text-sm text-forest-700">Cancelled — payment not received</p>
                  ) : null}
                  {r.status === 'priced' && showPrice && !frozen ? (
                    <button
                      className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-gs-green px-4 py-2.5 font-ge text-sm font-bold text-white disabled:opacity-60"
                      disabled={acceptBusyId === r.id}
                      onClick={() => void acceptPrice(r.id, Number(r.client_price_eur))}
                      type="button"
                    >
                      {acceptBusyId === r.id ? 'Accepting…' : 'Accept this price'}
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}
    </section>
  )
}
