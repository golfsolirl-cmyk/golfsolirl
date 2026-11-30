/**
 * Normalized portal document view models (HTML + PDF share one shape).
 */
import { GSOL_BUSINESS } from '../shared/business-details.mjs'
import { extractItineraryDayRows } from '../shared/itinerary-builder-days.mjs'
import { encodeTransferPaymentPass } from '../shared/transfer-payment-pass.mjs'

const fmtEur = (cents) =>
  new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format((Number(cents) || 0) / 100)

const fmtEurFromNumber = (n) =>
  new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(n) || 0)

/** @param {string} text */
export const stripStripeAndCardProcessorCopy = (text) => {
  const raw = String(text ?? '')
  if (!raw.trim()) return ''
  return raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line && !/stripe|paymentintent|checkout session|card payment/i.test(line))
    .join('\n\n')
    .trim()
}

/**
 * @param {{
 *   docType: string
 *   ownerId: string
 *   kicker: string
 *   title: string
 *   lead?: string
 *   subtitle?: string
 *   reference: string
 *   dateLabel?: string
 *   rows?: { label: string, value: string }[]
 *   amountLabel?: string
 *   amountValue?: string
 *   notes?: string
 *   showPayment?: boolean
 *   payment?: object | null
 *   pdfKind?: string
 *   filename?: string
 *   qrPassPayload?: string | null
 *   qrCaption?: string | null
 * }} fields
 */
export const buildPortalDocumentModel = (fields) => ({
  docType: String(fields.docType || 'document'),
  ownerId: String(fields.ownerId || ''),
  kicker: String(fields.kicker || 'Document'),
  title: String(fields.title || 'Golf Sol Ireland'),
  lead: String(fields.lead || '').trim(),
  subtitle: String(fields.subtitle || '').trim(),
  reference: String(fields.reference || '').trim(),
  dateLabel: String(fields.dateLabel || '').trim(),
  rows: Array.isArray(fields.rows)
    ? fields.rows
        .filter((r) => r?.label && String(r.value ?? '').trim())
        .map((r) => ({
          label: String(r.label),
          value: stripStripeAndCardProcessorCopy(String(r.value))
        }))
    : [],
  amountLabel: String(fields.amountLabel || '').trim(),
  amountValue: String(fields.amountValue || '').trim(),
  notes: stripStripeAndCardProcessorCopy(fields.notes),
  showPayment: Boolean(fields.showPayment),
  payment: fields.payment ?? null,
  pdfKind: String(fields.pdfKind || 'invoice'),
  filename: String(fields.filename || 'golfsol-document.pdf'),
  qrPassPayload: fields.qrPassPayload ? String(fields.qrPassPayload) : null,
  qrCaption: fields.qrCaption ? String(fields.qrCaption) : null
})

/**
 * @param {Record<string, unknown>} invoice
 * @param {Record<string, unknown> | null} profile
 * @param {{ payment?: object | null }} [opts]
 */
