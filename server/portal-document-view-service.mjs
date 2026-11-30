/**
 * Portal document view API — resolve invoice / receipt / quote / refund / itinerary for owner or admin.
 */
import { createClient } from '@supabase/supabase-js'
import { requireUserFromBearer } from './auth-verify-user.mjs'
import { loadSitePaymentForEmail, paymentBlockFromSettings } from './load-site-payment-for-email.mjs'
import { loadPaymentTripRows } from './transfer-portal-publish-payment-pdf.mjs'
import { buildGsolPortalDocumentBodyHtml, buildGsolPortalDocumentHtml } from './gsol-portal-document-html.mjs'
import { buildGsolPortalDocumentPdf, buildDriverPassQrPngBytes } from './gsol-portal-document-pdf.mjs'
import {
  deskQuoteToModel,
  enquiryItineraryToModel,
  portalInvoiceRowToModel,
  priceOfferReceiptToModel,
  priceOfferRefundToModel,
  transferReceiptToModel,
  transferRefundToModel
} from './portal-document-models.mjs'
import { getGsolSiteUrl } from './site-url.mjs'

const throwStatus = (message, statusCode) => {
  const err = new Error(message)
  err.statusCode = statusCode
  throw err
}

const DOC_TYPES = new Set(['invoice', 'receipt', 'quote', 'refund', 'itinerary'])

const getAdmin = (env) => {
  const url = env.SUPABASE_URL?.trim()
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !key) throwStatus('Supabase is not configured on the server.', 500)
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}

const assertCanView = (auth, ownerId) => {
  if (auth.role === 'admin') return
  if (ownerId && auth.user.id === ownerId) return
  throwStatus('You do not have access to this document.', 403)
}

const profileFor = async (admin, id) => {
  if (!id) return null
  const { data } = await admin
    .from('profiles')
    .select('id, full_name, email, phone, account_reference_id')
    .eq('id', id)
    .maybeSingle()
  return data
}

const paymentForInvoice = async (env, invoice) => {
  const bank = await loadSitePaymentForEmail(env)
  return paymentBlockFromSettings(bank, {
    paymentReference: invoice.enquiry_reference_id,
    amountDueEur: (Number(invoice.amount_cents) || 0) / 100
  })
}

/**
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 * @param {string} docType
 * @param {string} id
 * @param {NodeJS.ProcessEnv} env
 */
