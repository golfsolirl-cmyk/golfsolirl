import { createClient } from '@supabase/supabase-js'
import { requireAdminFromBearer } from './auth-verify-admin.mjs'
import { handleSendClientPortalEmail } from './client-portal-email-service.mjs'
import { buildPortalInvoicePdfBytes } from './portal-invoice-pdf.mjs'
import { loadSitePaymentForEmail, paymentBlockFromSettings } from './load-site-payment-for-email.mjs'
import { formatIbanGroupsOf4 } from '../shared/format-iban.mjs'

const throwStatus = (message, statusCode) => {
  const err = new Error(message)
  err.statusCode = statusCode
  throw err
}

const getSiteOrigin = (env) => {
  const site = env.SITE_URL?.trim()
  if (site) {
    try {
      return new URL(site.startsWith('http') ? site : `https://${site}`).origin
    } catch {
      /* continue */
    }
  }
  const vercel = env.VERCEL_URL?.trim()
  if (vercel) {
    const host = vercel.replace(/^https?:\/\//, '')
    return `https://${host}`
  }
  return 'http://localhost:5173'
}

const fmtEur = (n) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(
    Number(n) || 0
  )

/**
 * Admin: price an enquiry → portal invoice row + branded email with invoice PDF + Monzo how-to-pay.
 * Stripe Checkout is intentionally not created for customers (bank transfer only).
 */
export const handlePortalInvoiceSend = async (body, env = process.env, meta = {}) => {
  const auth = await requireAdminFromBearer(meta.authHeader, env)
  if (!auth.ok) {
    throwStatus(auth.message, auth.statusCode)
  }

  const url = env.SUPABASE_URL?.trim()
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !serviceKey) {
    throwStatus('Supabase is not configured on the server.', 500)
  }

  const enquiryId = typeof body?.enquiryId === 'string' ? body.enquiryId.trim() : ''
  const amountRaw = body?.amountEur
  const amountEur = typeof amountRaw === 'number' ? amountRaw : typeof amountRaw === 'string' ? Number(amountRaw) : NaN
  if (!enquiryId) {
    throwStatus('enquiryId is required.', 400)
  }
  if (!Number.isFinite(amountEur) || amountEur < 0.5) {
    throwStatus('amountEur must be at least €0.50.', 400)
  }

  const amountCents = Math.round(amountEur * 100)
  if (amountCents < 50) {
    throwStatus('amountEur must be at least €0.50.', 400)
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  })

  const { data: enquiry, error: enqErr } = await supabase
    .from('enquiries')
    .select('id, reference_id, email, full_name')
    .eq('id', enquiryId)
    .maybeSingle()

  if (enqErr || !enquiry?.email?.trim()) {
    throwStatus(enqErr?.message ?? 'Enquiry not found.', 404)
  }

  const enquiryEmail = enquiry.email.trim().toLowerCase()
  const referenceId = typeof enquiry.reference_id === 'string' ? enquiry.reference_id.trim() : ''
  const fullName = typeof enquiry.full_name === 'string' ? enquiry.full_name.trim() : ''

  const { data: clientProfile, error: profErr } = await supabase
    .from('profiles')
    .select('id, email, account_reference_id, full_name')
    .ilike('email', enquiryEmail)
    .maybeSingle()

  if (profErr || !clientProfile?.id) {
    throwStatus(
      'No portal profile exists for this enquiry email. Create the client under Admin → portal clients first, then they must sign in once.',
      400
    )
  }

  const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
  const accountRef =
    typeof clientProfile.account_reference_id === 'string' && clientProfile.account_reference_id.trim()
      ? clientProfile.account_reference_id.trim()
      : `GSOL-${clientProfile.id.slice(0, 8).toUpperCase()}`

  const issuedAtIso = new Date().toISOString()

  const { data: inserted, error: insErr } = await supabase
    .from('portal_invoices')
    .insert({
      profile_id: clientProfile.id,
      enquiry_id: enquiry.id,
      enquiry_reference_id: referenceId || enquiry.id.slice(0, 12),
      amount_cents: amountCents,
      currency: 'eur',
      status: 'sent',
      invoice_number: invoiceNumber,
      sent_by: auth.user.id
    })
    .select('id')
    .single()

  if (insErr || !inserted?.id) {
    throwStatus(insErr?.message ?? 'Could not create invoice record.', 500)
  }

  const invoiceRowId = inserted.id
  const origin = getSiteOrigin(env)
  const dashboardUrl = `${origin}/dashboard`

  const pdfBytes = await buildPortalInvoicePdfBytes({
    invoiceNumber,
    enquiryReferenceId: referenceId || enquiry.id.slice(0, 12),
    accountReferenceDisplay: accountRef,
    clientName: fullName || (typeof clientProfile.full_name === 'string' ? clientProfile.full_name.trim() : '') || 'Client',
    clientEmail: enquiryEmail,
    amountCents,
    issuedAtIso
  })

  const filename = `golf-sol-invoice-${invoiceNumber.replace(/[^\w.-]+/g, '-')}.pdf`
  const contentBase64 = Buffer.from(pdfBytes).toString('base64')

  const payRef = referenceId || invoiceNumber
  const bank = await loadSitePaymentForEmail(env)
  const pay = paymentBlockFromSettings(bank, { paymentReference: payRef, amountDueEur: amountEur })
  const ibanLine = pay ? formatIbanGroupsOf4(pay.ibanDisplay || pay.iban) : null

  const monzoLines = pay
    ? [
        'How to pay — Monzo bank transfer (Ireland):',
        `Account name: ${pay.accountName}`,
        `Bank: ${pay.bankName}`,
        `IBAN: ${ibanLine}`,
        `BIC: ${pay.bic}`,
        `Payment reference (use exactly): ${payRef}`,
        `Amount: ${fmtEur(amountEur)}`
      ]
    : [
        'How to pay: open your client dashboard for Monzo bank details, or WhatsApp the desk quoting your reference.',
        `Payment reference: ${payRef}`,
        `Amount: ${fmtEur(amountEur)}`
      ]

  const subject = `Your trip invoice — ${referenceId || invoiceNumber}`
  const message = [
    `We have prepared your trip invoice (${invoiceNumber}) for ${fmtEur(amountEur)}.`,
    '',
    `Your account reference on file: ${accountRef}.`,
    '',
    ...monzoLines,
    '',
    `Sign in to your client dashboard to review your itinerary and tap How to pay / I’ve paid: ${dashboardUrl}`,
    '',
    'Golf Sol does not take card payments on the portal — bank transfer only.'
  ].join('\n')

  const emailResult = await handleSendClientPortalEmail(
    {
      clientEmail: enquiryEmail,
      subject,
      message,
      attachments: [{ filename, contentBase64, contentType: 'application/pdf' }]
    },
    env,
    meta
  )

  try {
    const { upsertPriceOfferFromSend } = await import('./price-offer-service.mjs')
    const ownerId = String(clientProfile.id || '').trim()
    if (ownerId && invoiceRowId && amountEur >= 0.5) {
      await upsertPriceOfferFromSend(supabase, {
        kind: 'portal_invoice',
        sourceId: invoiceRowId,
        ownerId,
        title: `Trip invoice ${invoiceNumber}`,
        summary: referenceId || invoiceNumber,
        amountEur,
        paymentReference: payRef
      })
    }
  } catch (e) {
    console.warn('[portal-invoice-send] price offer upsert', e instanceof Error ? e.message : e)
  }

  return {
    ok: true,
    invoiceId: invoiceRowId,
    invoiceNumber,
    checkoutUrl: null,
    payUrl: dashboardUrl,
    email: emailResult
  }
}
