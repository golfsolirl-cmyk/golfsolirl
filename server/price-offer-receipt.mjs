/**
 * Issue / resend a proper payment receipt for a portal_price_offers row.
 * PDF uses the unified Golf Sol master template; email is branded + idempotent.
 */
import { Resend } from 'resend'
import { GSOL_BUSINESS } from '../shared/business-details.mjs'
import { PRICE_OFFER_KIND_LABELS } from '../shared/price-offer.mjs'
import { emailFonts, escapeHtml, gs } from './branded-email-shell.mjs'
import {
  buildCaptainContactBlockHtml,
  captainEmailHeroOpts
} from './email-captain-theme.mjs'
import { buildGsolTransactionalEmail, finalizeGsolEmailHtml, getGsolSiteUrl } from './email-layout.mjs'
import { buildGsolMasterDocumentPdf } from './gsol-master-document-pdf.mjs'

const BUCKET = 'client-portal-pdfs'

const pad2 = (n) => String(n).padStart(2, '0')

/** Irish calendar date DD/MM/YYYY from ISO or Date. */
const formatDateDdMmYyyy = (input) => {
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return String(input || '')
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`
}

const fmtEur = (n) =>
  new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(n) || 0)

const firstNameOf = (fullName, email) => {
  const t = String(fullName || '').trim()
  if (t) return t.split(/\s+/)[0]
  return String(email || '').split('@')[0]?.trim() || 'there'
}

/**
 * Allocate GSOL-RCPT-###### once. Returns existing number if already set.
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 * @param {Record<string, unknown>} offer
 */
export const ensureReceiptNumber = async (admin, offer) => {
  const existing = String(offer.receipt_number || '').trim()
  if (existing) return existing

  const { data: seqRows, error: seqErr } = await admin.rpc('nextval_portal_price_offer_receipt_seq').maybeSingle?.()
  // Prefer raw SQL via rpc if available; fallback to select nextval.
  let n = null
  if (!seqErr && seqRows != null) {
    n = typeof seqRows === 'object' && seqRows !== null && 'nextval_portal_price_offer_receipt_seq' in seqRows
      ? Number(seqRows.nextval_portal_price_offer_receipt_seq)
      : Number(seqRows)
  }
  if (!Number.isFinite(n)) {
    const { data: raw, error } = await admin
      .from('portal_price_offers')
      .select('id')
      .eq('id', offer.id)
      .limit(1)
    void raw
    void error
    // Direct nextval via postgres REST is unavailable; use a deterministic reference-based id as fallback
    // when sequence RPC is not installed yet, then still unique via DB unique index.
    const ref = String(offer.payment_reference || offer.id || '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(-8)
      .toUpperCase()
    const stamp = String(Date.now()).slice(-6)
    return `GSOL-RCPT-${ref || stamp}`
  }
  return `GSOL-RCPT-${String(Math.trunc(n)).padStart(6, '0')}`
}

/**
 * Allocate via SQL nextval (migration installs the sequence).
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 */
export const allocateSequentialReceiptNumber = async (admin) => {
  const { data, error } = await admin.rpc('allocate_portal_price_offer_receipt_number')
  if (!error && data) {
    return String(data)
  }
  // Fallback if RPC not applied yet — still unique enough for degrade mode.
  const stamp = `${Date.now()}`.slice(-10)
  return `GSOL-RCPT-${stamp}`
}

/**
 * Build receipt PDF bytes using the master template.
 */
export const buildPriceOfferReceiptPdf = async ({ offer, profile, receiptNumber }) => {
  const paidIso = offer.paid_at || new Date().toISOString()
  const paidLabel = formatDateDdMmYyyy(paidIso)
  const amount = fmtEur(offer.accepted_amount_eur ?? offer.amount_eur)
  const method = String(offer.payment_method || 'Bank transfer (Monzo)').trim() || 'Bank transfer (Monzo)'
  const item = String(offer.title || PRICE_OFFER_KIND_LABELS[offer.kind] || 'Golf Sol Ireland').trim()
  const companyBlock = [
    GSOL_BUSINESS.legalName,
    ...GSOL_BUSINESS.addressLines,
    `Co. ${GSOL_BUSINESS.companyRegistrationNumber}`,
    GSOL_BUSINESS.email
  ].join('\n')

  return buildGsolMasterDocumentPdf({
    kind: 'payment_receipt',
    title: 'Payment receipt',
    subtitle: receiptNumber,
    reference: receiptNumber,
    dateLabel: paidLabel,
    customerName: String(profile?.full_name || '').trim() || 'Guest',
    customerEmail: String(profile?.email || '').trim(),
    customerPhone: String(profile?.phone || '').trim(),
    accountRef: String(profile?.account_reference_id || offer.payment_reference || '').trim() || undefined,
    rows: [
      { label: 'Receipt number', value: receiptNumber },
      { label: 'Item', value: item },
      ...(String(offer.summary || '').trim()
        ? [{ label: 'Description', value: String(offer.summary).trim().slice(0, 400) }]
        : []),
      { label: 'Date paid', value: paidLabel },
      { label: 'Payment method', value: method },
      {
        label: 'Issued by',
        value: companyBlock
      }
    ],
    amountLabel: 'Amount paid (EUR)',
    amountValue: amount,
    notes: 'Thank you. This receipt confirms payment received by Golf Sol Ireland.',
    filename: `golf-sol-receipt-${receiptNumber.toLowerCase()}.pdf`
  })
}

/**
 * Branded receipt email body (includes company block).
 */
export const buildPriceOfferReceiptEmail = ({ offer, profile, receiptNumber }) => {
  const first = firstNameOf(profile?.full_name, profile?.email)
  const amount = fmtEur(offer.accepted_amount_eur ?? offer.amount_eur)
  const paidLabel = formatDateDdMmYyyy(offer.paid_at || new Date())
  const method = String(offer.payment_method || 'Bank transfer (Monzo)').trim()
  const item = String(offer.title || PRICE_OFFER_KIND_LABELS[offer.kind] || 'Golf Sol Ireland').trim()
  const subject = `${first}, your Golf Sol Ireland receipt ${receiptNumber}`
  const companyLines = [
    GSOL_BUSINESS.legalName,
    GSOL_BUSINESS.addressOneLine,
    `Co. ${GSOL_BUSINESS.companyRegistrationNumber}`,
    GSOL_BUSINESS.email
  ]
  const html = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: `Receipt ${receiptNumber} · ${amount} paid.`,
    heroKicker: 'Receipt',
    heroTitle: `${first}, payment receipt`,
    heroLead: `Thank you — here is your receipt for ${amount}. A PDF copy is attached and available in your portal.`,
    rows: [
      ['Receipt number', receiptNumber],
      ['Customer', String(profile?.full_name || '').trim() || 'Guest'],
      ['Item', item],
      ...(String(offer.summary || '').trim()
        ? [['Description', String(offer.summary).trim().slice(0, 400)]]
        : []),
      ['Amount', amount],
      ['Date paid', paidLabel],
      ['Payment method', method],
      ['Golf Sol Ireland', companyLines.join(' · ')]
    ],
    cta: { href: `${getGsolSiteUrl()}/dashboard#price-offers`, label: 'Open your portal' },
    bodyHtml: `<p style="margin:0 0 12px;font-family:${emailFonts.sans};font-size:14px;line-height:1.7;color:${gs.text};">${escapeHtml(companyLines.join('<br/>')).replace(/&lt;br\/&gt;/g, '<br/>')}</p>${buildCaptainContactBlockHtml()}`,
    ...captainEmailHeroOpts()
  })
  return { subject, html }
}

