/**
 * Universal portal price offers — accept, pay timers, mark paid, refund, admin queue.
 * Degrades with TABLE_MISSING when migration 20261130140000_portal_price_offers.sql is not applied.
 */
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import {
  assertPriceOfferAcceptPayload,
  assertPriceOfferQuestionMessage,
  isMissingPriceOffersError,
  isPriceOfferCancelDue,
  isPriceOfferReminderDue,
  parseEurAmount,
  isPriceOfferKind,
  priceOfferHasSettledPayment,
  priceOfferStatusLabel,
  priceOfferTimerGuard,
  sourceSettlementForPriceOffer
} from '../shared/price-offer.mjs'
import { finalizeGsolEmailHtml } from './email-layout.mjs'
import {
  adminNotifyTo,
  buildCancelledUnpaidAdminEmail,
  buildCancelledUnpaidCustomerEmail,
  buildPaymentReminderCustomerEmail,
  buildPriceAcceptedAdminEmail,
  buildPriceAcceptedCustomerEmail,
  buildPricePaidCustomerEmail,
  buildPriceQuestionAdminEmail
} from './price-offer-emails.mjs'
import { issuePriceOfferReceipt, issuePriceOfferRefundReceipt } from './price-offer-receipt.mjs'
import { assertCustomerEmailAllowed } from './email-address-registry.mjs'

const TABLE = 'portal_price_offers'

const throwStatus = (message, code = 400, extra = {}) => {
  const e = new Error(message)
  e.statusCode = code
  Object.assign(e, extra)
  throw e
}

const missingTableResult = () => ({
  ok: false,
  code: 'TABLE_MISSING',
  message:
    'Price offers need Supabase migration 20261130140000_portal_price_offers.sql applied first.'
})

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

const loadProfileById = async (admin, ownerId) => {
  const { data } = await admin
    .from('profiles')
    .select('id, role, email, full_name, phone, account_reference_id')
    .eq('id', ownerId)
    .maybeSingle()
  return data || { id: ownerId, email: '', full_name: '' }
}

const sendResend = async (env, { to, subject, html, attachments }) => {
  const key = env.RESEND_API_KEY?.trim()
  const from = env.RESEND_FROM_EMAIL?.trim()
  if (!key || !from || !to) {
    return { sent: false, reason: 'email_not_configured' }
  }
  const resend = new Resend(key)
  const payload = {
    from,
    to,
    subject,
    html: finalizeGsolEmailHtml(html)
  }
  if (attachments?.length) {
    payload.attachments = attachments
  }
  const { error } = await resend.emails.send(payload)
  if (error) {
    console.error('[price-offer] resend', error.message)
    return { sent: false, reason: error.message }
  }
  return { sent: true }
}

const repriceResetPatch = () => ({
  status: 'priced',
  customer_accepted_at: null,
  accepted_amount_eur: null,
  payment_reminder_sent_at: null,
  paid_at: null,
  paid_by: null,
  cancelled_at: null,
  question_message: '',
  refunded_at: null,
  refunded_by: null,
  refund_note: '',
  receipt_number: null,
  receipt_sent_at: null,
  receipt_pdf_storage_path: null,
  receipt_portal_document_id: null,
  refund_receipt_number: null,
  refund_receipt_sent_at: null,
  refund_receipt_pdf_storage_path: null,
  refund_receipt_portal_document_id: null
})

const centsFromEur = (eur) => {
  const n = Number(eur)
  if (!Number.isFinite(n)) return null
  return Math.round(n * 100)
}

