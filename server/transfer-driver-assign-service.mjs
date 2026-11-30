import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { requireAdminFromBearer } from './auth-verify-admin.mjs'
import { gsolEmailBrand } from './email-constants.mjs'
import { getGsolSiteUrl, adaptTransactionalEmailHtmlForBrowserPreview } from './email-layout.mjs'
import { resolveResendToAddress } from './resend-delivery-email.mjs'
import { firstNameFromFullName } from '../shared/admin-mail-templates.mjs'
import { readEnquiryFormFields } from '../shared/client-enquiry-document.mjs'
import {
  buildDriverModePassUrl,
  formatTransferPassHumanId
} from '../shared/transfer-payment-pass.mjs'
import { ensureDriverPassToken } from './driver-pass-service.mjs'
import { generateDriverPassQrPng } from './driver-pass-qr.mjs'
import {
  buildBrandedDriverAssignmentEmail,
  DRIVER_PASS_QR_CONTENT_ID
} from './branded-driver-assignment-email.mjs'

const ASSIGNMENTS_TABLE = 'transfer_driver_assignments'

const throwStatus = (message, statusCode = 400, code) => {
  const e = new Error(message)
  e.statusCode = statusCode
  if (code) e.code = code
  throw e
}

const validEmail = (value) => {
  const s = String(value ?? '').trim()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s.toLowerCase() : ''
}

const getAdminDb = (env) => {
  const url = env.SUPABASE_URL?.trim()
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) {
    throwStatus('Supabase is not configured on the server.', 500)
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

const isEmailSendEnabled = (env) => {
  const raw = String(env.EMAIL_SEND_ENABLED ?? '').trim().toLowerCase()
  if (raw === 'false' || raw === '0' || raw === 'off' || raw === 'no') return false
  if (raw === 'true' || raw === '1' || raw === 'on' || raw === 'yes') return true
  return Boolean(env.RESEND_API_KEY?.trim() && env.RESEND_FROM_EMAIL?.trim())
}

const parsePassengersFromFields = (fields) => {
  if (!fields || typeof fields !== 'object') {
    return null
  }
  const keys = ['Passengers', 'passengers', '_pax', 'Group size', 'Party size', 'Golfers']
  for (const key of keys) {
    const raw = fields[key]
    if (raw == null) continue
    const m = String(raw).trim().match(/^(\d+)/)
    if (m) {
      const n = Number(m[1])
      if (Number.isFinite(n) && n >= 1 && n <= 16) return n
    }
  }
  return null
}

const formatMadridDate = (iso) => {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString('en-IE', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Europe/Madrid'
    })
  } catch {
    return ''
  }
}

const formatMadridTime = (iso) => {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleTimeString('en-IE', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Madrid'
    })
  } catch {
    return ''
  }
}

