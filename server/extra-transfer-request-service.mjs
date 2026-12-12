/**
 * Portal extra transfer requests — create, accept, admin price/send.
 * Degrades cleanly when migration `20261130120000_portal_extra_transfer_requests` is not applied.
 */
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import {
  assertExtraTransferRequestPayload,
  isMissingExtraTransferRequestsError
} from '../shared/extra-transfer-request-validation.mjs'
import { emailFonts, escapeHtml, gs } from './branded-email-shell.mjs'
import { gsolEmailBrand } from './email-constants.mjs'
import {
  buildCaptainChecklistHtml,
  buildCaptainContactBlockHtml,
  captainEmailHeroOpts
} from './email-captain-theme.mjs'
import { buildGsolTransactionalEmail, finalizeGsolEmailHtml, getGsolSiteUrl } from './email-layout.mjs'
import { loadSitePaymentForEmail, paymentBlockFromSettings } from './load-site-payment-for-email.mjs'
import { buildGsolCatalogEmail } from './gsol-transactional-catalog.mjs'
import {
  amountsMatchEur,
  parseEurAmount,
  PRICE_OFFER_SETTLEMENT_LOCK_MESSAGE,
  priceOfferHasRecordedSettlement
} from '../shared/price-offer.mjs'
import { assertPriceOfferResendAllowed, upsertPriceOfferFromSend } from './price-offer-service.mjs'
import { assertCustomerEmailAllowed } from './email-address-registry.mjs'

const TABLE = 'portal_extra_transfer_requests'

const throwStatus = (message, code = 400, extra = {}) => {
  const e = new Error(message)
  e.statusCode = code
  Object.assign(e, extra)
  throw e
}

const adminClient = (env) => {
  const url = env.SUPABASE_URL?.trim()
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !serviceKey) {
    throwStatus('Server is not configured.', 500)
  }
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

const bearerJwt = (authHeader) => {
  const raw = typeof authHeader === 'string' ? authHeader.trim() : ''
  return raw.toLowerCase().startsWith('bearer ') ? raw.slice(7).trim() : ''
}

const requireUser = async (admin, authHeader) => {
  const jwt = bearerJwt(authHeader)
  if (!jwt) throwStatus('Sign in required.', 401)
  const { data, error } = await admin.auth.getUser(jwt)
  if (error || !data?.user?.id) throwStatus('Invalid session.', 401)
  return data.user
}

const requireProfile = async (admin, uid) => {
  const { data, error } = await admin
    .from('profiles')
    .select('id, role, email, full_name, phone, account_reference_id')
    .eq('id', uid)
    .maybeSingle()
  if (error || !data) throwStatus('Profile not found.', 403)
  return data
}

const requireAdmin = (profile) => {
  if (profile.role !== 'admin') throwStatus('Admin only.', 403)
}

const firstNameOf = (fullName, email) => {
  const t = String(fullName || '').trim()
  if (t) return t.split(/\s+/)[0]
  const local = String(email || '').split('@')[0]?.trim()
  return local || 'there'
}

const fmtDateIe = (ymd) => {
  const s = String(ymd || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return ''
  const [y, m, d] = s.split('-')
  return `${d}/${m}/${y}`
}

const fmtTime = (hour, minute) =>
  `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`

const fmtEur = (n) =>
  new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(n) || 0)

const reasonLabel = (reason) =>
  ({
    night_out: 'Night out',
    golf: 'Golf',
    airport: 'Airport',
    restaurant: 'Restaurant',
    other: 'Other'
  })[String(reason || '')] || ''

const placeDisplay = (kind, label, detail) => {
  const base = String(label || '').trim()
  const det = String(detail || '').trim()
  if (kind === 'other' && det) return det
  if (kind === 'golf_course' && det && det !== base) return `${base} (${det})`
  return base
}

const statusLabel = (status) =>
  ({
    new: 'New',
    priced: 'Priced',
    confirmed: 'Confirmed',
    declined: 'Declined',
    paid: 'Paid'
  })[String(status || '')] || String(status || '')

const missingTableResult = () => ({
  ok: false,
  code: 'TABLE_MISSING',
  message:
    'Extra transfer requests need Supabase migration 20261130120000_portal_extra_transfer_requests.sql applied first.'
})