/**
 * Create/update PDF in storage + portal_client_documents, email once (or force resend).
 * @param {{ forceResend?: boolean }} [opts]
 */
export const issuePriceOfferReceipt = async (admin, env, offer, profile, opts = {}) => {
  const forceResend = Boolean(opts.forceResend)
  let receiptNumber = String(offer.receipt_number || '').trim()
  if (!receiptNumber) {
    receiptNumber = await allocateSequentialReceiptNumber(admin)
  }

  const pdf = await buildPriceOfferReceiptPdf({ offer, profile, receiptNumber })
  const storagePath =
    String(offer.receipt_pdf_storage_path || '').trim() ||
    `${offer.owner_id}/price-offers/${offer.id}/${pdf.filename}`

  const { error: upErr } = await admin.storage.from(BUCKET).upload(storagePath, pdf.bytes, {
    contentType: 'application/pdf',
    upsert: true
  })
  if (upErr) {
    console.error('[price-offer-receipt] storage', upErr.message)
    return { ok: false, reason: 'storage', message: upErr.message, receiptNumber }
  }

  let docId = offer.receipt_portal_document_id || null
  if (docId) {
    await admin
      .from('portal_client_documents')
      .update({
        title: `Receipt ${receiptNumber}`,
        document_kind: 'receipt',
        storage_path: storagePath,
        source_label: 'Price offer receipt'
      })
      .eq('id', docId)
  } else {
    const { data: doc, error: docErr } = await admin
      .from('portal_client_documents')
      .insert({
        owner_id: offer.owner_id,
        title: `Receipt ${receiptNumber}`,
        document_kind: 'receipt',
        storage_path: storagePath,
        source_label: 'Price offer receipt'
      })
      .select('id')
      .single()
    if (docErr) {
      console.error('[price-offer-receipt] portal doc', docErr.message)
    } else {
      docId = doc?.id ?? null
    }
  }

  const alreadySent = Boolean(offer.receipt_sent_at)
  const shouldEmail = forceResend || !alreadySent
  let emailed = { sent: false, reason: 'skipped_already_sent' }

  if (shouldEmail) {
    const to = String(profile?.email || '').trim()
    const mail = buildPriceOfferReceiptEmail({ offer, profile, receiptNumber })
    const key = env.RESEND_API_KEY?.trim()
    const from = env.RESEND_FROM_EMAIL?.trim()
    if (!key || !from || !to) {
      emailed = { sent: false, reason: 'email_not_configured' }
    } else {
      const resend = new Resend(key)
      const { error } = await resend.emails.send({
        from,
        to,
        subject: mail.subject,
        html: finalizeGsolEmailHtml(mail.html),
        attachments: [
          {
            filename: pdf.filename,
            content: Buffer.from(pdf.bytes).toString('base64'),
            contentType: 'application/pdf'
          }
        ]
      })
      if (error) {
        console.error('[price-offer-receipt] resend', error.message)
        emailed = { sent: false, reason: error.message }
      } else {
        emailed = { sent: true }
      }
    }
  }

  const now = new Date().toISOString()
  const patch = {
    receipt_number: receiptNumber,
    receipt_pdf_storage_path: storagePath,
    receipt_portal_document_id: docId,
    updated_at: now
  }
  if (emailed.sent && (!alreadySent || forceResend)) {
    if (!alreadySent) patch.receipt_sent_at = now
  } else if (emailed.sent && !offer.receipt_sent_at) {
    patch.receipt_sent_at = now
  }
  if (!offer.receipt_sent_at && emailed.sent) {
    patch.receipt_sent_at = now
  }

  const { data: updated, error: upRowErr } = await admin
    .from('portal_price_offers')
    .update(patch)
    .eq('id', offer.id)
    .select('*')
    .single()
  if (upRowErr) {
    console.error('[price-offer-receipt] update', upRowErr.message)
  }

  return {
    ok: true,
    receiptNumber,
    storagePath,
    portalDocumentId: docId,
    emailed,
    resent: forceResend,
    offer: updated || { ...offer, ...patch }
  }
}

