import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { readEnquiryFormFields } from '../shared/client-enquiry-document.mjs'
import { balanceAmountEur, normalizedDepositPercent } from './transfer-payment-amounts.mjs'
import { getGsolSiteUrl } from './site-url.mjs'

const TOKEN_RE = /^[a-f0-9]{48}$/i

const throwStatus = (message, statusCode = 400) => {
  const e = new Error(message)
  e.statusCode = statusCode
  throw e
}

const getDb = (env) => {
  const url = env.SUPABASE_URL?.trim()
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) {
    throwStatus('Server is not configured.', 500)
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

const formatTransferPassHumanId = (enquiryReferenceId, bookingId) => {
  const ref = String(enquiryReferenceId ?? '').trim()
  if (ref) {
    return ref
  }
  return String(bookingId ?? '').slice(0, 8).toUpperCase()
}

/** @param {string} raw */
export const parseDriverPassTokenFromScanServer = (raw) => {
  const normalized = String(raw ?? '').trim()
  if (!normalized) {
    return null
  }
  const tryPath = (pathname) => {
    const m = String(pathname).match(/\/pass\/([a-f0-9]{48})/i)
    return m?.[1] ? m[1].toLowerCase() : null
  }
  if (/^https?:\/\//i.test(normalized)) {
    try {
      const url = new URL(normalized)
      const tok = tryPath(url.pathname)
      if (tok) {
        return tok
      }
    } catch {
      /* fall through */
    }
  }
  const inline = tryPath(normalized.startsWith('/') ? normalized : `/${normalized}`)
  if (inline) {
    return inline
  }
  if (TOKEN_RE.test(normalized)) {
    return normalized.toLowerCase()
  }
  return null
}

const parsePassengersFromFields = (fields) => {
  if (!fields || typeof fields !== 'object') {
    return null
  }
  const keys = ['Passengers', 'passengers', '_pax', 'Group size', 'Party size', 'Golfers']
  for (const key of keys) {
    const raw = fields[key]
    if (raw == null) {
      continue
    }
    const m = String(raw).trim().match(/^(\d+)/)
    if (m) {
      const n = Number(m[1])
      if (Number.isFinite(n) && n >= 1 && n <= 16) {
        return n
      }
    }
  }
  return null
}

/** @param {string | null | undefined} raw */
export const maskLeadName = (raw) => {
  const parts = String(raw ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) {
    return 'Guest'
  }
  if (parts.length === 1) {
    return parts[0]
  }
  const last = parts[parts.length - 1] ?? ''
  const initial = last.charAt(0).toUpperCase()
  return initial ? `${parts[0]} ${initial}.` : parts[0]
}

const statusBannerFor = (booking) => {
  const jobStatus = String(booking.status ?? '').toLowerCase()
  if (jobStatus === 'cancelled') {
    return 'cancelled'
  }
  const pay = String(booking.payment_status ?? 'unpaid').toLowerCase()
  if (pay === 'paid') {
    return 'paid_in_full'
  }
  if (pay === 'deposit') {
    return 'deposit_paid'
  }
  return 'not_paid'
}

const round2 = (n) => Math.round(n * 100) / 100

/**
 * Ensure a booking has a driver_pass_token (idempotent).
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 * @param {string} bookingId
 */
export const ensureDriverPassToken = async (admin, bookingId) => {
  const id = String(bookingId || '').trim()
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    throwStatus('Invalid booking id.', 400)
  }
  const { data: row, error: loadErr } = await admin
    .from('transfer_bookings')
    .select('id, driver_pass_token')
    .eq('id', id)
    .maybeSingle()
  if (loadErr) {
    throwStatus(loadErr.message, 500)
  }
  if (!row) {
    throwStatus('Transfer booking not found.', 404)
  }
  const existing = String(row.driver_pass_token ?? '').trim()
  if (TOKEN_RE.test(existing)) {
    return existing
  }
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const next = randomBytes(24).toString('hex')
    const { data: updated, error: uErr } = await admin
      .from('transfer_bookings')
      .update({ driver_pass_token: next, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('driver_pass_token')
      .maybeSingle()
    if (uErr) {
      if (String(uErr.code) === '23505') {
        continue
      }
      throwStatus(uErr.message, 500)
    }
    const tok = String(updated?.driver_pass_token ?? '').trim()
    if (TOKEN_RE.test(tok)) {
      return tok
    }
  }
  const { data: again } = await admin.from('transfer_bookings').select('driver_pass_token').eq('id', id).maybeSingle()
  const tok = String(again?.driver_pass_token ?? '').trim()
  if (TOKEN_RE.test(tok)) {
    return tok
  }
  throwStatus('Could not assign trip-pass token.', 500)
}

const loadBookingByToken = async (admin, token) => {
  const { data, error } = await admin
    .from('transfer_bookings')
    .select(
      'id, driver_pass_token, payment_status, status, client_display_name, pickup_label, dropoff_label, scheduled_at, client_timing_note, admin_price_eur, deposit_percent, amount_received_eur, enquiry_reference_id, next_available_driver, client_user_id'
    )
    .eq('driver_pass_token', token)
    .maybeSingle()
  if (error) {
    throwStatus(error.message, 500)
  }
  return data
}

const DRIVER_KEY_RE = /^[a-f0-9]{64}$/i

const loadDriverKey = async (admin, driverToken) => {
  const tok = String(driverToken || '').trim().toLowerCase()
  if (!DRIVER_KEY_RE.test(tok)) {
    return null
  }
  const { data, error } = await admin
    .from('transfer_driver_keys')
    .select('id, driver_token, driver_email, driver_name')
    .eq('driver_token', tok)
    .maybeSingle()
  if (error) {
    if (error.code === '42P01') return null
    throwStatus(error.message, 500)
  }
  return data
}

const latestAssignmentForBooking = async (admin, bookingId) => {
  const { data, error } = await admin
    .from('transfer_driver_assignments')
    .select('id, driver_email, driver_name, driver_key_id, sent_at')
    .eq('transfer_booking_id', bookingId)
    .order('sent_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) {
    if (error.code === '42P01') return null
    throwStatus(error.message, 500)
  }
  return data
}

const loadPickupConfirmation = async (admin, bookingId) => {
  const { data, error } = await admin
    .from('transfer_pickup_confirmations')
    .select('id, pickup_confirmed_at, driver_email, driver_name, admin_notified_at')
    .eq('transfer_booking_id', bookingId)
    .maybeSingle()
  if (error) {
    if (error.code === '42P01') return null
    throwStatus(error.message, 500)
  }
  return data
}

const adminNotifyEmail = (env) =>
  env.ADMIN_EMAIL?.trim() ||
  env.ADMIN_NOTIFY_EMAIL?.trim() ||
  env.GSOL_ADMIN_EMAIL?.trim() ||
  env.CONTACT_TO_EMAIL?.trim() ||
  'info@golfsolirl.com'

const passengersForBooking = async (admin, booking) => {
  const ref = String(booking.enquiry_reference_id ?? '').trim()
  if (!ref) {
    return null
  }
  const { data: enquiry } = await admin.from('enquiries').select('form_payload').eq('reference_id', ref).maybeSingle()
  return parsePassengersFromFields(readEnquiryFormFields(enquiry?.form_payload))
}

/**
 * Public driver pass lookup (service role). No PII beyond masked lead name.
 * Optional driverToken enables Confirm pickup when this booking is assigned to that driver.
 * @param {NodeJS.ProcessEnv} env
 * @param {{ token?: string, rawScan?: string, driverToken?: string }} input
 */
export const handleDriverPassLookup = async (env = process.env, input = {}) => {
  const db = getDb(env)
  let token = String(input.token ?? '').trim().toLowerCase()

  const rawScan = typeof input.rawScan === 'string' ? input.rawScan.trim() : ''
  if (!token && rawScan) {
    token = parseDriverPassTokenFromScanServer(rawScan) ?? ''
    if (!token) {
      throwStatus('This scan is not a Golf Sol trip-pass link.', 400)
    }
  }

  if (!TOKEN_RE.test(token)) {
    throwStatus('Invalid trip pass.', 404)
  }

  let booking = await loadBookingByToken(db, token)
  if (!booking) {
    throwStatus('Trip pass not found.', 404)
  }

  if (!TOKEN_RE.test(String(booking.driver_pass_token ?? ''))) {
    await ensureDriverPassToken(db, booking.id)
    booking = await loadBookingByToken(db, token)
    if (!booking) {
      throwStatus('Trip pass not found.', 404)
    }
  }

  const statusBanner = statusBannerFor(booking)
  const pay = String(booking.payment_status ?? 'unpaid').toLowerCase()
  const gross = Number(booking.admin_price_eur)
  const pct = normalizedDepositPercent(booking.deposit_percent)
  let balanceDueEur = null
  if (pay === 'deposit' && Number.isFinite(gross) && gross > 0) {
    balanceDueEur = round2(balanceAmountEur(gross, pct))
  }

  const passengers = await passengersForBooking(db, booking)
  const origin = getGsolSiteUrl().replace(/\/+$/, '')
  const pickup = await loadPickupConfirmation(db, booking.id)
  const assignment = await latestAssignmentForBooking(db, booking.id)

  let canConfirmPickup = false
  let driverModeActive = false
  const driverKey = await loadDriverKey(db, input.driverToken)
  if (driverKey && assignment) {
    const assignedEmail = String(assignment.driver_email || '')
      .trim()
      .toLowerCase()
    const keyEmail = String(driverKey.driver_email || '')
      .trim()
      .toLowerCase()
    if (assignedEmail && keyEmail && assignedEmail === keyEmail) {
      driverModeActive = true
      canConfirmPickup = !pickup && (pay === 'paid' || pay === 'deposit') && statusBanner !== 'cancelled'
      await db
        .from('transfer_driver_keys')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('id', driverKey.id)
    }
  }

  return {
    ok: true,
    statusBanner,
    bookingRef: formatTransferPassHumanId(booking.enquiry_reference_id, booking.id),
    leadName: maskLeadName(booking.client_display_name),
    passengers,
    nextTransfer: {
      bookingId: booking.id,
      pickupLabel: String(booking.pickup_label ?? '').trim() || 'Pickup TBC',
      dropoffLabel: String(booking.dropoff_label ?? '').trim() || 'Drop-off TBC',
      scheduledAt: booking.scheduled_at ?? null,
      timingNote:
        booking.scheduled_at == null && booking.client_timing_note
          ? String(booking.client_timing_note).trim().slice(0, 200)
          : null
    },
    ...(balanceDueEur != null ? { balanceDueEur } : {}),
    passUrl: `${origin}/pass/${token}`,
    driverModeActive,
    canConfirmPickup,
    pickupConfirmed: pickup
      ? {
          at: pickup.pickup_confirmed_at,
          driverName: pickup.driver_name || null,
          driverEmail: pickup.driver_email
        }
      : null,
    refreshedAt: new Date().toISOString()
  }
}

/**
 * Confirm pickup — requires valid driver mode key assigned to this booking.
 * Idempotent: repeat calls do not re-email admin.
 * @param {NodeJS.ProcessEnv} env
 * @param {{ token?: string, driverToken?: string }} input
 */
export const handleDriverPassConfirmPickup = async (env = process.env, input = {}) => {
  const db = getDb(env)
  const token = String(input.token ?? '').trim().toLowerCase()
  const driverToken = String(input.driverToken ?? '').trim().toLowerCase()
  if (!TOKEN_RE.test(token)) {
    throwStatus('Invalid trip pass.', 404)
  }
  if (!DRIVER_KEY_RE.test(driverToken)) {
    throwStatus('Driver mode is required to confirm pickup.', 403)
  }

  const booking = await loadBookingByToken(db, token)
  if (!booking) {
    throwStatus('Trip pass not found.', 404)
  }

  const driverKey = await loadDriverKey(db, driverToken)
  if (!driverKey) {
    throwStatus('Driver mode key is not valid.', 403)
  }

  const assignment = await latestAssignmentForBooking(db, booking.id)
  if (!assignment) {
    throwStatus('No driver is assigned to this booking yet.', 409)
  }
  const assignedEmail = String(assignment.driver_email || '')
    .trim()
    .toLowerCase()
  const keyEmail = String(driverKey.driver_email || '')
    .trim()
    .toLowerCase()
  if (!assignedEmail || assignedEmail !== keyEmail) {
    throwStatus('This driver mode key is not assigned to this booking.', 403)
  }

  const pay = String(booking.payment_status ?? 'unpaid').toLowerCase()
  if (pay !== 'paid' && pay !== 'deposit') {
    throwStatus('Pickup can only be confirmed after payment.', 409)
  }
  if (String(booking.status || '').toLowerCase() === 'cancelled') {
    throwStatus('This booking is cancelled.', 409)
  }

  const existing = await loadPickupConfirmation(db, booking.id)
  if (existing) {
    return {
      ok: true,
      alreadyConfirmed: true,
      pickupConfirmedAt: existing.pickup_confirmed_at,
      driverEmail: existing.driver_email,
      driverName: existing.driver_name || null
    }
  }

  const confirmedAt = new Date().toISOString()
  const { data: inserted, error: insErr } = await db
    .from('transfer_pickup_confirmations')
    .insert({
      transfer_booking_id: booking.id,
      assignment_id: assignment.id,
      driver_key_id: driverKey.id,
      driver_email: driverKey.driver_email,
      driver_name: driverKey.driver_name || assignment.driver_name || null,
      pickup_confirmed_at: confirmedAt
    })
    .select('id, pickup_confirmed_at, driver_email, driver_name')
    .maybeSingle()

  if (insErr) {
    if (String(insErr.code) === '23505') {
      const again = await loadPickupConfirmation(db, booking.id)
      return {
        ok: true,
        alreadyConfirmed: true,
        pickupConfirmedAt: again?.pickup_confirmed_at ?? confirmedAt,
        driverEmail: again?.driver_email ?? driverKey.driver_email,
        driverName: again?.driver_name || null
      }
    }
    throwStatus(insErr.message, 500)
  }

  // Soft-update booking status for ops visibility (picked_up when allowed).
  const st = String(booking.status || '').toLowerCase()
  if (['pending', 'allocated', 'driver_accepted', 'en_route'].includes(st)) {
    await db
      .from('transfer_bookings')
      .update({ status: 'picked_up', updated_at: confirmedAt })
      .eq('id', booking.id)
  }

  let adminEmailed = false
  try {
    const { Resend } = await import('resend')
    const resendKey = env.RESEND_API_KEY?.trim()
    const from = env.RESEND_FROM_EMAIL?.trim()
    const to = adminNotifyEmail(env)
    if (resendKey && from && to) {
      const ref = formatTransferPassHumanId(booking.enquiry_reference_id, booking.id)
      const first = maskLeadName(booking.client_display_name).split(/\s+/)[0] || 'Guest'
      const whenDublin = new Date(confirmedAt).toLocaleString('en-IE', {
        timeZone: 'Europe/Dublin',
        dateStyle: 'medium',
        timeStyle: 'short'
      })
      const driverLabel = driverKey.driver_name
        ? `${driverKey.driver_name} <${driverKey.driver_email}>`
        : driverKey.driver_email
      const resend = new Resend(resendKey)
      const { error: sendErr } = await resend.emails.send({
        from,
        to,
        subject: `Pickup confirmed · ${ref}`,
        html: `<p>Pickup confirmed for <strong>${ref}</strong>.</p>
<p>Guest (first name): <strong>${first}</strong></p>
<p>Leg: ${String(booking.pickup_label || '').trim()} → ${String(booking.dropoff_label || '').trim()}</p>
<p>Time (Europe/Dublin): ${whenDublin}</p>
<p>Driver: ${driverLabel}</p>`
      })
      if (!sendErr) {
        adminEmailed = true
        await db
          .from('transfer_pickup_confirmations')
          .update({ admin_notified_at: new Date().toISOString() })
          .eq('id', inserted.id)
      } else {
        console.error('[driver-pass] admin pickup email failed', sendErr.message)
      }
    }
  } catch (e) {
    console.error('[driver-pass] admin pickup email', e instanceof Error ? e.message : e)
  }

  return {
    ok: true,
    alreadyConfirmed: false,
    pickupConfirmedAt: inserted?.pickup_confirmed_at ?? confirmedAt,
    driverEmail: inserted?.driver_email ?? driverKey.driver_email,
    driverName: inserted?.driver_name || null,
    adminEmailed
  }
}