import { costaSolCourseNameById, costaSolCourseRegionById } from '../shared/costa-sol-course-names.mjs'
import { pdfFieldLabel, pdfFieldValueDisplay } from './website-form-field-labels-pdf.mjs'
import { loadSitePaymentForEmail, paymentBlockFromSettings } from './load-site-payment-for-email.mjs'
import { buildGsolPortalDocumentPdf } from './gsol-portal-document-pdf.mjs'

const fmtEur = (n) => {
  const num = new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(n) || 0)
  return num
}

const vatPct = (rate) => `${Math.round(Number(rate) * 1000) / 10}%`

/**
 * @param {{ label: string | null; config: Record<string, unknown> }} row
 * @returns {Promise<Uint8Array>}
 */
export const buildWebsiteQuotePdfBytes = async (row) => {
  const cfg = row.config
  if (!cfg || typeof cfg !== 'object' || cfg.version !== 3) {
    throw new Error('Invalid package config for quote PDF.')
  }
  const adminQuote = cfg.adminQuote
  if (!adminQuote || typeof adminQuote !== 'object') {
    throw new Error('No admin quote on this build.')
  }

  const enquiryReferenceId = typeof cfg.enquiryReferenceId === 'string' ? cfg.enquiryReferenceId : ''
  const formKey = typeof cfg.formKey === 'string' ? cfg.formKey : ''
  const fields = cfg.fields && typeof cfg.fields === 'object' ? /** @type {Record<string, string>} */ (cfg.fields) : {}
  const gross = Number(adminQuote.grossTotalEur)
  const rate = Number(adminQuote.vatRate)
  const net = Number(adminQuote.netServicesEur)
  const vatAmt = Number(adminQuote.vatAmountEur)
  const dep = Number(adminQuote.deposit20Eur)
  const bal = Number(adminQuote.balance80Eur)

  const fieldRows = Object.entries(fields).map(([key, raw]) => ({
    label: pdfFieldLabel(key),
    value: pdfFieldValueDisplay(key, raw, { costaSolCourseNameById, costaSolCourseRegionById })
  }))

  const lineItems = [
    { description: 'Net services', total: fmtEur(net) },
    { description: `VAT (${vatPct(rate)})`, total: fmtEur(vatAmt) },
    { description: 'Gross total', total: fmtEur(gross) },
    { description: '20% deposit', total: fmtEur(dep) },
    { description: 'Balance', total: fmtEur(bal) }
  ]

  const bank = await loadSitePaymentForEmail(process.env)
  const payment = paymentBlockFromSettings(bank, {
    paymentReference: enquiryReferenceId || formKey,
    amountDueLabel: fmtEur(dep)
  })

  const ref = enquiryReferenceId || formKey || 'website-quote'
  const { bytes } = await buildGsolPortalDocumentPdf({
    docType: 'quote',
    ownerId: '',
    pdfKind: 'website_quote',
    kicker: 'Quotation',
    title: row.label?.trim() || `Enquiry ${enquiryReferenceId || 'quote'}`,
    lead: [enquiryReferenceId && `Reference ${enquiryReferenceId}`, formKey && `Form: ${formKey.replace(/_/g, ' ')}`]
      .filter(Boolean)
      .join(' · '),
    reference: ref,
    rows: fieldRows,
    lineItems,
    amountLabel: 'Gross total (indicative)',
    amountValue: fmtEur(gross),
    notes:
      'Indicative package quotation from your website enquiry. Final price follows supplier confirmation and written acceptance.',
    showPayment: true,
    payment,
    filename: `golfsol-website-quote-${ref.replace(/[^\w.-]+/g, '-').slice(0, 40)}.pdf`
  })
  return bytes
}