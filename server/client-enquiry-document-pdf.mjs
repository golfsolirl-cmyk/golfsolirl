/**
 * Admin client letters / quotations — lean email HTML → A4 PDF (Playwright).
 */
import {
  buildClientDocumentFilename,
  buildClientDocumentView,
  formatClientDocumentEuro,
  normalizeClientDocumentDraft
} from '../shared/client-enquiry-document.mjs'
import { loadSitePaymentForEmail, paymentBlockFromSettings } from './load-site-payment-for-email.mjs'
import { buildGsolPortalDocumentPdf } from './gsol-portal-document-pdf.mjs'

const docKindForType = (type) => {
  const map = {
    enquiry_response: 'enquiry_acknowledgement',
    quotation: 'quotation',
    proposal: 'proposal',
    booking_confirmation: 'booking_confirmation',
    invoice: 'invoice',
    deposit_receipt: 'deposit_receipt',
    payment_receipt: 'payment_receipt',
    paid_in_full: 'paid_in_full',
    customer_letter: 'customer_letter',
    custom: 'customer_letter'
  }
  return map[String(type || '').toLowerCase()] || 'quotation'
}

/**
 * @param {unknown} draft
 * @returns {Promise<{ filename: string, bytes: Uint8Array }>}
 */
export const buildClientEnquiryDocumentPdf = async (draft) => {
  const normalized = normalizeClientDocumentDraft(draft)
  const view = buildClientDocumentView(normalized)
  const filename = buildClientDocumentFilename(normalized, 'pdf')
  const pdfKind = docKindForType(normalized.documentType)

  const rows = []
  if (view.reference) rows.push({ label: 'Reference', value: view.reference })
  rows.push({ label: 'Date', value: view.dateLabel })
  if (view.dateExtra) rows.push({ label: 'Due / validity', value: view.dateExtra })
  if (view.subject) rows.push({ label: 'Subject', value: view.subject })
  if (view.preparedFor?.length) {
    rows.push({ label: 'Prepared for', value: view.preparedFor.join('\n') })
  }
  if (view.sections.enquiry && view.enquirySummary) {
    rows.push({ label: 'Enquiry summary', value: view.enquirySummary })
  }
  if (view.sections.message && view.message) {
    rows.push({ label: 'Message', value: view.message })
  }

  const pricing = view.pricing || { lines: [], total: 0 }
  const lineItems = (pricing.lines || []).map((line) => ({
    description: String(line.description || 'Line item'),
    qty: String(line.qty ?? ''),
    unit: formatClientDocumentEuro(line.unitPrice),
    total: formatClientDocumentEuro(line.lineTotal)
  }))
  if (pricing.vatEnabled) {
    lineItems.push({
      description: `VAT (${pricing.vatPercent}%)`,
      total: formatClientDocumentEuro(pricing.vatAmount)
    })
  }
  if (pricing.total > 0) {
    lineItems.push({
      description: 'Total',
      qty: '—',
      unit: '—',
      total: formatClientDocumentEuro(pricing.total)
    })
  }

  const notesParts = []
  if (view.sections.notes && view.notes) notesParts.push(view.notes)
  if (view.sections.terms && view.terms) notesParts.push(view.terms)
  if (view.sections.payment && view.paymentDetails) notesParts.push(view.paymentDetails)

  const bank = await loadSitePaymentForEmail(process.env)
  const payment = paymentBlockFromSettings(bank, {
    paymentReference: view.reference,
    amountDueLabel: pricing.total > 0 ? formatClientDocumentEuro(pricing.total) : null
  })

  const showPayment = pdfKind === 'invoice' || pdfKind === 'quotation' || view.sections.payment

  return buildGsolPortalDocumentPdf({
    docType: pdfKind,
    ownerId: '',
    pdfKind,
    kicker: view.pricingTitle || 'Document',
    title: view.title,
    lead: view.subject || view.enquirySummary || '',
    reference: view.reference,
    rows,
    lineItems: view.sections.pricing ? lineItems : undefined,
    amountLabel: view.sections.pricing && pricing.total > 0 ? 'Total' : '',
    amountValue: view.sections.pricing && pricing.total > 0 ? formatClientDocumentEuro(pricing.total) : '',
    notes: notesParts.join('\n\n'),
    showPayment: Boolean(showPayment),
    payment,
    filename
  })
}