export const portalInvoiceRowToModel = (invoice, profile, opts = {}) => {
  const paid = String(invoice.status || '').toLowerCase() === 'paid'
  const issued = new Date(invoice.created_at || Date.now()).toLocaleString('en-IE', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
  const accountRef =
    String(profile?.account_reference_id || '').trim() || String(invoice.enquiry_reference_id || '')
  return buildPortalDocumentModel({
    docType: 'invoice',
    ownerId: String(invoice.profile_id || profile?.id || ''),
    kicker: 'Invoice',
    title: paid ? 'Trip invoice — paid' : 'Trip invoice',
    lead: paid
      ? 'Thank you — this invoice is marked paid on your trip desk.'
      : 'Amount due for your Golf Sol Ireland trip. Pay by Monzo bank transfer using your reference.',
    subtitle: String(invoice.invoice_number || ''),
    reference: String(invoice.invoice_number || invoice.id),
    dateLabel: issued,
    pdfKind: 'invoice',
    rows: [
      { label: 'Prepared for', value: String(profile?.full_name || '').trim() || 'Guest' },
      profile?.email ? { label: 'Email', value: String(profile.email) } : null,
      accountRef ? { label: 'Account', value: accountRef } : null,
      { label: 'Trip reference', value: String(invoice.enquiry_reference_id || '') },
      { label: 'Invoice number', value: String(invoice.invoice_number || '') }
    ].filter(Boolean),
    amountLabel: paid ? 'Amount paid' : 'Amount due',
    amountValue: fmtEur(invoice.amount_cents),
    notes: paid
      ? 'Keep this document for your records. Irish VAT treatment follows your written proposal.'
      : 'Pay via Monzo bank transfer from your client dashboard. Irish VAT treatment follows your written proposal.',
    showPayment: !paid,
    payment: !paid ? opts.payment ?? null : null,
    filename: `golfsol-invoice-${String(invoice.invoice_number || 'trip').replace(/[^\w.-]+/g, '-')}.pdf`
  })
}

/**
 * @param {Record<string, unknown>} offer
 * @param {Record<string, unknown> | null} profile
 */
export const priceOfferReceiptToModel = (offer, profile) => {
  const receiptNumber = String(offer.receipt_number || offer.id).trim()
  const paidLabel = offer.paid_at
    ? new Date(offer.paid_at).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })
    : new Date().toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })
  const amount = fmtEurFromNumber(offer.accepted_amount_eur ?? offer.amount_eur)
  const companyBlock = [
    GSOL_BUSINESS.legalName,
    ...GSOL_BUSINESS.addressLines,
    `Co. ${GSOL_BUSINESS.companyRegistrationNumber}`,
    GSOL_BUSINESS.email
  ].join('\n')
  return buildPortalDocumentModel({
    docType: 'receipt',
    ownerId: String(offer.owner_id || profile?.id || ''),
    kicker: 'Receipt',
    title: 'Payment receipt',
    lead: `Thank you — payment received for ${String(offer.title || 'your Golf Sol booking').trim()}.`,
    subtitle: receiptNumber,
    reference: receiptNumber,
    dateLabel: paidLabel,
    pdfKind: 'payment_receipt',
    rows: [
      { label: 'Receipt number', value: receiptNumber },
      { label: 'Customer', value: String(profile?.full_name || '').trim() || 'Guest' },
      { label: 'Item', value: String(offer.title || 'Golf Sol Ireland').trim() },
      String(offer.summary || '').trim()
        ? { label: 'Description', value: String(offer.summary).trim().slice(0, 1200) }
        : null,
      { label: 'Payment method', value: String(offer.payment_method || 'Bank transfer (Monzo)').trim() },
      { label: 'Issued by', value: companyBlock }
    ].filter(Boolean),
    amountLabel: 'Amount paid (EUR)',
    amountValue: amount,
    notes: 'Thank you. This receipt confirms payment received by Golf Sol Ireland.',
    showPayment: false,
    filename: `golf-sol-receipt-${receiptNumber.toLowerCase().replace(/[^\w.-]+/g, '-')}.pdf`
  })
}

/**
 * @param {Record<string, unknown>} offer
 * @param {Record<string, unknown> | null} profile
 */
export const priceOfferRefundToModel = (offer, profile) => {
  const refundNumber =
    String(offer.refund_receipt_number || '').trim() ||
    `${String(offer.receipt_number || 'RF').trim()}-RF`
  const refundedLabel = offer.refunded_at
    ? new Date(offer.refunded_at).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })
    : new Date().toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })
  const amount = fmtEurFromNumber(offer.accepted_amount_eur ?? offer.amount_eur)
  return buildPortalDocumentModel({
    docType: 'refund',
    ownerId: String(offer.owner_id || profile?.id || ''),
    kicker: 'Refund',
    title: 'Refund receipt',
    lead: `We issued a refund of ${amount} for ${String(offer.title || 'your booking').trim()}.`,
    subtitle: refundNumber,
    reference: refundNumber,
    dateLabel: refundedLabel,
    pdfKind: 'payment_receipt',
    rows: [
      { label: 'Refund receipt', value: refundNumber },
      offer.receipt_number
        ? { label: 'Original receipt', value: String(offer.receipt_number) }
        : null,
      { label: 'Item', value: String(offer.title || 'Golf Sol Ireland').trim() },
      String(offer.refund_note || '').trim()
        ? { label: 'Note', value: String(offer.refund_note).trim().slice(0, 800) }
        : null
    ].filter(Boolean),
    amountLabel: 'Amount refunded (EUR)',
    amountValue: amount,
    notes: 'This confirms a full refund for the payment shown above.',
    showPayment: false,
    filename: `golf-sol-refund-${refundNumber.toLowerCase().replace(/[^\w.-]+/g, '-')}.pdf`
  })
}