const extraLegLabels = (row) => {
  const d = row.transfer_date
  const dateLabel = d ? formatMadridDate(`${d}T12:00:00.000Z`) : ''
  const h = Number(row.pickup_hour)
  const m = Number(row.pickup_minute)
  const pickupTimeLabel =
    Number.isFinite(h) && Number.isFinite(m)
      ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} (Costa time)`
      : ''
  return {
    dateLabel,
    pickupTimeLabel,
    pickup: String(row.from_label ?? '').trim() || 'Pickup',
    dropoff: String(row.to_label ?? '').trim() || 'Drop-off',
    passengers: typeof row.passengers === 'number' ? row.passengers : null,
    flightNumber: String(row.flight_number ?? '').trim() || null
  }
}

const primaryLegFromBooking = (booking, passengers) => {
  const timingNote = String(booking.client_timing_note ?? '').trim()
  return {
    dateLabel: booking.scheduled_at
      ? formatMadridDate(booking.scheduled_at)
      : timingNote
        ? 'ASAP / next available'
        : '',
    pickupTimeLabel: booking.scheduled_at
      ? formatMadridTime(booking.scheduled_at)
      : timingNote || 'ASAP',
    pickup: String(booking.pickup_label ?? '').trim() || 'Pickup',
    dropoff: String(booking.dropoff_label ?? '').trim() || 'Drop-off',
    passengers,
    flightNumber: String(booking.inbound_flight_number ?? '').trim() || null
  }
}

const passengersForBooking = async (admin, booking) => {
  const ref = String(booking.enquiry_reference_id ?? '').trim()
  if (!ref) return null
  const { data: enquiry } = await admin.from('enquiries').select('form_payload').eq('reference_id', ref).maybeSingle()
  return parsePassengersFromFields(readEnquiryFormFields(enquiry?.form_payload))
}

const buildTransferLegs = async (admin, booking) => {
  const passengers = await passengersForBooking(admin, booking)
  const legs = [primaryLegFromBooking(booking, passengers)]
  const ref = String(booking.enquiry_reference_id ?? '').trim()
  const ownerId = booking.client_user_id
  if (ref || ownerId) {
    let q = admin
      .from('portal_extra_transfer_requests')
      .select(
        'transfer_date, pickup_hour, pickup_minute, passengers, from_label, to_label, flight_number, status, owner_id, enquiry_reference_id'
      )
      .in('status', ['confirmed', 'paid'])
      .order('transfer_date', { ascending: true })
      .limit(12)
    if (ref) {
      q = q.eq('enquiry_reference_id', ref)
    } else {
      q = q.eq('owner_id', ownerId)
    }
    const { data: extras, error: exErr } = await q
    if (!exErr) {
      for (const row of extras ?? []) {
        legs.push(extraLegLabels(row))
      }
    }
  }
  return legs
}

const resolveGuestContact = async (admin, booking) => {
  let firstName = firstNameFromFullName(booking.client_display_name)
  let mobile = String(booking.client_phone ?? '').trim()

  if ((!firstName || !mobile) && booking.client_user_id) {
    const { data: prof } = await admin
      .from('profiles')
      .select('full_name, phone, phone_e164')
      .eq('id', booking.client_user_id)
      .maybeSingle()
    if (prof) {
      if (!firstName) {
        firstName = firstNameFromFullName(prof.full_name)
      }
      if (!mobile) {
        mobile = String(prof.phone_e164 ?? prof.phone ?? '').trim()
      }
    }
  }

  const ref = String(booking.enquiry_reference_id ?? '').trim()
  if (ref) {
    const { data: enq } = await admin
      .from('enquiries')
      .select('full_name, phone_whatsapp, phone_e164, form_payload')
      .eq('reference_id', ref)
      .maybeSingle()
    if (enq) {
      if (!firstName) {
        firstName = firstNameFromFullName(enq.full_name)
      }
      if (!mobile) {
        mobile = String(enq.phone_e164 ?? enq.phone_whatsapp ?? '').trim()
      }
      if (!firstName) {
        const fields = readEnquiryFormFields(enq.form_payload)
        firstName = firstNameFromFullName(fields['First name'] ?? fields._firstName ?? '')
      }
    }
  }

  return {
    customerFirstName: firstName || 'Guest',
    customerMobile: mobile || '—'
  }
}

const assertPayable = (booking) => {
  const pay = String(booking.payment_status ?? 'unpaid').toLowerCase()
  if (pay !== 'paid' && pay !== 'deposit') {
    throwStatus('Assign driver only when payment is deposit or paid in full.', 409, 'PAYMENT_NOT_READY')
  }
}

const fromAddress = (env) => {
  const configured = env.RESEND_FROM_EMAIL?.trim()
  if (configured) return configured
  return `Golf Sol Ireland <${gsolEmailBrand.email}>`
}

const latestAssignment = async (admin, bookingId) => {
  let { data, error } = await admin
    .from(ASSIGNMENTS_TABLE)
    .select('id, driver_email, driver_name, driver_phone, note, sent_at, sent_by_admin_id')
    .eq('transfer_booking_id', bookingId)
    .order('sent_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error && /driver_phone/i.test(error.message ?? '')) {
    ;({ data, error } = await admin
      .from(ASSIGNMENTS_TABLE)
      .select('id, driver_email, driver_name, note, sent_at, sent_by_admin_id')
      .eq('transfer_booking_id', bookingId)
      .order('sent_at', { ascending: false })
      .limit(1)
      .maybeSingle())
  }
  if (error) {
    if (error.code === '42P01') {
      return null
    }
    throwStatus(error.message, 500)
  }
  return data
}

const loadBooking = async (admin, bookingId) => {
  const { data, error } = await admin.from('transfer_bookings').select('*').eq('id', bookingId).maybeSingle()
  if (error) {
    throwStatus(error.message, 500)
  }
  if (!data) {
    throwStatus('Transfer booking not found.', 404)
  }
  return data
}

/**
 * Reuse an existing driver key for this email, or mint a new long-lived token.
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 * @param {string} driverEmail
 * @param {string} [driverName]
 */
export const ensureDriverKeyForEmail = async (admin, driverEmail, driverName = '', driverPhone = null) => {
  const email = validEmail(driverEmail)
  if (!email) {
    throwStatus('Driver email is required.', 400)
  }
  const { data: existing } = await admin
    .from('transfer_driver_keys')
    .select('id, driver_token, driver_email, driver_name, driver_phone')
    .ilike('driver_email', email)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (existing?.driver_token) {
    const patch = { last_seen_at: new Date().toISOString() }
    if (driverName && !existing.driver_name) patch.driver_name = driverName
    if (driverPhone && !existing.driver_phone) patch.driver_phone = driverPhone
    if (Object.keys(patch).length > 1) {
      await admin.from('transfer_driver_keys').update(patch).eq('id', existing.id)
    }
    return existing
  }
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const driver_token = randomBytes(32).toString('hex')
    const row = {
      driver_token,
      driver_email: email,
      driver_name: driverName || null,
      driver_phone: driverPhone || null
    }
    let { data: inserted, error } = await admin
      .from('transfer_driver_keys')
      .insert(row)
      .select('id, driver_token, driver_email, driver_name, driver_phone')
      .maybeSingle()
    if (error && /driver_phone/i.test(error.message ?? '')) {
      delete row.driver_phone
      ;({ data: inserted, error } = await admin
        .from('transfer_driver_keys')
        .insert(row)
        .select('id, driver_token, driver_email, driver_name')
        .maybeSingle())
    }
    if (error) {
      if (String(error.code) === '23505') continue
      throwStatus(error.message, 500)
    }
    if (inserted?.driver_token) return inserted
  }
  throwStatus('Could not create driver mode key.', 500)
}

const buildMailBundle = async (admin, booking, opts) => {
  const token = await ensureDriverPassToken(admin, booking.id)
  const origin = getGsolSiteUrl().replace(/\/+$/, '')
  const passUrl = `${origin}/pass/${token}`
  const driverKey = opts?.driverEmail
    ? await ensureDriverKeyForEmail(admin, opts.driverEmail, opts.driverName || '', opts.driverPhone || null)
    : null
  const driverModeUrl = driverKey?.driver_token
    ? buildDriverModePassUrl(passUrl, driverKey.driver_token)
    : passUrl
  const qrPng = await generateDriverPassQrPng(passUrl)
  const qrDataUri = `data:image/png;base64,${qrPng.toString('base64')}`
  const transferLegs = await buildTransferLegs(admin, booking)
  const guest = await resolveGuestContact(admin, booking)
  const bookingRef = formatTransferPassHumanId(booking.enquiry_reference_id, booking.id)
  const qrImgSrcForHtml = opts?.forSend ? `cid:${DRIVER_PASS_QR_CONTENT_ID}` : qrDataUri
  const { subject, html } = buildBrandedDriverAssignmentEmail({
    driverName: opts?.driverName,
    adminNote: opts?.note,
    customerFirstName: guest.customerFirstName,
    customerMobile: guest.customerMobile,
    bookingRef,
    paymentStatus: booking.payment_status,
    passUrl,
    driverModeUrl,
    qrImgSrc: qrImgSrcForHtml,
    transferLegs
  })
  const previewHtml = adaptTransactionalEmailHtmlForBrowserPreview(html, origin)
  return {
    subject,
    html,
    previewHtml,
    passUrl,
    driverModeUrl,
    driverKey,
    qrPng,
    qrDataUri,
    bookingRef,
    guest,
    transferLegs
  }
}

/**
 * @param {unknown} body
 * @param {NodeJS.ProcessEnv} env
 * @param {{ authHeader?: string; cookieHeader?: string }} meta
 */
export const handleTransferDriverAssign = async (body, env = process.env, meta = {}) => {
  const auth = await requireAdminFromBearer(meta.authHeader, env, { cookieHeader: meta.cookieHeader })
  if (!auth.ok) {
    throwStatus(auth.message, auth.statusCode)
  }

  const action = typeof body?.action === 'string' ? body.action.trim().toLowerCase() : 'preview'
  const bookingId = typeof body?.transferBookingId === 'string' ? body.transferBookingId.trim() : ''
  if (!bookingId || !/^[0-9a-f-]{36}$/i.test(bookingId)) {
    throwStatus('transferBookingId is required.', 400)
  }

  const admin = getAdminDb(env)
  const booking = await loadBooking(admin, bookingId)

  if (action === 'list') {
    const latest = await latestAssignment(admin, bookingId)
    return { ok: true, action: 'list', latest }
  }

  const driverEmail = validEmail(body?.driverEmail)
  const driverName = typeof body?.driverName === 'string' ? body.driverName.trim().slice(0, 120) : ''
  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 2000) : ''
  const { normalizeDriverPhoneForStorage } = await import('./portal-transfer-driver-contact.mjs')
  const driverPhoneRaw = typeof body?.driverPhone === 'string' ? body.driverPhone : body?.driver_phone
  const driverPhone = normalizeDriverPhoneForStorage(driverPhoneRaw)

  if (action === 'preview' || action === 'send') {
    if (!driverEmail) {
      throwStatus('Driver email is required.', 400)
    }
    if (driverPhoneRaw && String(driverPhoneRaw).trim() && !driverPhone) {
      throwStatus('Driver phone looks invalid. Use an Irish, Spanish, or UK mobile with country code.', 400)
    }
    assertPayable(booking)
  } else {
    throwStatus('Unknown action.', 400)
  }

  const bundle = await buildMailBundle(admin, booking, {
    driverEmail,
    driverName,
    driverPhone,
    note,
    forSend: action === 'send'
  })

  if (action === 'preview') {
    const latest = await latestAssignment(admin, bookingId)
    return {
      ok: true,
      action: 'preview',
      subject: bundle.subject,
      html: bundle.previewHtml,
      to: driverEmail,
      passUrl: bundle.passUrl,
      driverModeUrl: bundle.driverModeUrl,
      bookingRef: bundle.bookingRef,
      latest,
      customerFirstName: bundle.guest.customerFirstName,
      customerMobile: bundle.guest.customerMobile
    }
  }

  if (!isEmailSendEnabled(env)) {
    throwStatus(
      'Email sending is disabled. Set EMAIL_SEND_ENABLED=true on the server when you are ready to send real mail.',
      403,
      'EMAIL_SEND_DISABLED'
    )
  }

  const resendKey = env.RESEND_API_KEY?.trim()
  const from = fromAddress(env)
  if (!resendKey || !from) {
    throwStatus('Resend is not configured on the server.', 500)
  }

  const deliverTo = resolveResendToAddress(driverEmail, env)
  const resend = new Resend(resendKey)
  const { data, error } = await resend.emails.send({
    from,
    to: deliverTo,
    subject: bundle.subject,
    html: bundle.html,
    attachments: [
      {
        filename: 'golf-sol-driver-pass-qr.png',
        content: bundle.qrPng.toString('base64'),
        content_id: DRIVER_PASS_QR_CONTENT_ID,
        disposition: 'inline'
      },
      {
        filename: 'golf-sol-driver-pass-qr.png',
        content: bundle.qrPng.toString('base64')
      }
    ]
  })

  if (error) {
    console.error('[transfer-driver-assign] resend failed', error)
    throwStatus('The email could not be sent.', 502)
  }

  const sentAt = new Date().toISOString()
  const insertRow = {
    transfer_booking_id: bookingId,
    driver_email: driverEmail,
    driver_name: driverName || null,
    driver_phone: driverPhone,
    note: note || null,
    sent_at: sentAt,
    sent_by_admin_id: auth.user?.id ?? null,
    driver_key_id: bundle.driverKey?.id ?? null
  }
  let { data: inserted, error: insErr } = await admin
    .from(ASSIGNMENTS_TABLE)
    .insert(insertRow)
    .select('id, driver_email, driver_name, driver_phone, sent_at, driver_key_id')
    .maybeSingle()

  if (insErr && /driver_phone/i.test(insErr.message ?? '')) {
    delete insertRow.driver_phone
    ;({ data: inserted, error: insErr } = await admin
      .from(ASSIGNMENTS_TABLE)
      .insert(insertRow)
      .select('id, driver_email, driver_name, sent_at, driver_key_id')
      .maybeSingle())
  }

  if (insErr) {
    console.error('[transfer-driver-assign] assignment insert failed', insErr.message)
    throwStatus('Email sent but assignment could not be saved. Check migrations.', 500)
  }

  return {
    ok: true,
    action: 'send',
    to: deliverTo,
    subject: bundle.subject,
    providerMessageId: data?.id ?? null,
    sentAt,
    assignment: inserted,
    passUrl: bundle.passUrl,
    driverModeUrl: bundle.driverModeUrl
  }
}