const adminNotifyTo = (env) =>
  env.ADMIN_NOTIFY_EMAIL?.trim() ||
  env.ADMIN_EMAIL?.trim() ||
  gsolEmailBrand.email ||
  'info@golfsolirl.com'

const sendResend = async (env, { to, subject, html }) => {
  const key = env.RESEND_API_KEY?.trim()
  const from = env.RESEND_FROM_EMAIL?.trim()
  if (!key || !from || !to) {
    return { sent: false, reason: 'email_not_configured' }
  }
  const resend = new Resend(key)
  const { error } = await resend.emails.send({
    from,
    to,
    subject,
    html: finalizeGsolEmailHtml(html)
  })
  if (error) {
    console.error('[extra-transfer-request] resend', error.message)
    return { sent: false, reason: error.message }
  }
  return { sent: true }
}

const requestDetailRows = (row) => {
  const rows = [
    ['Date', fmtDateIe(row.transfer_date)],
    ['Pickup time', fmtTime(row.pickup_hour, row.pickup_minute)],
    ['Passengers', String(row.passengers)],
    ['From', placeDisplay(row.from_kind, row.from_label, row.from_detail)],
    ['To', placeDisplay(row.to_kind, row.to_label, row.to_detail)]
  ]
  const reason = reasonLabel(row.reason)
  if (reason) rows.push(['Reason', reason])
  if (String(row.flight_number || '').trim()) rows.push(['Flight', String(row.flight_number).trim()])
  if (String(row.notes || '').trim()) rows.push(['Notes', String(row.notes).trim()])
  if (row.approx_drive_minutes != null) {
    rows.push([
      'Route',
      `From ${placeDisplay(row.from_kind, row.from_label, row.from_detail)} to ${placeDisplay(row.to_kind, row.to_label, row.to_detail)}, about ${row.approx_drive_minutes} min`
    ])
  }
  if (String(row.enquiry_reference_id || '').trim()) {
    rows.push(['Reference', String(row.enquiry_reference_id).trim()])
  }
  return rows.filter(([, v]) => String(v || '').trim())
}

const buildCustomerConfirmationEmail = (row, profile) => {
  const site = getGsolSiteUrl()
  const first = firstNameOf(profile.full_name, profile.email)
  const when = `${fmtDateIe(row.transfer_date)} at ${fmtTime(row.pickup_hour, row.pickup_minute)}`
  const from = placeDisplay(row.from_kind, row.from_label, row.from_detail)
  const to = placeDisplay(row.to_kind, row.to_label, row.to_detail)
  const subject = `${first}, we have your extra transfer request`
  const heroLead = `Thanks ${first} — we received your request for ${when}: ${from} → ${to}. We will come back with a price in your portal. No payment is due yet.`
  const rows = requestDetailRows(row)
  const htmlRaw = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: heroLead.slice(0, 118),
    heroKicker: 'Golf Sol Ireland',
    heroTitle: `${first}, request received`,
    heroLead,
    rows,
    cta: { href: `${site}/dashboard#request-transfer`, label: 'Open your portal' },
    bodyHtml: `<p style="margin:0;font-family:${emailFonts.sans};font-size:15px;line-height:1.7;color:${gs.text};">We will email you again when a price is ready. Nothing is charged until you accept.</p>${buildCaptainContactBlockHtml()}`,
    checklistHtml: buildCaptainChecklistHtml({
      title: "Captain's checklist",
      steps: [
        'We review the run and set a clear price.',
        'You see the price in your portal and by email.',
        'Accept in the portal when you are happy — then settle by bank transfer.'
      ]
    }),
    ...captainEmailHeroOpts()
  })
  return { subject, html: htmlRaw }
}