const refundReceiptNumberFor = (offer) => {
  const existing = String(offer.refund_receipt_number || '').trim()
  if (existing) return existing
  const orig = String(offer.receipt_number || '').trim()
  if (orig) return `${orig}-RF`
  const ref = String(offer.payment_reference || offer.id || '')
    .replace(/[^a-zA-Z0-9-]/g, '')
    .slice(0, 24)
  return ref ? `GSOL-RF-${ref}` : `GSOL-RF-${String(Date.now()).slice(-10)}`
}

/**
 * Build refund confirmation PDF (references original payment receipt).
 */
export const buildPriceOfferRefundReceiptPdf = async ({
  offer,
  profile,
  refundReceiptNumber,
  originalReceiptNumber
}) => {
  const refundedIso = offer.refunded_at || new Date().toISOString()
  const refundedLabel = formatDateDdMmYyyy(refundedIso)
  const amount = fmtEur(offer.accepted_amount_eur ?? offer.amount_eur)
  const item = String(offer.title || PRICE_OFFER_KIND_LABELS[offer.kind] || 'Golf Sol Ireland').trim()
  const companyBlock = [
    GSOL_BUSINESS.legalName,
    ...GSOL_BUSINESS.addressLines,
    `Co. ${GSOL_BUSINESS.companyRegistrationNumber}`,
    GSOL_BUSINESS.email
  ].join('\n')

  return buildGsolMasterDocumentPdf({
    kind: 'payment_receipt',
    title: 'Refund receipt',
    subtitle: refundReceiptNumber,
    reference: refundReceiptNumber,
    dateLabel: refundedLabel,
    customerName: String(profile?.full_name || '').trim() || 'Guest',
    customerEmail: String(profile?.email || '').trim(),
    customerPhone: String(profile?.phone || '').trim(),
    accountRef: String(profile?.account_reference_id || offer.payment_reference || '').trim() || undefined,
    rows: [
      { label: 'Refund receipt number', value: refundReceiptNumber },
      ...(originalReceiptNumber
        ? [{ label: 'Original receipt', value: originalReceiptNumber }]
        : []),
      { label: 'Item', value: item },
      ...(String(offer.summary || '').trim()
        ? [{ label: 'Description', value: String(offer.summary).trim().slice(0, 400) }]
        : []),
      ...(String(offer.refund_note || '').trim()
        ? [{ label: 'Note', value: String(offer.refund_note).trim().slice(0, 400) }]
        : []),
      { label: 'Refund date', value: refundedLabel },
      {
        label: 'Issued by',
        value: companyBlock
      }
    ],
    amountLabel: 'Amount refunded (EUR)',
    amountValue: amount,
    notes: 'This confirms a full refund for the payment shown above.',
    filename: `golf-sol-refund-${refundReceiptNumber.toLowerCase().replace(/[^a-z0-9.-]+/g, '-')}.pdf`
  })
}