/** Mirror portal_price_offers lifecycle onto the originating row when the table exists. */
export const syncSourceAfterOfferChange = async (admin, offer) => {
  const kind = String(offer.kind || '')
  const sourceId = offer.source_id
  const status = String(offer.status || '')
  const now = offer.updated_at || new Date().toISOString()

  const commonPrice = {
    price_offer_status: status || null,
    customer_accepted_at: offer.customer_accepted_at ?? null,
    payment_reminder_sent_at: offer.payment_reminder_sent_at ?? null,
    price_paid_at: offer.paid_at ?? null,
    price_paid_by: offer.paid_by ?? null,
    price_cancelled_at: offer.cancelled_at ?? null
  }

  try {
    if (kind === 'extra_transfer') {
      const extraStatus =
        status === 'accepted'
          ? 'confirmed'
          : status === 'priced'
            ? 'priced'
            : ['paid', 'refunded', 'cancelled_unpaid', 'declined'].includes(status)
              ? status
              : null
      const patch = {
        updated_at: now,
        status: extraStatus ?? undefined,
        client_price_eur: offer.amount_eur ?? null,
        price_sent_at: offer.price_sent_at ?? null,
        customer_accepted_at: offer.customer_accepted_at ?? null,
        accepted_amount_eur: offer.accepted_amount_eur ?? null,
        payment_reminder_sent_at: offer.payment_reminder_sent_at ?? null,
        paid_at: offer.paid_at ?? null,
        paid_by: offer.paid_by ?? null,
        cancelled_at: offer.cancelled_at ?? null,
        refunded_at: offer.refunded_at ?? null,
        refunded_by: offer.refunded_by ?? null
      }
      Object.keys(patch).forEach((k) => patch[k] === undefined && delete patch[k])
      await admin.from('portal_extra_transfer_requests').update(patch).eq('id', sourceId)
      return
    }

    if (kind === 'transfer_booking') {
      await admin
        .from('transfer_bookings')
        .update({
          ...commonPrice,
          price_sent_at: offer.price_sent_at ?? null,
          accepted_amount_eur: offer.accepted_amount_eur ?? null,
          updated_at: now
        })
        .eq('id', sourceId)
      return
    }

    if (kind === 'portal_invoice') {
      await admin
        .from('portal_invoices')
        .update({
          ...commonPrice,
          accepted_amount_cents: centsFromEur(offer.accepted_amount_eur ?? offer.amount_eur)
        })
        .eq('id', sourceId)
      return
    }

    if (kind === 'interest_ticket') {
      await admin
        .from('portal_interest_tickets')
        .update({
          ...commonPrice,
          client_quote_eur: offer.amount_eur ?? null,
          price_sent_at: offer.price_sent_at ?? null,
          accepted_amount_eur: offer.accepted_amount_eur ?? null
        })
        .eq('id', sourceId)
      return
    }

    if (kind === 'desk_quote') {
      await admin
        .from('desk_quotes')
        .update({
          ...commonPrice,
          accepted_amount_cents: centsFromEur(offer.accepted_amount_eur ?? offer.amount_eur)
        })
        .eq('id', sourceId)
      return
    }

    if (kind === 'package_build') {
      await admin
        .from('package_builds')
        .update({
          ...commonPrice,
          client_quote_eur: offer.amount_eur ?? null,
          price_sent_at: offer.price_sent_at ?? null,
          accepted_amount_eur: offer.accepted_amount_eur ?? null
        })
        .eq('id', sourceId)
      return
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error('[price-offer] syncSourceAfterOfferChange', kind, msg)
  }
}

/**
 * Upsert a price offer when admin sends / re-sends a price (exported for other services).
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 * @param {{
 *   kind: string
 *   sourceId: string
 *   ownerId: string
 *   title?: string
 *   summary?: string
 *   amountEur: number
 *   paymentReference?: string
 *   paymentMethod?: string
 * }} input
 */
export const upsertPriceOfferFromSend = async (admin, input) => {
  const kind = String(input.kind || '').trim()
  if (!isPriceOfferKind(kind)) {
    throwStatus('Invalid price offer kind.', 400, { code: 'INVALID_FIELD' })
  }
  const sourceId = String(input.sourceId || '').trim()
  const ownerId = String(input.ownerId || '').trim()
  if (!sourceId || !ownerId) {
    throwStatus('sourceId and ownerId are required.', 400)
  }
  const amount = parseEurAmount(input.amountEur)
  if (amount === null || amount < 0.5) {
    throwStatus('amountEur must be at least €0.50.', 400)
  }

  const now = new Date().toISOString()
  const row = {
    kind,
    source_id: sourceId,
    owner_id: ownerId,
    title: String(input.title || '').trim().slice(0, 500),
    summary: String(input.summary || '').trim().slice(0, 4000),
    amount_eur: amount,
    currency: 'eur',
    payment_reference: String(input.paymentReference || '').trim().slice(0, 120),
    payment_method: String(input.paymentMethod || 'Bank transfer (Monzo)').trim().slice(0, 120),
    price_sent_at: now,
    updated_at: now,
    ...repriceResetPatch()
  }

  const { data: existing, error: findErr } = await admin
    .from(TABLE)
    .select('*')
    .eq('kind', kind)
    .eq('source_id', sourceId)
    .maybeSingle()

  if (findErr) {
    if (isMissingPriceOffersError(findErr)) return missingTableResult()
    throwStatus(findErr.message, 500)
  }

  if (existing && priceOfferHasSettledPayment(existing)) {
    return { ok: true, offer: existing, preservedPayment: true }
  }
  if (existing) {
    const settlement = await loadSourceSettlement(admin, existing)
    if (settlement.level === 'paid' || settlement.level === 'partial' || settlement.level === 'refunded') {
      return { ok: true, offer: existing, preservedPayment: true }
    }
  }

  let offer
  if (existing?.id) {
    const { data, error } = await admin.from(TABLE).update(row).eq('id', existing.id).select('*').single()
    if (error) {
      if (isMissingPriceOffersError(error)) return missingTableResult()
      throwStatus(error.message, 500)
    }
    offer = data
  } else {
    const { data, error } = await admin.from(TABLE).insert(row).select('*').single()
    if (error) {
      if (isMissingPriceOffersError(error)) return missingTableResult()
      throwStatus(error.message, 500)
    }
    offer = data
  }

  await syncSourceAfterOfferChange(admin, offer)
  return { ok: true, offer }
}

const loadOfferOrThrow = async (admin, offerId) => {
  const id = String(offerId || '').trim()
  if (!id) throwStatus('offerId is required.', 400)
  const { data, error } = await admin.from(TABLE).select('*').eq('id', id).maybeSingle()
  if (error) {
    if (isMissingPriceOffersError(error)) throwStatus(missingTableResult().message, 503, { code: 'TABLE_MISSING' })
    throwStatus(error.message, 500)
  }
  if (!data) throwStatus('Price offer not found.', 404)
  return data
}

const SOURCE_SETTLEMENT_QUERY = {
  extra_transfer: { table: 'portal_extra_transfer_requests', columns: 'status, paid_at, refunded_at' },
  transfer_booking: { table: 'transfer_bookings', columns: 'payment_status, amount_received_eur' },
  portal_invoice: { table: 'portal_invoices', columns: 'status, paid_at' },
  interest_ticket: { table: 'portal_interest_tickets', columns: 'price_paid_at' },
  desk_quote: { table: 'desk_quotes', columns: 'status, paid_at' },
  package_build: { table: 'package_builds', columns: 'price_paid_at' }
}

/**
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 * @param {Record<string, unknown>} offer
 * @returns {Promise<{ level: 'paid' | 'partial' | 'refunded' | 'open' | 'unknown', paidAt: string | null }>}
 */
const loadSourceSettlement = async (admin, offer) => {
  const kind = String(offer.kind || '')
  const spec = SOURCE_SETTLEMENT_QUERY[kind]
  const sourceId = String(offer.source_id || '').trim()
  if (!spec || !sourceId) return { level: 'open', paidAt: null }
  const { data, error } = await admin.from(spec.table).select(spec.columns).eq('id', sourceId).maybeSingle()
  if (error) {
    const msg = String(error.message || '')
    if (/does not exist|schema cache|could not find/i.test(msg)) return { level: 'open', paidAt: null }
    console.error('[price-offer] source settlement', kind, msg)
    return { level: 'unknown', paidAt: null }
  }
  if (!data) return { level: 'open', paidAt: null }
  const paidAt = data.paid_at || data.price_paid_at || null
  return {
    level: sourceSettlementForPriceOffer(kind, data),
    paidAt: paidAt ? String(paidAt) : null
  }
}

/**
 * Source row is already paid, but the offer is still `accepted` (transfer "Paid in full"
 * does not stamp portal_price_offers). Move it to paid so the 72h cancel cannot email.
 * Does not send a receipt — the payment thank-you already went out.
 */
const reconcileAcceptedOfferPaid = async (admin, offer, paidAt) => {
  const now = paidAt || new Date().toISOString()
  const { data, error } = await admin
    .from(TABLE)
    .update({
      status: 'paid',
      paid_at: now,
      updated_at: new Date().toISOString()
    })
    .eq('id', offer.id)
    .eq('status', 'accepted')
    .is('paid_at', null)
    .is('refunded_at', null)
    .select('*')
    .maybeSingle()
  if (error) {
    console.error('[price-offer] reconcile paid', error.message)
    return offer
  }
  if (!data) return offer
  await syncSourceAfterOfferChange(admin, data)
  return data
}

/**
 * One offer: 48h reminder (once) then 72h cancel.
 * Skips when the offer or its source row already has a payment, deposit, or refund.
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 * @param {NodeJS.ProcessEnv} env
 * @param {Record<string, unknown>} offer
 */
export const processPriceOfferTimers = async (admin, env, offer) => {
  const needsSource = String(offer?.status || '') === 'accepted' && !priceOfferHasSettledPayment(offer)
  const source = needsSource ? await loadSourceSettlement(admin, offer) : { level: 'open', paidAt: null }
  const guard = priceOfferTimerGuard(offer, source.level)
  if (guard === 'skip') {
    return { offer, reminder: { skipped: true }, cancel: { skipped: true } }
  }
  if (guard === 'hold') {
    return {
      offer,
      reminder: { skipped: true, reason: source.level },
      cancel: { skipped: true, reason: source.level }
    }
  }
  if (guard === 'reconcile_paid') {
    const reconciled = await reconcileAcceptedOfferPaid(admin, offer, source.paidAt)
    return {
      offer: reconciled,
      reminder: { skipped: true, reason: 'source_paid' },
      cancel: { skipped: true, reason: 'source_paid' }
    }
  }

  const now = new Date()
  let current = offer
  let reminder = { skipped: true }
  let cancel = { skipped: true }

  if (isPriceOfferReminderDue(current, now) && !current.payment_reminder_sent_at) {
    const owner = await loadProfileById(admin, current.owner_id)
    const mail = await buildPaymentReminderCustomerEmail(current, owner, env)
    const emailed = await sendResend(env, {
      to: String(owner.email || '').trim(),
      subject: mail.subject,
      html: mail.html
    })
    const stamp = new Date().toISOString()
    const { data: updated, error } = await admin
      .from(TABLE)
      .update({ payment_reminder_sent_at: stamp, updated_at: stamp })
      .eq('id', current.id)
      .eq('status', 'accepted')
      .is('payment_reminder_sent_at', null)
      .select('*')
      .maybeSingle()
    if (!error && updated) {
      current = updated
      await syncSourceAfterOfferChange(admin, current)
    }
    reminder = { sent: emailed.sent, emailed }
  }

  if (isPriceOfferCancelDue(current, now)) {
    const stamp = new Date().toISOString()
    const { data: updated, error } = await admin
      .from(TABLE)
      .update({
        status: 'cancelled_unpaid',
        cancelled_at: stamp,
        updated_at: stamp
      })
      .eq('id', current.id)
      .eq('status', 'accepted')
      .is('paid_at', null)
      .select('*')
      .maybeSingle()

    if (!error && updated) {
      current = updated
      await syncSourceAfterOfferChange(admin, current)
      const owner = await loadProfileById(admin, current.owner_id)
      const cust = buildCancelledUnpaidCustomerEmail(current, owner)
      const adminMail = buildCancelledUnpaidAdminEmail(current, owner)
      const emailed = await sendResend(env, {
        to: String(owner.email || '').trim(),
        subject: cust.subject,
        html: cust.html
      })
      await sendResend(env, {
        to: adminNotifyTo(env),
        subject: adminMail.subject,
        html: adminMail.html
      })
      cancel = { cancelled: true, emailed }
    } else {
      cancel = { cancelled: false, reason: error?.message || 'race' }
    }
  }

  return { offer: current, reminder, cancel }
}

/**
 * Cron batch: reminders + unpaid cancellations (CRON_SECRET on sweep handler).
 */
export const processPriceOfferTimersBatch = async (admin, env, { limit = 100 } = {}) => {
  const { data, error } = await admin
    .from(TABLE)
    .select('*')
    .eq('status', 'accepted')
    .is('paid_at', null)
    .is('refunded_at', null)
    .not('customer_accepted_at', 'is', null)
    .order('customer_accepted_at', { ascending: true })
    .limit(limit)

  if (error) {
    if (isMissingPriceOffersError(error)) return { ok: false, ...missingTableResult() }
    throwStatus(error.message, 500)
  }

  const results = []
  for (const row of data ?? []) {
    results.push(await processPriceOfferTimers(admin, env, row))
  }
  const reminders = results.filter((r) => r.reminder?.sent).length
  const cancelled = results.filter((r) => r.cancel?.cancelled).length
  return { ok: true, candidates: (data ?? []).length, reminders, cancelled, results }
}

/**
 * @param {Record<string, unknown>} payload
 * @param {NodeJS.ProcessEnv} env
 * @param {{ authHeader?: string }} meta
 */
export const handlePriceOffer = async (payload = {}, env = process.env, meta = {}) => {
  const action = typeof payload.action === 'string' ? payload.action.trim() : 'list_mine'
  const admin = adminClient(env)
  const user = await requireUser(admin, meta.authHeader)
  const profile = await requireProfile(admin, user.id)

  if (action === 'accept' || action === 'question' || action === 'list_mine') {
    await assertCustomerEmailAllowed(admin, profile.email || user.email || '')
  }

  if (action === 'list_mine') {
    const { data, error } = await admin
      .from(TABLE)
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(80)
    if (error) {
      if (isMissingPriceOffersError(error)) {
        return { ok: true, offers: [], tableMissing: true, ...missingTableResult() }
      }
      throwStatus(error.message, 500)
    }
    const offers = []
    for (const row of data ?? []) {
      const { offer } = await processPriceOfferTimers(admin, env, row)
      offers.push({
        ...offer,
        status_label: priceOfferStatusLabel(offer.status)
      })
    }
    return { ok: true, offers }
  }

  if (action === 'accept') {
    const offerId =
      typeof payload.offerId === 'string'
        ? payload.offerId.trim()
        : typeof payload.id === 'string'
          ? payload.id.trim()
          : ''
    let offer = null
    if (offerId) {
      offer = await loadOfferOrThrow(admin, offerId)
    } else {
      const kind = String(payload.kind || '').trim()
      const sourceId = String(payload.sourceId || payload.source_id || '').trim()
      if (!isPriceOfferKind(kind) || !sourceId) {
        throwStatus('offerId or kind + sourceId is required.', 400)
      }
      const { data, error } = await admin
        .from(TABLE)
        .select('*')
        .eq('kind', kind)
        .eq('source_id', sourceId)
        .maybeSingle()
      if (error) {
        if (isMissingPriceOffersError(error)) return missingTableResult()
        throwStatus(error.message, 500)
      }
      if (!data) throwStatus('Price offer not found.', 404)
      offer = data
    }

    if (offer.owner_id !== user.id) throwStatus('Price offer not found.', 404)
    if (offer.status !== 'priced') {
      throwStatus('This price is not available to accept right now.', 400)
    }

    const checked = assertPriceOfferAcceptPayload(payload, { amountEur: offer.amount_eur })
    if (!checked.ok) {
      throwStatus(checked.message, 400, { code: checked.code })
    }

    const now = new Date().toISOString()
    const { data: updated, error } = await admin
      .from(TABLE)
      .update({
        status: 'accepted',
        customer_accepted_at: now,
        accepted_amount_eur: checked.expectedAmountEur,
        updated_at: now
      })
      .eq('id', offer.id)
      .eq('owner_id', user.id)
      .eq('status', 'priced')
      .select('*')
      .single()

    if (error) throwStatus(error.message, 500)
    await syncSourceAfterOfferChange(admin, updated)

    const ownerProfile = { ...profile, email: profile.email || user.email || '' }
    const custMail = buildPriceAcceptedCustomerEmail(updated, ownerProfile)
    const adminMail = buildPriceAcceptedAdminEmail(updated, ownerProfile)
    await sendResend(env, {
      to: String(ownerProfile.email || '').trim(),
      subject: custMail.subject,
      html: custMail.html
    })
    await sendResend(env, {
      to: adminNotifyTo(env),
      subject: adminMail.subject,
      html: adminMail.html
    })

    return { ok: true, offer: { ...updated, status_label: priceOfferStatusLabel(updated.status) } }
  }

  if (action === 'question') {
    const offerId = typeof payload.offerId === 'string' ? payload.offerId.trim() : ''
    if (!offerId) throwStatus('offerId is required.', 400)
    const offer = await loadOfferOrThrow(admin, offerId)
    if (offer.owner_id !== user.id) throwStatus('Price offer not found.', 404)
    if (offer.status !== 'priced') throwStatus('You can only question a price that is ready to accept.', 400)

    const checked = assertPriceOfferQuestionMessage(payload.message ?? payload.question)
    if (!checked.ok) throwStatus(checked.message, 400, { code: checked.code })

    const now = new Date().toISOString()
    const { data: updated, error } = await admin
      .from(TABLE)
      .update({
        status: 'declined',
        question_message: checked.message,
        updated_at: now
      })
      .eq('id', offerId)
      .eq('owner_id', user.id)
      .eq('status', 'priced')
      .select('*')
      .single()

    if (error) throwStatus(error.message, 500)
    await syncSourceAfterOfferChange(admin, updated)

    const ownerProfile = { ...profile, email: profile.email || user.email || '' }
    const adminMail = buildPriceQuestionAdminEmail(updated, ownerProfile, checked.message)
    await sendResend(env, {
      to: adminNotifyTo(env),
      subject: adminMail.subject,
      html: adminMail.html
    })

    return { ok: true, offer: { ...updated, status_label: priceOfferStatusLabel(updated.status) } }
  }

  if (action === 'admin_list') {
    requireAdmin(profile)
    const statusFilter = String(payload.statusFilter || payload.status || 'all').trim()
    let q = admin.from(TABLE).select('*').order('created_at', { ascending: false }).limit(200)
    if (statusFilter && statusFilter !== 'all') {
      q = q.eq('status', statusFilter)
    }
    const { data, error } = await q
    if (error) {
      if (isMissingPriceOffersError(error)) {
        return { ok: true, offers: [], tableMissing: true, ...missingTableResult() }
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
      offers: (data ?? []).map((row) => ({
        ...row,
        customer: profilesById[row.owner_id] || null,
        status_label: priceOfferStatusLabel(row.status)
      }))
    }
  }

  if (action === 'admin_upsert_from_send') {
    requireAdmin(profile)
    const result = await upsertPriceOfferFromSend(admin, {
      kind: payload.kind,
      sourceId: payload.sourceId ?? payload.source_id,
      ownerId: payload.ownerId ?? payload.owner_id,
      title: payload.title,
      summary: payload.summary,
      amountEur: payload.amountEur ?? payload.amount_eur,
      paymentReference: payload.paymentReference ?? payload.payment_reference,
      paymentMethod: payload.paymentMethod ?? payload.payment_method
    })
    if (!result.ok) return result
    return {
      ok: true,
      offer: { ...result.offer, status_label: priceOfferStatusLabel(result.offer.status) }
    }
  }

  if (action === 'admin_mark_paid') {
    requireAdmin(profile)
    const offerId = typeof payload.offerId === 'string' ? payload.offerId.trim() : ''
    if (!offerId) throwStatus('offerId is required.', 400)
    const offer = await loadOfferOrThrow(admin, offerId)
    if (offer.status !== 'accepted' && offer.status !== 'paid') {
      throwStatus('Only accepted offers can be marked paid.', 400)
    }
    if (offer.status === 'paid' && offer.receipt_number) {
      return { ok: true, offer, alreadyPaid: true }
    }

    const now = new Date().toISOString()
    const method =
      String(
        payload.paymentMethod ??
          payload.payment_method ??
          (offer.payment_method || 'Bank transfer (Monzo)')
      ).trim() || 'Bank transfer (Monzo)'

    const { data: paidRow, error: payErr } = await admin
      .from(TABLE)
      .update({
        status: 'paid',
        paid_at: offer.paid_at || now,
        paid_by: user.id,
        payment_method: method,
        updated_at: now
      })
      .eq('id', offerId)
      .in('status', ['accepted', 'paid'])
      .select('*')
      .single()

    if (payErr) throwStatus(payErr.message, 500)
    await syncSourceAfterOfferChange(admin, paidRow)

    const owner = await loadProfileById(admin, paidRow.owner_id)
    const receipt = await issuePriceOfferReceipt(admin, env, paidRow, owner)

    const paidMail = await buildPricePaidCustomerEmail(
      receipt.offer || paidRow,
      owner,
      env
    )
    await sendResend(env, {
      to: String(owner.email || '').trim(),
      subject: paidMail.subject,
      html: paidMail.html
    })

    return {
      ok: true,
      offer: receipt.offer || paidRow,
      receipt
    }
  }

  if (action === 'admin_resend_receipt') {
    requireAdmin(profile)
    const offerId = typeof payload.offerId === 'string' ? payload.offerId.trim() : ''
    if (!offerId) throwStatus('offerId is required.', 400)
    const offer = await loadOfferOrThrow(admin, offerId)
    if (offer.status !== 'paid' && offer.status !== 'refunded') {
      throwStatus('Receipt is only available for paid offers.', 400)
    }
    if (!offer.receipt_number && !offer.paid_at) {
      throwStatus('This offer has no payment receipt yet.', 400)
    }
    const owner = await loadProfileById(admin, offer.owner_id)
    const receipt = await issuePriceOfferReceipt(admin, env, offer, owner, { forceResend: true })
    return { ok: true, receipt, offer: receipt.offer || offer }
  }

  if (action === 'admin_reopen') {
    requireAdmin(profile)
    const offerId = typeof payload.offerId === 'string' ? payload.offerId.trim() : ''
    if (!offerId) throwStatus('offerId is required.', 400)
    const offer = await loadOfferOrThrow(admin, offerId)
    if (!['cancelled_unpaid', 'declined'].includes(String(offer.status))) {
      throwStatus('Only cancelled or declined offers can be reopened.', 400)
    }

    const now = new Date().toISOString()
    // Cancelled unpaid → accepted again (timers restart from now). Declined → priced (needs re-accept).
    const reopenToAccepted = String(offer.status) === 'cancelled_unpaid'
    const amount = Number(offer.accepted_amount_eur ?? offer.amount_eur)
    const { data: updated, error } = await admin
      .from(TABLE)
      .update({
        status: reopenToAccepted ? 'accepted' : 'priced',
        customer_accepted_at: reopenToAccepted ? now : null,
        accepted_amount_eur: reopenToAccepted && Number.isFinite(amount) ? amount : null,
        payment_reminder_sent_at: null,
        cancelled_at: null,
        question_message: reopenToAccepted ? String(offer.question_message || '') : '',
        updated_at: now
      })
      .eq('id', offerId)
      .in('status', ['cancelled_unpaid', 'declined'])
      .select('*')
      .single()

    if (error) throwStatus(error.message, 500)
    await syncSourceAfterOfferChange(admin, updated)
    return { ok: true, offer: updated }
  }

  if (action === 'admin_issue_refund') {
    requireAdmin(profile)
    const offerId = typeof payload.offerId === 'string' ? payload.offerId.trim() : ''
    if (!offerId) throwStatus('offerId is required.', 400)
    const offer = await loadOfferOrThrow(admin, offerId)

    if (offer.status === 'refunded' || offer.refunded_at) {
      const owner = await loadProfileById(admin, offer.owner_id)
      return {
        ok: true,
        alreadyRefunded: true,
        offer,
        refundReceipt: offer.refund_receipt_number
          ? { receiptNumber: offer.refund_receipt_number }
          : null
      }
    }

    if (offer.status !== 'paid' || !offer.paid_at) {
      throwStatus('Full refund is only available for paid offers.', 400)
    }

    const note = String(payload.refundNote ?? payload.refund_note ?? '').trim().slice(0, 2000)
    const now = new Date().toISOString()

    const { data: refunded, error } = await admin
      .from(TABLE)
      .update({
        status: 'refunded',
        refunded_at: now,
        refunded_by: user.id,
        refund_note: note,
        updated_at: now
      })
      .eq('id', offerId)
      .eq('status', 'paid')
      .is('refunded_at', null)
      .select('*')
      .single()

    if (error) {
      if (error.code === 'PGRST116') {
        const again = await loadOfferOrThrow(admin, offerId)
        if (again.status === 'refunded') {
          return { ok: true, alreadyRefunded: true, offer: again }
        }
      }
      throwStatus(error.message, 500)
    }

    await syncSourceAfterOfferChange(admin, refunded)
    const owner = await loadProfileById(admin, refunded.owner_id)
    const refundReceipt = await issuePriceOfferRefundReceipt(admin, env, refunded, owner)

    return {
      ok: true,
      offer: refundReceipt.offer || refunded,
      refundReceipt
    }
  }

  if (action === 'admin_resend_refund_receipt') {
    requireAdmin(profile)
    const offerId = typeof payload.offerId === 'string' ? payload.offerId.trim() : ''
    if (!offerId) throwStatus('offerId is required.', 400)
    const offer = await loadOfferOrThrow(admin, offerId)
    if (offer.status !== 'refunded' && !offer.refunded_at) {
      throwStatus('Refund receipt is only for refunded offers.', 400)
    }
    const owner = await loadProfileById(admin, offer.owner_id)
    const refundReceipt = await issuePriceOfferRefundReceipt(admin, env, offer, owner, {
      forceResend: true
    })
    return { ok: true, refundReceipt, offer: refundReceipt.offer || offer }
  }

  throwStatus(`Unknown action: ${action}`, 400)
}

/**
 * Cron sweep: 48h reminder, 72h cancelled_unpaid (excludes paid/refunded).
 * @param {NodeJS.ProcessEnv} env
 * @param {{ authHeader?: string }} meta
 */
export const handlePriceOfferSweep = async (env = process.env, meta = {}) => {
  const expected = env.CRON_SECRET?.trim()
  const raw = typeof meta.authHeader === 'string' ? meta.authHeader.trim() : ''
  const token = raw.toLowerCase().startsWith('bearer ') ? raw.slice(7).trim() : raw
  if (!expected || token !== expected) {
    throwStatus('Unauthorized.', 401)
  }

  const admin = adminClient(env)
  const batch = await processPriceOfferTimersBatch(admin, env)
  if (!batch.ok) return batch
  return {
    ok: true,
    sweep: 'price_offer_timers',
    ...batch
  }
}