const buildAdminNotificationEmail = (row, profile) => {
  const site = getGsolSiteUrl()
  const name = String(profile.full_name || '').trim() || 'Guest'
  const email = String(profile.email || '').trim() || '—'
  const subject = `Extra transfer request — ${name}`
  const rows = [
    ['Guest', name],
    ['Email', email],
    ['Phone', String(profile.phone || '').trim() || '—'],
    ...requestDetailRows(row)
  ].filter(([, v]) => String(v || '').trim() && String(v).trim() !== '—')
  const htmlRaw = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: `${name} requested an extra transfer.`,
    heroKicker: 'Operations',
    heroTitle: 'New extra transfer request',
    heroLead: `${name} submitted an extra transfer from the client portal. Set a price in admin, then send it to the customer.`,
    rows,
    cta: { href: `${site}/admin`, label: 'Open admin' },
    bodyHtml: `<p style="margin:0;font-family:${emailFonts.sans};font-size:14px;line-height:1.7;color:${gs.text};">Request id: <strong>${escapeHtml(row.id)}</strong></p>`,
    includePastCustomersGallery: false
  })
  return { subject, html: htmlRaw }
}

const paymentReferenceFor = (row, profile) => {
  const ref = String(row.enquiry_reference_id || profile.account_reference_id || '').trim()
  if (ref) return ref
  return `XTR-${String(row.id).replace(/-/g, '').slice(0, 10).toUpperCase()}`
}

/**
 * @param {Record<string, unknown>} payload
 * @param {NodeJS.ProcessEnv} env
 * @param {{ authHeader?: string }} [meta]
 */