export const resolvePortalDocumentModel = async (admin, docType, id, env) => {
  const type = String(docType || '').toLowerCase()
  const docId = String(id || '').trim()
  if (!DOC_TYPES.has(type) || !docId) {
    throwStatus('Invalid document type or id.', 400)
  }

  if (type === 'invoice') {
    const { data: invoice, error } = await admin
      .from('portal_invoices')
      .select('*')
      .eq('id', docId)
      .maybeSingle()
    if (error || !invoice) throwStatus('Invoice not found.', 404)
    const profile = await profileFor(admin, invoice.profile_id)
    const payment = await paymentForInvoice(env, invoice)
    return {
      model: portalInvoiceRowToModel(invoice, profile, { payment }),
      ownerId: String(invoice.profile_id || '')
    }
  }

  if (type === 'receipt') {
    const { data: offer } = await admin.from('portal_price_offers').select('*').eq('id', docId).maybeSingle()
    if (offer && String(offer.status || '').toLowerCase() === 'paid') {
      const profile = await profileFor(admin, offer.owner_id)
      return { model: priceOfferReceiptToModel(offer, profile), ownerId: String(offer.owner_id || '') }
    }

    const { data: booking } = await admin
      .from('transfer_bookings')
      .select(
        'id, client_user_id, client_email, pickup_label, dropoff_label, scheduled_at, admin_price_eur, deposit_percent, payment_status, payment_source, package_build_id, enquiry_reference_id'
      )
      .eq('id', docId)
      .maybeSingle()
    if (!booking) throwStatus('Receipt not found.', 404)
    const pay = String(booking.payment_status || '').toLowerCase()
    if (!['deposit', 'paid'].includes(pay)) {
      throwStatus('No payment receipt for this booking yet.', 404)
    }
    let ownerId = booking.client_user_id ? String(booking.client_user_id) : ''
    let profile = ownerId ? await profileFor(admin, ownerId) : null
    if (!profile && booking.client_email) {
      const { data: prof } = await admin
        .from('profiles')
        .select('id, full_name, email, phone, account_reference_id')
        .ilike('email', String(booking.client_email).trim())
        .maybeSingle()
      profile = prof
      ownerId = prof?.id ? String(prof.id) : ownerId
    }
    const tripRows = await loadPaymentTripRows(admin, booking)
    const receiptType = pay === 'paid' ? 'paid_in_full' : 'deposit'
    const gross = Number(booking.admin_price_eur) || 0
    const pct = Math.min(100, Math.max(0, Number(booking.deposit_percent) || 20))
    const amountEur = receiptType === 'deposit' ? (gross * pct) / 100 : gross
    return {
      model: transferReceiptToModel(booking, profile, { tripRows, amountEur, receiptType }),
      ownerId
    }
  }

  if (type === 'quote') {
    const { data: row } = await admin.from('desk_quotes').select('*').eq('id', docId).maybeSingle()
    if (row) {
      const profile = await profileFor(admin, row.profile_id)
      const payment =
        String(row.kind) === 'invoice' && String(row.status).toLowerCase() !== 'paid'
          ? paymentBlockFromSettings(await loadSitePaymentForEmail(env), {
              paymentReference: row.reference_code,
              amountDueEur: (Number(row.amount_cents) || 0) / 100
            })
          : null
      return {
        model: deskQuoteToModel(row, profile, { payment }),
        ownerId: String(row.profile_id || profile?.id || '')
      }
    }
    const { data: doc } = await admin.from('client_enquiry_documents').select('*').eq('id', docId).maybeSingle()
    if (!doc) throwStatus('Quote not found.', 404)
    const { data: profByEmail } = await admin
      .from('profiles')
      .select('id, full_name, email, phone, account_reference_id')
      .ilike('email', String(doc.customer_email || '').trim())
      .maybeSingle()
    const profile = profByEmail
    const model = deskQuoteToModel(
      {
        id: doc.id,
        kind: doc.document_type === 'invoice' ? 'invoice' : 'quote',
        profile_id: profByEmail?.id,
        reference_code: doc.reference,
        title: doc.document_title,
        summary: doc.notes || doc.message,
        amount_cents: Math.round((Number(doc.total) || 0) * 100),
        customer_name: doc.customer_name,
        customer_email: doc.customer_email,
        customer_phone: doc.customer_phone,
        trip_details: doc.sections,
        status: doc.status,
        created_at: doc.created_at
      },
      profile,
      {}
    )
    return { model, ownerId: String(profByEmail?.id || '') }
  }

  if (type === 'refund') {
    const { data: offer } = await admin.from('portal_price_offers').select('*').eq('id', docId).maybeSingle()
    if (offer && String(offer.status || '').toLowerCase() === 'refunded') {
      const profile = await profileFor(admin, offer.owner_id)
      return { model: priceOfferRefundToModel(offer, profile), ownerId: String(offer.owner_id || '') }
    }

    const { data: booking } = await admin
      .from('transfer_bookings')
      .select(
        'id, client_user_id, client_email, pickup_label, dropoff_label, transfer_refund_total_eur, transfer_refund_status, enquiry_reference_id'
      )
      .eq('id', docId)
      .maybeSingle()
    if (!booking || String(booking.transfer_refund_status || 'none') === 'none') {
      throwStatus('Refund not found.', 404)
    }
    const profile = await profileFor(admin, booking.client_user_id)
    return {
      model: transferRefundToModel(booking, profile),
      ownerId: String(booking.client_user_id || '')
    }
  }

  if (type === 'itinerary') {
    const selectEnquiry = async (column, value) => {
      const { data } = await admin
        .from('enquiries')
        .select('id, reference_id, full_name, email, form_payload, created_at')
        .eq(column, value)
        .order('created_at', { ascending: false })
        .limit(1)
      return Array.isArray(data) ? data[0] ?? null : data
    }

    let enquiry = await selectEnquiry('id', docId)
    if (!enquiry) {
      enquiry = await selectEnquiry('reference_id', docId)
    }
    if (!enquiry) throwStatus('Itinerary not found.', 404)

    const { data: invOwner } = await admin
      .from('portal_invoices')
      .select('profile_id')
      .eq('enquiry_id', enquiry.id)
      .limit(1)
      .maybeSingle()
    let ownerId = invOwner?.profile_id ? String(invOwner.profile_id) : ''
    if (!ownerId) {
      const { data: prof } = await admin
        .from('profiles')
        .select('id')
        .ilike('email', String(enquiry.email || '').trim())
        .maybeSingle()
      ownerId = prof?.id ? String(prof.id) : ''
    }
    const profile = ownerId ? await profileFor(admin, ownerId) : null
    return {
      model: enquiryItineraryToModel(enquiry, profile),
      ownerId
    }
  }

  throwStatus('Unsupported document type.', 400)
}

