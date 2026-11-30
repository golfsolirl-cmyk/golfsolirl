/**
 * Admin-only: look up every customer-linked row by email (trimmed, case-insensitive).
 * Also block / unblock / list blocked emails. Uses the service role. Never invents amounts.
 */
import { createClient } from '@supabase/supabase-js'
import { requireAdminFromBearer } from './auth-verify-admin.mjs'
import {
  blockCustomerEmail,
  isAuthEmailBlocked,
  listBlockedCustomerEmails,
  unblockCustomerEmail
} from './email-address-registry.mjs'

const throwStatus = (message, statusCode = 400) => {
  const err = new Error(message)
  err.statusCode = statusCode
  throw err
}

const cleanEmail = (value) => {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!email.includes('@') || email.length > 180) return ''
  return email
}

const blank = (value) => (typeof value === 'string' ? value.trim() : '')

const numOrNull = (value) => {
  if (value == null || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

const centsToEur = (cents) => {
  const n = numOrNull(cents)
  return n == null ? null : Math.round(n) / 100
}

const emailMatches = (stored, needle) => cleanEmail(stored) === needle

const missingTableOrColumn = (error) =>
  /schema cache|does not exist|could not find the (table|column)|column .* does not exist/i.test(
    String(error?.message || '')
  )

const softSelect = async (query) => {
  const result = await query
  if (result.error) {
    if (missingTableOrColumn(result.error)) return { data: [], missing: true }
    throwStatus(result.error.message, 500)
  }
  return { data: result.data || [], missing: false }
}

const formatDdMmYyyy = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) {
    const day = String(iso).slice(0, 10)
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      const [y, m, dd] = day.split('-')
      return `${dd}/${m}/${y}`
    }
    return String(iso)
  }
  const dd = String(d.getUTCDate()).padStart(2, '0')
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  const yyyy = d.getUTCFullYear()
  return `${dd}/${mm}/${yyyy}`
}

const pushUnique = (set, value) => {
  const v = blank(value)
  if (v) set.add(v)
}

const adminClient = (env) => {
  const url = env.SUPABASE_URL?.trim()
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) throwStatus('Supabase is not configured on the server.', 500)
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

/**
 * @param {unknown} body
 * @param {NodeJS.ProcessEnv} env
 * @param {{ authHeader?: string; cookieHeader?: string }} meta
 */