/**
 * @param {Record<string, unknown>} booking
 * @param {Record<string, unknown> | null} profile
 * @param {{ tripRows?: { label: string, value: string }[], amountEur: number, receiptType: 'deposit' | 'paid_in_full' }} ctx
 */
export const transferReceiptToModel = (booking, profile, ctx) => {
  const kind = ctx.receiptType === 'deposit' ? 'deposit_receipt' : 'paid_in_full'
  const marked = ctx.receiptType === 'deposit' ? 'Deposit received' : 'Paid in full'
  const route = `${String(booking.pickup_label ?? '')} → ${String(booking.dropoff_label ?? '')}`
  const payStatus = String(booking.payment_status || '').toLowerCase()
  const qrPassPayload =
    payStatus === 'paid' && booking.id
      ? encodeTransferPaymentPass(String(booking.id), 'paid')
      : payStatus === 'deposit'
        ? encodeTransferPaymentPass(String(booking.id), 'deposit')
        : null
  return buildPortalDocumentModel({
    docType: 'receipt',
    ownerId: String(booking.client_user_id || profile?.id || ''),
    kicker: 'Receipt',
    title: ctx.receiptType === 'deposit' ? 'Deposit receipt' : 'Paid in full',
    lead: `Invoice for your Costa del Sol transfer. Payment marked: ${marked}.`,
    subtitle: String(booking.enquiry_reference_id || booking.id),
    reference: String(booking.enquiry_reference_id || booking.id),
    dateLabel: new Date().toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' }),
    pdfKind: kind,
    rows: [
      { label: 'Payment', value: marked },
      { label: 'Transfer', value: route },
      ...(ctx.tripRows || []),
      { label: 'Booking reference', value: String(booking.enquiry_reference_id || booking.id) }
    ],
    amountLabel: 'Amount received',
    amountValue: fmtEurFromNumber(ctx.amountEur),
    notes: [
      `Payment marked: ${marked}.`,
      'Recorded by Golf Sol Ireland.',
      ctx.receiptType === 'paid_in_full' ? 'Nothing further is due on this transfer total.' : ''
    ]
      .filter(Boolean)
      .join('\n\n'),
    showPayment: false,
    qrPassPayload,
    qrCaption: qrPassPayload ? 'Driver pass — show this QR at pickup' : null,
    filename: `golfsol-transfer-receipt-${String(booking.id).slice(0, 8)}.pdf`
  })
}

/**
 * @param {Record<string, unknown>} row desk quote
 * @param {Record<string, unknown> | null} profile
 * @param {{ payment?: object | null }} [opts]
 */