export const handleExtraTransferRequest = async (payload = {}, env = process.env, meta = {}) => {
  const action = typeof payload.action === 'string' ? payload.action.trim() : 'create'
  const admin = adminClient(env)
  const user = await requireUser(admin, meta.authHeader)
  const profile = await requireProfile(admin, user.id)
  await assertCustomerEmailAllowed(admin, profile.email || user.email || '')

  if (action === 'create') {
    const maxPassengers =
      typeof payload.maxPassengers === 'number'
        ? payload.maxPassengers
        : typeof payload.max_passengers === 'number'
          ? payload.max_passengers
          : null
    const checked = assertExtraTransferRequestPayload(payload, { maxPassengers })
    if (!checked.ok) {
      throwStatus(checked.message, 400, { code: checked.code })
    }

    const insertRow = {
      owner_id: user.id,
      ...checked.value,
      status: 'new'
    }

    const { data, error } = await admin.from(TABLE).insert(insertRow).select('*').single()
    if (error) {
      if (isMissingExtraTransferRequestsError(error)) {
        return missingTableResult()
      }
      throwStatus(error.message, 500)
    }

    const customerMail = buildCustomerConfirmationEmail(data, {
      ...profile,
      email: profile.email || user.email || ''
    })
    const adminMail = buildAdminNotificationEmail(data, {
      ...profile,
      email: profile.email || user.email || ''
    })

    const toCustomer = (profile.email || user.email || '').trim()
    const customerSend = await sendResend(env, {
      to: toCustomer,
      subject: customerMail.subject,
      html: customerMail.html
    })
    const adminSend = await sendResend(env, {
      to: adminNotifyTo(env),
      subject: adminMail.subject,
      html: adminMail.html
    })

    return {
      ok: true,
      request: publicClientRow(data),
      warning: checked.warning,
      emailed: { customer: customerSend, admin: adminSend }
    }
  }

  if (action === 'list_mine') {
    const { data, error } = await admin
      .from(TABLE)
      .select(
        'id, owner_id, transfer_date, pickup_hour, pickup_minute, passengers, from_kind, from_label, from_detail, from_lat, from_lng, to_kind, to_label, to_detail, to_lat, to_lng, reason, notes, flight_number, approx_drive_minutes, status, client_price_eur, price_sent_at, customer_accepted_at, enquiry_reference_id, trip_date_from, trip_date_to, created_at, updated_at'
      )
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(80)
    if (error) {
      if (isMissingExtraTransferRequestsError(error)) {
        return { ok: true, requests: [], tableMissing: true, ...missingTableResult() }
      }
      throwStatus(error.message, 500)
    }
    return { ok: true, requests: (data ?? []).map(publicClientRow) }
  }

  if (action === 'accept') {
    const id = typeof payload.requestId === 'string' ? payload.requestId.trim() : ''
    if (!id) throwStatus('requestId is required.', 400)
    const { data: row, error: loadErr } = await admin.from(TABLE).select('*').eq('id', id).maybeSingle()
    if (loadErr) {
      if (isMissingExtraTransferRequestsError(loadErr)) return missingTableResult()
      throwStatus(loadErr.message, 500)
    }
    if (!row || row.owner_id !== user.id) throwStatus('Request not found.', 404)
    if (row.status !== 'priced' || row.client_price_eur == null) {
      throwStatus('This request is not ready to accept yet.', 400)
    }
    const expected = parseEurAmount(payload.expectedAmountEur ?? payload.amountEur ?? row.client_price_eur)
    if (expected == null || !amountsMatchEur(expected, row.client_price_eur)) {
      throwStatus('The amount no longer matches the price we sent. Refresh and try again.', 400, {
        code: 'AMOUNT_MISMATCH'
      })
    }
    const now = new Date().toISOString()
    const { data: updated, error: upErr } = await admin
      .from(TABLE)
      .update({
        status: 'confirmed',
        customer_accepted_at: now,
        accepted_amount_eur: expected,
        updated_at: now
      })
      .eq('id', id)
      .eq('owner_id', user.id)
      .eq('status', 'priced')
      .select('*')
      .single()
    if (upErr) {
      if (upErr.code === 'PGRST116') {
        throwStatus('This price is no longer available to accept. Refresh and try again.', 409, {
          code: 'SETTLED'
        })
      }
      throwStatus(upErr.message, 500)
    }

    try {
      await admin
        .from('portal_price_offers')
        .update({
          status: 'accepted',
          customer_accepted_at: now,
          accepted_amount_eur: expected,
          updated_at: now
        })
        .eq('kind', 'extra_transfer')
        .eq('source_id', id)
        .eq('status', 'priced')
    } catch (e) {
      console.warn('[extra-transfer-request] price offer sync on accept', e instanceof Error ? e.message : e)
    }

    const first = firstNameOf(profile.full_name, profile.email)
    const subject = `${first}, you accepted the transfer price`
    const htmlRaw = buildGsolTransactionalEmail({
      documentTitle: subject,
      preheader: `Accepted ${fmtEur(row.client_price_eur)} for your extra transfer.`,
      heroKicker: 'Golf Sol Ireland',
      heroTitle: `${first}, price accepted`,
      heroLead: `Thanks — you accepted ${fmtEur(row.client_price_eur)} for ${placeDisplay(row.from_kind, row.from_label, row.from_detail)} → ${placeDisplay(row.to_kind, row.to_label, row.to_detail)} on ${fmtDateIe(row.transfer_date)}.`,
      rows: requestDetailRows(row).concat([['Price', fmtEur(row.client_price_eur)]]),
      cta: { href: `${getGsolSiteUrl()}/dashboard#request-transfer`, label: 'Open your portal' },
      bodyHtml: buildCaptainContactBlockHtml(),
      ...captainEmailHeroOpts()
    })
    await sendResend(env, {
      to: (profile.email || user.email || '').trim(),
      subject,
      html: htmlRaw
    })
    await sendResend(env, {
      to: adminNotifyTo(env),
      subject: `Customer accepted extra transfer price — ${firstNameOf(profile.full_name, profile.email)}`,
      html: buildGsolTransactionalEmail({
        documentTitle: 'Price accepted',
        preheader: 'Customer accepted an extra transfer price.',
        heroKicker: 'Operations',
        heroTitle: 'Extra transfer accepted',
        heroLead: `${String(profile.full_name || profile.email || 'Customer')} accepted ${fmtEur(row.client_price_eur)}.`,
        rows: requestDetailRows(row).concat([['Price', fmtEur(row.client_price_eur)]]),
        includePastCustomersGallery: false
      })
    })

    return { ok: true, request: publicClientRow(updated) }
  }

  if (action === 'admin_list') {
    requireAdmin(profile)
    const { data, error } = await admin
      .from(TABLE)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200)
    if (error) {
      if (isMissingExtraTransferRequestsError(error)) {
        return { ok: true, requests: [], tableMissing: true, ...missingTableResult() }
      }
      throwStatus(error.message, 500)
    }
    const ownerIds = [...new Set((data ?? []).map((r) => r.owner_id).filter(Boolean))]
    let profilesById = {}
    if (ownerIds.length) {
      const { data: profs } = await admin
        .from('profiles')
        .select('id, full_name, email, phone, account_reference_id')
        .in('id', ownerIds)
      profilesById = Object.fromEntries((profs ?? []).map((p) => [p.id, p]))
    }
    return {
      ok: true,
      requests: (data ?? []).map((row) => ({
        ...row,
        customer: profilesById[row.owner_id] || null,
        status_label: statusLabel(row.status)
      }))
    }
  }

  if (action === 'admin_save') {
    requireAdmin(profile)
    const id = typeof payload.requestId === 'string' ? payload.requestId.trim() : ''
    if (!id) throwStatus('requestId is required.', 400)

    const patch = { updated_at: new Date().toISOString() }
    if (payload.adminNote != null || payload.admin_note != null) {
      patch.admin_note = String(payload.adminNote ?? payload.admin_note ?? '')
        .trim()
        .slice(0, 2000)
    }
    if (payload.adminPriceEur != null || payload.admin_price_eur != null) {
      const raw = payload.adminPriceEur ?? payload.admin_price_eur
      const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, '').trim())
      if (!Number.isFinite(n) || n < 0) throwStatus('Enter a valid price in EUR.', 400)
      patch.admin_price_eur = Math.round(n * 100) / 100
      if (patch.admin_price_eur > 0 && payload.status == null) {
        // Keep current status unless explicitly set; "priced" happens on send.
      }
    }
    if (typeof payload.status === 'string' && payload.status.trim()) {
      const st = payload.status.trim()
      if (!['new', 'priced', 'confirmed', 'declined', 'paid'].includes(st)) {
        throwStatus('Invalid status.', 400)
      }
      patch.status = st
    }

    const { data: existingRow, error: existingErr } = await admin.from(TABLE).select('*').eq('id', id).maybeSingle()
    if (existingErr) {
      if (isMissingExtraTransferRequestsError(existingErr)) return missingTableResult()
      throwStatus(existingErr.message, 500)
    }
    if (!existingRow) throwStatus('Request not found.', 404)
    if (
      patch.status &&
      patch.status !== existingRow.status &&
      priceOfferHasRecordedSettlement(existingRow)
    ) {
      throwStatus(PRICE_OFFER_SETTLEMENT_LOCK_MESSAGE, 409, { code: 'SETTLED' })
    }

    const { data, error } = await admin.from(TABLE).update(patch).eq('id', id).select('*').single()
    if (error) {
      if (isMissingExtraTransferRequestsError(error)) return missingTableResult()
      throwStatus(error.message, 500)
    }
    return { ok: true, request: data }
  }

  if (action === 'admin_send_price') {
    requireAdmin(profile)
    const id = typeof payload.requestId === 'string' ? payload.requestId.trim() : ''
    if (!id) throwStatus('requestId is required.', 400)

    const { data: row, error: loadErr } = await admin.from(TABLE).select('*').eq('id', id).maybeSingle()
    if (loadErr) {
      if (isMissingExtraTransferRequestsError(loadErr)) return missingTableResult()
      throwStatus(loadErr.message, 500)
    }
    if (!row) throwStatus('Request not found.', 404)
    if (priceOfferHasRecordedSettlement(row)) {
      throwStatus(PRICE_OFFER_SETTLEMENT_LOCK_MESSAGE, 409, { code: 'SETTLED' })
    }
    await assertPriceOfferResendAllowed(admin, 'extra_transfer', id)

    let price = Number(row.admin_price_eur)
    if (payload.adminPriceEur != null || payload.admin_price_eur != null) {
      const raw = payload.adminPriceEur ?? payload.admin_price_eur
      price = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, '').trim())
    }
    if (!Number.isFinite(price) || price < 0.5) {
      throwStatus('Set a price in EUR before sending.', 400)
    }
    price = Math.round(price * 100) / 100

    const note =
      payload.adminNote != null || payload.admin_note != null
        ? String(payload.adminNote ?? payload.admin_note ?? '')
            .trim()
            .slice(0, 2000)
        : String(row.admin_note || '')

    const now = new Date().toISOString()
    const { data: updated, error: upErr } = await admin
      .from(TABLE)
      .update({
        admin_price_eur: price,
        admin_note: note,
        client_price_eur: price,
        status: 'priced',
        price_sent_at: now,
        // Re-send / price change resets acceptance and pay timers.
        customer_accepted_at: null,
        accepted_amount_eur: null,
        payment_reminder_sent_at: null,
        paid_at: null,
        paid_by: null,
        cancelled_at: null,
        refunded_at: null,
        refunded_by: null,
        updated_at: now
      })
      .eq('id', id)
      .select('*')
      .single()
    if (upErr) throwStatus(upErr.message, 500)

    const { data: owner } = await admin
      .from('profiles')
      .select('id, full_name, email, phone, account_reference_id')
      .eq('id', row.owner_id)
      .maybeSingle()

    const to = String(owner?.email || '').trim()
    const first = firstNameOf(owner?.full_name, to)
    const payRef = paymentReferenceFor(updated, owner || {})

    try {
      await upsertPriceOfferFromSend(admin, {
        kind: 'extra_transfer',
        sourceId: id,
        ownerId: row.owner_id,
        title: `Extra transfer · ${placeDisplay(updated.from_kind, updated.from_label, updated.from_detail)} → ${placeDisplay(updated.to_kind, updated.to_label, updated.to_detail)}`,
        summary: `${fmtDateIe(updated.transfer_date)} at ${fmtTime(updated.pickup_hour, updated.pickup_minute)} · ${updated.passengers} pax`,
        amountEur: price,
        paymentReference: payRef
      })
    } catch (e) {
      if (e && typeof e === 'object' && e.code === 'SETTLED') throw e
      console.warn('[extra-transfer-request] price offer upsert', e instanceof Error ? e.message : e)
    }
    const bank = await loadSitePaymentForEmail(env)
    const payment = paymentBlockFromSettings(bank, {
      paymentReference: payRef,
      amountDueEur: price
    })

    const fromLabel = placeDisplay(updated.from_kind, updated.from_label, updated.from_detail)
    const toLabel = placeDisplay(updated.to_kind, updated.to_label, updated.to_detail)
    let subject = `${first}, your extra transfer price is ready`
    let html
    if (payment && String(payment.iban || payment.ibanDisplay || '').trim()) {
      const built = buildGsolCatalogEmail('payment-request', {
        amountNowLabel: fmtEur(price),
        paymentRequestHeadline: 'Amount due for your extra transfer',
        item: `Extra transfer · ${fromLabel} → ${toLabel} · ${fmtDateIe(updated.transfer_date)}`,
        payUrl: `${getGsolSiteUrl()}/dashboard#request-transfer`,
        payment
      })
      subject = built?.subject || subject
      html = built?.html
    }
    if (!html) {
      html = buildGsolTransactionalEmail({
        documentTitle: subject,
        preheader: `${fmtEur(price)} for your extra transfer.`,
        heroKicker: 'Golf Sol Ireland',
        heroTitle: `${first}, your price is ready`,
        heroLead: `We priced your extra transfer at ${fmtEur(price)}. Accept it in your portal when you are happy.`,
        rows: requestDetailRows(updated)
          .concat([['Price', fmtEur(price)]])
          .concat(payRef ? [['Reference', payRef]] : []),
        ...(payment && String(payment.iban || payment.ibanDisplay || '').trim() ? { payment } : {}),
        cta: { href: `${getGsolSiteUrl()}/dashboard#request-transfer`, label: 'Review & accept in portal' },
        bodyHtml: buildCaptainContactBlockHtml(),
        ...captainEmailHeroOpts()
      })
    }

    const send = await sendResend(env, { to, subject, html })
    return {
      ok: true,
      request: updated,
      sentTo: to || null,
      emailed: send
    }
  }

  throwStatus(`Unknown action: ${action}`, 400)
}

/** Strip admin-only fields for client responses. */
function publicClientRow(row) {
  if (!row) return null
  const {
    admin_price_eur: _a,
    admin_note: _n,
    ...rest
  } = row
  return rest
}