export const handleAdminCustomerLookup = async (body, env = process.env, meta = {}) => {
  const auth = await requireAdminFromBearer(meta.authHeader, env, { cookieHeader: meta.cookieHeader })
  if (!auth.ok) throwStatus(auth.message, auth.statusCode)

  const action =
    typeof body?.action === 'string' && body.action.trim()
      ? String(body.action).trim().toLowerCase()
      : 'lookup'

  const db = adminClient(env)
  const actorEmail =
    typeof auth.user?.email === 'string' ? auth.user.email.trim().toLowerCase() : 'admin'

  if (action === 'list_blocked') {
    const blocks = await listBlockedCustomerEmails(db)
    return { ok: true, blocks }
  }

  if (action === 'block') {
    const blocked = await blockCustomerEmail(db, {
      email: body?.email,
      reason: body?.reason,
      blockedBy: actorEmail
    })
    return { ok: true, blocked: true, ...blocked }
  }

  if (action === 'unblock') {
    const result = await unblockCustomerEmail(db, body?.email)
    return { ok: true, unblocked: true, ...result }
  }

  if (action !== 'lookup') {
    throwStatus('Unknown action. Use lookup, block, unblock, or list_blocked.', 400)
  }

  const email = cleanEmail(body?.email)
  if (!email) throwStatus('Enter a valid email address.', 400)

  const [
    profilesRes,
    enquiriesRes,
    transfersRes,
    deskQuotesRes,
    documentsRes,
    calendarRes,
    testimonialsRes,
    newsletterRes,
    anchorsRes,
    emailActivityRes
  ] = await Promise.all([
    softSelect(
      db
        .from('profiles')
        .select(
          'id, email, full_name, phone, phone_e164, account_reference_id, role, created_at, updated_at, archived_at, payments_log'
        )
        .ilike('email', email)
        .limit(20)
    ),
    softSelect(
      db
        .from('enquiries')
        .select(
          'id, reference_id, email, full_name, phone_whatsapp, phone_e164, interest, form_type, form_type_label, form_source_page, form_payload, admin_status, payment_status, amount_due_eur, amount_received_eur, deposit_eur, created_at, last_payment_at'
        )
        .ilike('email', email)
        .order('created_at', { ascending: false })
        .limit(200)
    ),
    softSelect(
      db
        .from('transfer_bookings')
        .select(
          'id, client_email, client_display_name, client_phone, enquiry_reference_id, status, payment_status, transfer_refund_status, admin_price_eur, amount_received_eur, pickup_label, dropoff_label, created_at, scheduled_at'
        )
        .ilike('client_email', email)
        .order('created_at', { ascending: false })
        .limit(100)
    ),
    (async () => {
      const full = await softSelect(
        db
          .from('desk_quotes')
          .select(
            'id, kind, customer_email, customer_name, customer_phone, reference_code, title, status, amount_cents, accepted_amount_cents, enquiry_id, portal_invoice_id, profile_id, created_at, decided_at, paid_at, customer_reported_paid_at, price_offer_status, price_paid_at, price_cancelled_at'
          )
          .ilike('customer_email', email)
          .order('created_at', { ascending: false })
          .limit(100)
      )
      if (!full.missing) return full
      return softSelect(
        db
          .from('desk_quotes')
          .select(
            'id, kind, customer_email, customer_name, customer_phone, reference_code, title, status, amount_cents, enquiry_id, portal_invoice_id, profile_id, created_at, decided_at, paid_at, customer_reported_paid_at'
          )
          .ilike('customer_email', email)
          .order('created_at', { ascending: false })
          .limit(100)
      )
    })(),
    softSelect(
      db
        .from('client_enquiry_documents')
        .select(
          'id, reference, enquiry_reference, customer_email, customer_name, customer_phone, document_type, document_title, status, total, created_at, document_date'
        )
        .ilike('customer_email', email)
        .order('created_at', { ascending: false })
        .limit(100)
    ),
    softSelect(
      db
        .from('driver_calendar_bookings')
        .select('id, reference_id, customer_email, customer_name, customer_phone, service_day, notes, created_at')
        .ilike('customer_email', email)
        .order('created_at', { ascending: false })
        .limit(100)
    ),
    softSelect(
      db
        .from('website_testimonials')
        .select('id, email, author_name, phone, created_at, published_at, hidden_at')
        .ilike('email', email)
        .order('created_at', { ascending: false })
        .limit(40)
    ),
    softSelect(
      db
        .from('newsletter_subscribers')
        .select('id, email, email_normalized, full_name, consented_at, created_at, unsubscribed_at')
        .eq('email_normalized', email)
        .limit(10)
    ),
    softSelect(
      db.from('email_account_anchors').select('email, account_reference_id, created_at').ilike('email', email).limit(5)
    ),
    softSelect(
      db
        .from('email_activity')
        .select('id, to_email, subject, status, enquiry_id, sent_at, created_at')
        .ilike('to_email', email)
        .order('created_at', { ascending: false })
        .limit(100)
    )
  ])

  const profiles = (profilesRes.data || []).filter((row) => emailMatches(row.email, email) && row.role !== 'admin')
  const enquiries = (enquiriesRes.data || []).filter((row) => emailMatches(row.email, email))
  const transfers = (transfersRes.data || []).filter((row) => emailMatches(row.client_email, email))
  const deskQuotes = (deskQuotesRes.data || []).filter((row) => emailMatches(row.customer_email, email))
  const documents = (documentsRes.data || []).filter((row) => emailMatches(row.customer_email, email))
  const calendar = (calendarRes.data || []).filter((row) => emailMatches(row.customer_email, email))
  const testimonials = (testimonialsRes.data || []).filter((row) => emailMatches(row.email, email))
  const newsletters = (newsletterRes.data || []).filter(
    (row) => emailMatches(row.email, email) || cleanEmail(row.email_normalized) === email
  )
  const anchors = (anchorsRes.data || []).filter((row) => emailMatches(row.email, email))
  const emailsSent = (emailActivityRes.data || []).filter((row) => emailMatches(row.to_email, email))

  const profile = profiles[0] || null
  const profileId = profile?.id || null

  let portalInvoices = []
  let interestTickets = []
  let packageBuilds = []
  let proposals = []
  let extraTransfers = []
  let portalUpdates = []
  let priceOffers = []
  let paymentEvents = []
  const emailBlocked = await isAuthEmailBlocked(db, email)

  if (profileId) {
    const [invRes, tickRes, pkgRes, propRes, extraRes, updRes, offersRes] = await Promise.all([
      softSelect(
        db
          .from('portal_invoices')
          .select(
            'id, invoice_number, amount_cents, status, enquiry_reference_id, created_at, paid_at, profile_id'
          )
          .eq('profile_id', profileId)
          .order('created_at', { ascending: false })
          .limit(100)
      ),
      softSelect(
        db
          .from('portal_interest_tickets')
          .select('id, category, status, subject, admin_quote_eur, created_at, updated_at, owner_id')
          .eq('owner_id', profileId)
          .order('created_at', { ascending: false })
          .limit(100)
      ),
      softSelect(
        db
          .from('package_builds')
          .select('id, source, label, created_at, updated_at, owner_id, config')
          .eq('owner_id', profileId)
          .order('created_at', { ascending: false })
          .limit(100)
      ),
      softSelect(
        db
          .from('proposals')
          .select('id, proposal_id, title, status, created_at, owner_id')
          .eq('owner_id', profileId)
          .order('created_at', { ascending: false })
          .limit(100)
      ),
      softSelect(
        db
          .from('portal_extra_transfer_requests')
          .select(
            'id, status, admin_price_eur, client_price_eur, enquiry_reference_id, transfer_date, created_at, updated_at, customer_accepted_at, price_sent_at, owner_id'
          )
          .eq('owner_id', profileId)
          .order('created_at', { ascending: false })
          .limit(100)
      ),
      softSelect(
        db
          .from('portal_client_updates')
          .select('id, email_subject, created_at, owner_id')
          .eq('owner_id', profileId)
          .order('created_at', { ascending: false })
          .limit(100)
      ),
      softSelect(
        db
          .from('portal_price_offers')
          .select(
            'id, kind, source_id, title, summary, amount_eur, status, payment_reference, created_at, paid_at, customer_accepted_at, refunded_at, cancelled_at'
          )
          .eq('owner_id', profileId)
          .order('created_at', { ascending: false })
          .limit(100)
      )
    ])
    portalInvoices = invRes.data || []
    interestTickets = tickRes.data || []
    packageBuilds = pkgRes.data || []
    proposals = propRes.data || []
    extraTransfers = extraRes.data || []
    portalUpdates = updRes.data || []
    priceOffers = offersRes.data || []
  }

  const enquiryIds = enquiries.map((row) => row.id).filter(Boolean)
  if (enquiryIds.length > 0) {
    const eventsRes = await softSelect(
      db
        .from('enquiry_payment_events')
        .select('id, enquiry_id, amount_eur, paid_at, note, created_at')
        .in('enquiry_id', enquiryIds)
        .order('paid_at', { ascending: false })
        .limit(200)
    )
    paymentEvents = eventsRes.data || []
  }

  const names = new Set()
  const phones = new Set()
  for (const row of profiles) {
    pushUnique(names, row.full_name)
    pushUnique(phones, row.phone_e164 || row.phone)
  }
  for (const row of enquiries) {
    pushUnique(names, row.full_name)
    pushUnique(phones, row.phone_e164 || row.phone_whatsapp)
  }
  for (const row of transfers) {
    pushUnique(names, row.client_display_name)
    pushUnique(phones, row.client_phone)
  }
  for (const row of deskQuotes) {
    pushUnique(names, row.customer_name)
    pushUnique(phones, row.customer_phone)
  }
  for (const row of documents) {
    pushUnique(names, row.customer_name)
    pushUnique(phones, row.customer_phone)
  }

  /** @type {Array<{
   *  id: string
   *  type: string
   *  typeLabel: string
   *  ref: string
   *  dateIso: string
   *  dateLabel: string
   *  status: string
   *  amountEur: number | null
   *  href: string
   *  summary: string
   * }>} */
  const items = []

  const addItem = ({ id, type, typeLabel, ref, dateIso, status, amountEur, href, summary }) => {
    items.push({
      id,
      type,
      typeLabel,
      ref: blank(ref) || '—',
      dateIso: dateIso || '',
      dateLabel: formatDdMmYyyy(dateIso),
      status: blank(status) || '—',
      amountEur: amountEur == null ? null : Number(amountEur),
      href,
      summary: blank(summary)
    })
  }

  for (const row of enquiries) {
    const fp = row.form_payload && typeof row.form_payload === 'object' ? row.form_payload : {}
    const formKey = blank(fp.form) || blank(fp.source) || row.form_type || 'enquiry'
    addItem({
      id: `enquiry:${row.id}`,
      type: 'enquiry',
      typeLabel: row.form_type_label || formKey || 'Enquiry / form',
      ref: row.reference_id,
      dateIso: row.created_at,
      status: [row.admin_status, row.payment_status].filter(Boolean).join(' · ') || '—',
      amountEur: numOrNull(row.amount_received_eur) || numOrNull(row.amount_due_eur),
      href: `/admin/enquiries/${row.id}`,
      summary: blank(row.interest) || blank(row.form_source_page) || 'Website form / enquiry'
    })
  }

  for (const row of deskQuotes) {
    const kind = blank(row.kind) || 'quote'
    const type =
      kind === 'invoice' ? 'payment_request' : kind === 'note' ? 'desk_note' : 'quote'
    const typeLabel =
      kind === 'invoice' ? 'Payment request / invoice' : kind === 'note' ? 'Desk note' : 'Quote'
    const offer = blank(row.price_offer_status)
    const statusParts = [blank(row.status), offer ? `offer:${offer}` : ''].filter(Boolean)
    const amount =
      centsToEur(row.accepted_amount_cents) ??
      centsToEur(row.amount_cents)
    addItem({
      id: `desk_quote:${row.id}`,
      type,
      typeLabel,
      ref: row.reference_code,
      dateIso: row.price_paid_at || row.paid_at || row.decided_at || row.created_at,
      status: statusParts.join(' · ') || '—',
      amountEur: amount,
      href: '/dashboard/admin/legacy#admin-hub-payments',
      summary: blank(row.title) || typeLabel
    })
  }

  for (const row of transfers) {
    addItem({
      id: `transfer:${row.id}`,
      type: 'transfer_booking',
      typeLabel: 'Transfer booking',
      ref: row.enquiry_reference_id || row.id.slice(0, 8),
      dateIso: row.created_at,
      status: [row.status, row.payment_status, row.transfer_refund_status !== 'none' ? `refund:${row.transfer_refund_status}` : '']
        .filter(Boolean)
        .join(' · '),
      amountEur: numOrNull(row.amount_received_eur) || numOrNull(row.admin_price_eur),
      href: '/dashboard/admin/legacy#admin-hub-account-lookup',
      summary: [row.pickup_label, row.dropoff_label].filter(Boolean).join(' → ') || 'Transfer'
    })
  }

  for (const row of portalInvoices) {
    addItem({
      id: `portal_invoice:${row.id}`,
      type: 'portal_invoice',
      typeLabel: 'Portal invoice',
      ref: row.invoice_number || row.enquiry_reference_id || row.id.slice(0, 8),
      dateIso: row.paid_at || row.created_at,
      status: row.status,
      amountEur: centsToEur(row.amount_cents),
      href: '/dashboard/admin/legacy#admin-hub-payments',
      summary: 'Client portal invoice'
    })
  }

  for (const row of paymentEvents) {
    const enquiry = enquiries.find((e) => e.id === row.enquiry_id)
    addItem({
      id: `payment_event:${row.id}`,
      type: 'payment',
      typeLabel: 'Payment recorded',
      ref: enquiry?.reference_id || row.enquiry_id?.slice?.(0, 8) || '—',
      dateIso: row.paid_at || row.created_at,
      status: 'recorded',
      amountEur: numOrNull(row.amount_eur),
      href: enquiry?.id ? `/admin/enquiries/${enquiry.id}` : '/dashboard/admin/legacy#admin-hub-payments',
      summary: blank(row.note) || 'Enquiry payment ledger'
    })
  }

  for (const row of documents) {
    addItem({
      id: `client_doc:${row.id}`,
      type: 'document',
      typeLabel: 'Client document',
      ref: row.reference || row.enquiry_reference || '—',
      dateIso: row.created_at || row.document_date,
      status: row.status,
      amountEur: numOrNull(row.total),
      href: '/dashboard/admin/legacy#admin-hub-document-send',
      summary: blank(row.document_title) || blank(row.document_type) || 'Document'
    })
  }

  for (const row of packageBuilds) {
    const cfg = row.config && typeof row.config === 'object' ? row.config : {}
    const ref =
      blank(cfg.enquiryReference) ||
      blank(cfg.enquiry_reference_id) ||
      blank(cfg.reference_id) ||
      row.id.slice(0, 8)
    addItem({
      id: `package:${row.id}`,
      type: 'package_build',
      typeLabel: 'Package / bundle',
      ref,
      dateIso: row.created_at,
      status: blank(row.source) || 'saved',
      amountEur: null,
      href: '/dashboard/admin/legacy#admin-hub-packages',
      summary: blank(row.label) || 'Package build'
    })
  }

  for (const row of interestTickets) {
    addItem({
      id: `interest:${row.id}`,
      type: 'interest_ticket',
      typeLabel: 'Portal request',
      ref: row.id.slice(0, 8),
      dateIso: row.created_at,
      status: [row.category, row.status].filter(Boolean).join(' · '),
      amountEur: numOrNull(row.admin_quote_eur),
      href: '/dashboard/admin/legacy#admin-hub-tickets',
      summary: blank(row.subject) || blank(row.category) || 'Interest ticket'
    })
  }

  for (const row of extraTransfers) {
    addItem({
      id: `extra_transfer:${row.id}`,
      type: 'extra_transfer',
      typeLabel: 'Extra transfer request',
      ref: row.enquiry_reference_id || row.id.slice(0, 8),
      dateIso: row.created_at,
      status: row.status,
      amountEur: numOrNull(row.client_price_eur) || numOrNull(row.admin_price_eur),
      href: '/dashboard/admin/legacy#admin-hub-extra-transfers',
      summary: row.transfer_date ? `Transfer on ${formatDdMmYyyy(row.transfer_date)}` : 'Extra transfer'
    })
  }

  for (const row of priceOffers) {
    addItem({
      id: `price_offer:${row.id}`,
      type: 'price_offer',
      typeLabel: 'Price offer',
      ref: row.payment_reference || row.id.slice(0, 8),
      dateIso: row.paid_at || row.customer_accepted_at || row.cancelled_at || row.created_at,
      status: row.status,
      amountEur: numOrNull(row.amount_eur),
      href: '/dashboard/admin/legacy#admin-hub-payments',
      summary: blank(row.title) || blank(row.kind) || 'Price offer'
    })
  }

  for (const row of proposals) {
    addItem({
      id: `proposal:${row.id}`,
      type: 'proposal',
      typeLabel: 'Proposal',
      ref: row.proposal_id || row.id.slice(0, 8),
      dateIso: row.created_at,
      status: row.status,
      amountEur: null,
      href: '/dashboard/admin/legacy#admin-hub-packages',
      summary: blank(row.title) || 'Proposal'
    })
  }

  for (const row of calendar) {
    addItem({
      id: `calendar:${row.id}`,
      type: 'calendar_booking',
      typeLabel: 'Driver calendar booking',
      ref: row.reference_id || row.id.slice(0, 8),
      dateIso: row.created_at || row.service_day,
      status: row.service_day ? `day ${formatDdMmYyyy(row.service_day)}` : 'booked',
      amountEur: null,
      href: '/dashboard/admin/legacy#admin-hub-drivers',
      summary: blank(row.notes) || 'Calendar hold'
    })
  }

  for (const row of emailsSent) {
    addItem({
      id: `email:${row.id}`,
      type: 'email',
      typeLabel: 'Email sent',
      ref: row.enquiry_id ? row.enquiry_id.slice(0, 8) : row.id.slice(0, 8),
      dateIso: row.sent_at || row.created_at,
      status: row.status,
      amountEur: null,
      href: row.enquiry_id ? `/admin/enquiries/${row.enquiry_id}` : '/admin/emails',
      summary: blank(row.subject) || 'Outbound email'
    })
  }

  for (const row of portalUpdates) {
    addItem({
      id: `portal_update:${row.id}`,
      type: 'portal_update',
      typeLabel: 'Portal inbox update',
      ref: row.id.slice(0, 8),
      dateIso: row.created_at,
      status: 'logged',
      amountEur: null,
      href: profileId ? `/admin/customers/${profileId}` : '/admin/customers',
      summary: blank(row.email_subject) || 'Client portal update'
    })
  }

  for (const row of testimonials) {
    addItem({
      id: `testimonial:${row.id}`,
      type: 'testimonial',
      typeLabel: 'Testimonial',
      ref: row.id.slice(0, 8),
      dateIso: row.created_at,
      status: row.hidden_at ? 'hidden' : row.published_at ? 'published' : 'submitted',
      amountEur: null,
      href: '/dashboard/admin/legacy#admin-hub-testimonials',
      summary: blank(row.author_name) || 'Website testimonial'
    })
  }

  for (const row of newsletters) {
    addItem({
      id: `newsletter:${row.id}`,
      type: 'newsletter',
      typeLabel: 'Newsletter',
      ref: row.id.slice(0, 8),
      dateIso: row.consented_at || row.created_at,
      status: row.unsubscribed_at ? 'unsubscribed' : 'subscribed',
      amountEur: null,
      href: '/admin',
      summary: blank(row.full_name) || 'Newsletter subscriber'
    })
  }

  for (const row of anchors) {
    addItem({
      id: `anchor:${row.email}`,
      type: 'account_anchor',
      typeLabel: 'Account reference',
      ref: row.account_reference_id,
      dateIso: row.created_at,
      status: 'anchor',
      amountEur: null,
      href: profileId ? `/admin/customers/${profileId}` : '/admin/customers',
      summary: 'Stable account reference for this email'
    })
  }

  if (profile) {
    addItem({
      id: `portal:${profile.id}`,
      type: 'portal_account',
      typeLabel: 'Portal account',
      ref: profile.account_reference_id || profile.id.slice(0, 8),
      dateIso: profile.created_at,
      status: profile.archived_at ? 'archived' : profile.role || 'client',
      amountEur: null,
      href: `/admin/customers/${profile.id}`,
      summary: blank(profile.full_name) || 'Client portal profile'
    })
  }

  items.sort((a, b) => {
    const ta = a.dateIso || ''
    const tb = b.dateIso || ''
    if (ta === tb) return a.type.localeCompare(b.type)
    return ta < tb ? 1 : -1
  })

  // Totals paid: only recorded payment fields, avoiding double-count of linked desk quote ↔ portal invoice.
  const paidParts = []
  const linkedPortalInvoiceIds = new Set(
    deskQuotes.filter((q) => q.status === 'paid' && q.portal_invoice_id).map((q) => q.portal_invoice_id)
  )

  for (const row of paymentEvents) {
    const amount = numOrNull(row.amount_eur)
    if (amount != null && amount > 0) {
      paidParts.push({ source: 'enquiry_payment_events', amountEur: amount, id: row.id })
    }
  }

  const enquiryIdsWithEvents = new Set(paymentEvents.map((e) => e.enquiry_id))
  for (const row of enquiries) {
    if (enquiryIdsWithEvents.has(row.id)) continue
    const amount = numOrNull(row.amount_received_eur)
    if (amount != null && amount > 0) {
      paidParts.push({ source: 'enquiries.amount_received_eur', amountEur: amount, id: row.id })
    }
  }

  for (const row of transfers) {
    const amount = numOrNull(row.amount_received_eur)
    if (amount != null && amount > 0) {
      paidParts.push({ source: 'transfer_bookings.amount_received_eur', amountEur: amount, id: row.id })
    }
  }

  for (const row of deskQuotes) {
    const paid =
      String(row.status || '').toLowerCase() === 'paid' ||
      String(row.price_offer_status || '').toLowerCase() === 'paid' ||
      Boolean(row.price_paid_at) ||
      Boolean(row.paid_at)
    if (!paid) continue
    const amount = centsToEur(row.accepted_amount_cents) ?? centsToEur(row.amount_cents)
    if (amount != null && amount > 0) {
      paidParts.push({ source: 'desk_quotes.paid', amountEur: amount, id: row.id })
    }
  }

  for (const row of portalInvoices) {
    if (linkedPortalInvoiceIds.has(row.id)) continue
    const paid = String(row.status || '').toLowerCase() === 'paid' || Boolean(row.paid_at)
    if (!paid) continue
    const amount = centsToEur(row.amount_cents)
    if (amount != null && amount > 0) {
      paidParts.push({ source: 'portal_invoices.paid', amountEur: amount, id: row.id })
    }
  }

  const totalPaidEur = Math.round(paidParts.reduce((sum, p) => sum + p.amountEur, 0) * 100) / 100

  const bookingCount =
    transfers.length +
    calendar.length +
    enquiries.filter((e) => String(e.form_type || '').toLowerCase() === 'booking').length

  const dates = items.map((i) => i.dateIso).filter(Boolean).sort()
  const firstActivity = dates[0] || null
  const lastActivity = dates.length ? dates[dates.length - 1] : null

  const hasAny =
    items.length > 0 ||
    profiles.length > 0 ||
    enquiries.length > 0 ||
    transfers.length > 0 ||
    deskQuotes.length > 0

  if (!hasAny) {
    return {
      ok: true,
      found: false,
      email,
      emailBlocked,
      summary: null,
      items: [],
      typeCounts: {},
      paidBreakdown: []
    }
  }

  const typeCounts = {}
  for (const item of items) {
    typeCounts[item.type] = (typeCounts[item.type] || 0) + 1
  }

  return {
    ok: true,
    found: true,
    email,
    emailBlocked,
    summary: {
      email,
      emailBlocked,
      names: [...names],
      phones: [...phones],
      portalAccount: Boolean(profileId),
      portalProfileId: profileId,
      accountReference:
        profile?.account_reference_id ||
        anchors[0]?.account_reference_id ||
        enquiries[0]?.reference_id ||
        null,
      firstActivity,
      firstActivityLabel: formatDdMmYyyy(firstActivity),
      lastActivity,
      lastActivityLabel: formatDdMmYyyy(lastActivity),
      bookingCount,
      totalPaidEur,
      itemCount: items.length
    },
    items,
    typeCounts,
    paidBreakdown: paidParts
  }
}