/**
 * Branded refund email — full refund on the way, no delivery timelines.
 */
export const buildPriceOfferRefundReceiptEmail = ({
  offer,
  profile,
  refundReceiptNumber,
  originalReceiptNumber
}) => {
  const first = firstNameOf(profile?.full_name, profile?.email)
  const amount = fmtEur(offer.accepted_amount_eur ?? offer.amount_eur)
  const item = String(offer.title || PRICE_OFFER_KIND_LABELS[offer.kind] || 'Golf Sol Ireland').trim()
  const subject = `${first}, your Golf Sol Ireland refund ${refundReceiptNumber}`
  const html = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: `Full refund ${amount} for ${item}.`,
    heroKicker: 'Refund',
    heroTitle: `${first}, refund receipt`,
    heroLead: `We issued a full refund of ${amount} for ${escapeHtml(item)}. A full refund is on its way.`,
    rows: [
      ['Refund receipt', refundReceiptNumber],
      ...(originalReceiptNumber ? [['Original receipt', originalReceiptNumber]] : []),
      ['Item', item],
      ['Amount', amount]
    ],
    cta: { href: `${getGsolSiteUrl()}/dashboard#price-offers`, label: 'Open your portal' },
    bodyHtml: `<p style="margin:0 0 12px;font-family:${emailFonts.sans};font-size:15px;line-height:1.7;color:${gs.text};">A PDF copy is attached and saved in your portal.</p>${buildCaptainContactBlockHtml()}`,
    ...captainEmailHeroOpts()
  })
  return { subject, html }
}

/**
 * Create/update refund PDF in storage, portal documents, and email (idempotent / force resend).
 * @param {{ forceResend?: boolean }} [opts]
 */