const qrDataUrlFromModel = async (model) => {
  if (!model.qrPassPayload) return null
  const bytes = await buildDriverPassQrPngBytes(model.qrPassPayload)
  if (!bytes) return null
  return `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`
}

/**
 * @param {import('http').IncomingMessage} req
 * @param {NodeJS.ProcessEnv} env
 * @param {{ authHeader?: string }} meta
 */
export const handlePortalDocumentView = async (req, env = process.env, meta = {}) => {
  const auth = await requireUserFromBearer(meta.authHeader, env)
  if (!auth.ok) throwStatus(auth.message, auth.statusCode)

  const host = String(req.headers?.['x-forwarded-host'] || req.headers?.host || 'localhost').split(',')[0]?.trim()
  const protoRaw = String(req.headers?.['x-forwarded-proto'] || 'https').split(',')[0]?.trim()
  const safeProto = protoRaw === 'http' || protoRaw === 'https' ? protoRaw : 'https'
  const urlPath = typeof req.url === 'string' ? req.url : '/'
  const u = new URL(urlPath, `${safeProto}://${host}`)

  const docType = u.searchParams.get('docType')?.trim() || u.searchParams.get('type')?.trim() || ''
  const id = u.searchParams.get('id')?.trim() || ''
  const format = (u.searchParams.get('format') || 'json').trim().toLowerCase()
  const embed = u.searchParams.get('embed') === '1'

  const admin = getAdmin(env)
  const { model, ownerId } = await resolvePortalDocumentModel(admin, docType, id, env)
  assertCanView(auth, ownerId)

  const qrDataUrl = await qrDataUrlFromModel(model)

  if (format === 'pdf') {
    const { filename, bytes } = await buildGsolPortalDocumentPdf(model)
    return { kind: 'pdf', filename, bytes }
  }

  if (format === 'html' || embed) {
    const html = buildGsolPortalDocumentBodyHtml(model, { qrDataUrl })
    return { kind: 'html', html, title: model.title, filename: model.filename }
  }

  const origin = getGsolSiteUrl().replace(/\/+$/, '')
  const audience = auth.role === 'admin' ? 'admin' : 'dashboard'
  const pdfHref = `/api/portal-document-view?docType=${encodeURIComponent(docType)}&id=${encodeURIComponent(id)}&format=pdf`
  const fullHtml = buildGsolPortalDocumentHtml(model, {
    qrDataUrl,
    toolbar: {
      backHref: auth.role === 'admin' ? `${origin}/dashboard/admin/legacy` : `${origin}/dashboard`,
      pdfHref,
      title: model.title
    }
  })

  return {
    kind: 'json',
    ok: true,
    docType,
    id,
    title: model.title,
    filename: model.filename,
    html: embed ? buildGsolPortalDocumentBodyHtml(model, { qrDataUrl }) : fullHtml,
    bodyHtml: buildGsolPortalDocumentBodyHtml(model, { qrDataUrl }),
    pdfUrl: pdfHref,
    audience
  }
}