export const deskQuoteToModel = (row, profile, opts = {}) => {
  const kind = String(row.kind || 'quote').toLowerCase()
  const isInvoice = kind === 'invoice'
  const paid = String(row.status || '').toLowerCase() === 'paid'
  const dated = new Date(row.created_at || Date.now()).toLocaleDateString('en-IE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
  const trip = row.trip_details && typeof row.trip_details === 'object' ? row.trip_details : {}
  const tripRows = Object.entries(trip)
    .filter(([, v]) => String(v ?? '').trim())
    .slice(0, 12)
    .map(([k, v]) => ({ label: String(k), value: String(v).slice(0, 400) }))
  const amountCents = Number(row.amount_cents) || 0
  return buildPortalDocumentModel({
    docType: 'quote',
    ownerId: String(row.profile_id || profile?.id || ''),
    kicker: isInvoice ? 'Invoice' : kind === 'note' ? 'Note' : 'Quotation',
    title: String(row.title || (isInvoice ? 'Invoice' : 'Quotation')),
    lead: String(row.summary || '').trim().slice(0, 600),
    subtitle: String(row.reference_code || ''),
    reference: String(row.reference_code || row.id),
    dateLabel: dated,
    pdfKind: isInvoice ? 'invoice' : kind === 'note' ? 'enquiry' : 'quotation',
    rows: [
      { label: 'Prepared for', value: String(row.customer_name || profile?.full_name || '').trim() || 'Guest' },
      { label: 'Email', value: String(row.customer_email || profile?.email || '') },
      row.customer_phone ? { label: 'Phone', value: String(row.customer_phone) } : null,
      ...tripRows
    ].filter(Boolean),
    amountLabel: amountCents > 0 ? (paid ? 'Total paid' : 'Total') : '',
    amountValue: amountCents > 0 ? fmtEur(amountCents) : '',
    notes: String(row.summary || '').trim(),
    showPayment: isInvoice && !paid && amountCents > 0,
    payment: isInvoice && !paid ? opts.payment ?? null : null,
    filename: `golf-sol-${kind}-${String(row.reference_code || row.id).replace(/[^\w.-]+/g, '-')}.pdf`
  })
}

/**
 * @param {Record<string, unknown>} booking
 * @param {Record<string, unknown> | null} profile
 */
export const transferRefundToModel = (booking, profile) => {
  const route = `${String(booking.pickup_label ?? '')} → ${String(booking.dropoff_label ?? '')}`
  const refunded = Number(booking.transfer_refund_total_eur) || 0
  return buildPortalDocumentModel({
    docType: 'refund',
    ownerId: String(booking.client_user_id || profile?.id || ''),
    kicker: 'Refund',
    title: 'Refund confirmation',
    lead: 'Your refund for a Golf Sol Ireland private transfer.',
    subtitle: String(booking.enquiry_reference_id || booking.id),
    reference: String(booking.id),
    dateLabel: new Date().toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' }),
    pdfKind: 'payment_receipt',
    rows: [
      { label: 'Guest', value: String(profile?.full_name || booking.client_email || 'Guest') },
      { label: 'Transfer', value: route },
      { label: 'Reference', value: String(booking.enquiry_reference_id || booking.id) },
      {
        label: 'Type',
        value: String(booking.transfer_refund_status || 'partial') === 'full' ? 'Full refund' : 'Partial refund'
      }
    ],
    amountLabel: 'Amount refunded',
    amountValue: fmtEurFromNumber(refunded),
    notes: 'Refunds are processed to your original payment method and typically appear within several business days.',
    showPayment: false,
    filename: `golfsol-transfer-refund-${String(booking.id).slice(0, 8)}.pdf`
  })
}

/**
 * @param {Record<string, unknown>} enquiry
 * @param {Record<string, unknown> | null} profile
 */
export const enquiryItineraryToModel = (enquiry, profile) => {
  const payload = enquiry.form_payload && typeof enquiry.form_payload === 'object' ? enquiry.form_payload : {}
  const fields =
    payload.fields && typeof payload.fields === 'object' ? payload.fields : payload
  const dayRows = extractItineraryDayRows(fields)
  const extras = []
  const pushField = (label, keys) => {
    for (const key of keys) {
      const val = fields[key]
      if (val != null && String(val).trim()) {
        extras.push({ label, value: String(val).trim().slice(0, 800) })
        return
      }
    }
  }
  pushField('Travel dates', ['_travelDateFrom', '_travelDateTo', 'Travel dates'])
  pushField('Party size', ['_pax', 'Group size', 'Passengers'])
  pushField('Golf', ['Golf courses', '_golf'])
  pushField('Hotel', ['Hotel', 'Accommodation'])
  const rows = [
    { label: 'Guest', value: String(enquiry.full_name || profile?.full_name || '').trim() || 'Guest' },
    { label: 'Enquiry reference', value: String(enquiry.reference_id || '') },
  ...dayRows.map(([k, v]) => ({ label: k, value: v })),
    ...extras
  ].filter((r) => r.value)
  return buildPortalDocumentModel({
    docType: 'itinerary',
    ownerId: String(profile?.id || ''),
    kicker: 'Itinerary',
    title: 'Your trip itinerary',
    lead: 'Day-by-day outline from your enquiry. Golf Sol Ireland will confirm tee times, hotels, and transfers separately.',
    subtitle: String(enquiry.reference_id || ''),
    reference: String(enquiry.reference_id || enquiry.id),
    dateLabel: enquiry.created_at
      ? new Date(enquiry.created_at).toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })
      : '',
    pdfKind: 'booking_confirmation',
    rows,
    notes:
      'This itinerary is a planning snapshot — not a confirmed booking until Golf Sol Ireland confirms in writing and any deposit is received.',
    showPayment: false,
    filename: `golfsol-itinerary-${String(enquiry.reference_id || enquiry.id).replace(/[^\w.-]+/g, '-')}.pdf`
  })
}