export const issuePriceOfferRefundReceipt = async (admin, env, offer, profile, opts = {}) => {
  const forceResend = Boolean(opts.forceResend)
  const refundReceiptNumber = refundReceiptNumberFor(offer)
  const originalReceiptNumber = String(offer.receipt_number || '').trim()

  const pdf = await buildPriceOfferRefundReceiptPdf({
    offer,
    profile,
    refundReceiptNumber,
    originalReceiptNumber
  })
  const storagePath =
    String(offer.refund_receipt_pdf_storage_path || '').trim() ||
    `${offer.owner_id}/price-offers/${offer.id}/${pdf.filename}`

  const { error: upErr } = await admin.storage.from(BUCKET).upload(storagePath, pdf.bytes, {
    contentType: 'application/pdf',
    upsert: true
  })
  if (upErr) {
    console.error('[price-offer-refund-receipt] storage', upErr.message)
    return { ok: false, reason: 'storage', message: upErr.message, refundReceiptNumber }
  }

  let docId = offer.refund_receipt_portal_document_id || null
  if (docId) {
    await admin
      .from('portal_client_documents')
      .update({
        title: `Refund ${refundReceiptNumber}`,
        document_kind: 'receipt',
        storage_path: storagePath,
        source_label: 'Price offer refund receipt'
      })
      .eq('id', docId)
  } else {
    const { data: doc, error: docErr } = await admin
      .from('portal_client_documents')
      .insert({
        owner_id: offer.owner_id,
        title: `Refund ${refundReceiptNumber}`,
        document_kind: 'receipt',
        storage_path: storagePath,
        source_label: 'Price offer refund receipt'
      })
      .select('id')
      .single()
    if (docErr) {
      console.error('[price-offer-refund-receipt] portal doc', docErr.message)
    } else {
      docId = doc?.id ?? null
    }
  }

  const alreadySent = Boolean(offer.refund_receipt_sent_at)
  const shouldEmail = forceResend || !alreadySent
  let emailed = { sent: false, reason: 'skipped_already_sent' }

  if (shouldEmail) {
    const to = String(profile?.email || '').trim()
    const mail = buildPriceOfferRefundReceiptEmail({
      offer,
      profile,
      refundReceiptNumber,
      originalReceiptNumber
    })
    const key = env.RESEND_API_KEY?.trim()
    const from = env.RESEND_FROM_EMAIL?.trim()
    if (!key || !from || !to) {
      emailed = { sent: false, reason: 'email_not_configured' }
    } else {
      const resend = new Resend(key)
      const { error } = await resend.emails.send({
        from,
        to,
        subject: mail.subject,
        html: finalizeGsolEmailHtml(mail.html),
        attachments: [
          {
            filename: pdf.filename,
            content: Buffer.from(pdf.bytes).toString('base64'),
            contentType: 'application/pdf'
          }
        ]
      })
      if (error) {
        console.error('[price-offer-refund-receipt] resend', error.message)
        emailed = { sent: false, reason: error.message }
      } else {
        emailed = { sent: true }
      }
    }
  }

  const now = new Date().toISOString()
  const patch = {
    refund_receipt_number: refundReceiptNumber,
    refund_receipt_pdf_storage_path: storagePath,
    refund_receipt_portal_document_id: docId,
    updated_at: now
  }
  if (emailed.sent && (!alreadySent || forceResend)) {
    if (!alreadySent) patch.refund_receipt_sent_at = now
  } else if (emailed.sent && !offer.refund_receipt_sent_at) {
    patch.refund_receipt_sent_at = now
  }

  const { data: updated, error: upRowErr } = await admin
    .from('portal_price_offers')
    .update(patch)
    .eq('id', offer.id)
    .select('*')
    .single()
  if (upRowErr) {
    console.error('[price-offer-refund-receipt] update', upRowErr.message)
  }

  return {
    ok: true,
    refundReceiptNumber,
    storagePath,
    portalDocumentId: docId,
    emailed,
    resent: forceResend,
    offer: updated || { ...offer, ...patch }
  }
}
