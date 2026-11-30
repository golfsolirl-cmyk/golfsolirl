/**
 * One Golf Sol master PDF — delegates to lean email HTML + Playwright (no pdf-lib letterhead).
 */
import { buildGsolPortalDocumentPdf } from './gsol-portal-document-pdf.mjs'
import { loadSitePaymentForEmail, paymentBlockFromSettings } from './load-site-payment-for-email.mjs'

export const GSOL_MASTER_PDF_KINDS = {
  enquiry: { kicker: 'Enquiry', title: 'Enquiry' },
  quotation: { kicker: 'Quotation', title: 'Quotation' },
  proposal: { kicker: 'Proposal', title: 'Proposal' },
  booking_confirmation: { kicker: 'Booking', title: 'Booking confirmation' },
  invoice: { kicker: 'Invoice', title: 'Invoice' },
  deposit_receipt: { kicker: 'Receipt', title: 'Deposit receipt' },
  payment_receipt: { kicker: 'Receipt', title: 'Payment receipt' },
  paid_in_full: { kicker: 'Receipt', title: 'Paid in full' },
  refund_receipt: { kicker: 'Receipt', title: 'Refund receipt' },
  enquiry_acknowledgement: { kicker: 'Enquiry', title: 'Enquiry acknowledgement' },
  terms_summary: { kicker: 'Terms', title: 'Terms summary' },
  customer_letter: { kicker: 'Letter', title: 'Customer letter' }
}

const RECEIPT_KINDS = new Set(['deposit_receipt', 'payment_receipt', 'paid_in_full', 'refund_receipt'])

const slug = (value, fallback) =>
  String(value || fallback)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || fallback

/**
 * @param {{
 *   kind: keyof typeof GSOL_MASTER_PDF_KINDS
 *   title?: string
 *   subtitle?: string
 *   reference?: string
 *   dateLabel?: string
 *   customerName?: string
 *   customerEmail?: string
 *   customerPhone?: string
 *   accountRef?: string
 *   rows?: { label: string, value: string }[]
 *   lineItems?: { description: string, qty?: string, unit?: string, total?: string }[]
 *   sections?: { title: string, body?: string, points?: string[] }[]
 *   amountLabel?: string
 *   amountValue?: string
 *   notes?: string
 *   filename?: string
 *   showPayment?: boolean
 *   payment?: object | null
 *   cta?: { href: string, label?: string }
 *   heroImageUrl?: string
 *   localAssets?: boolean
 *   assertNoClip?: boolean
 * }} input
 * @returns {Promise<{ filename: string, bytes: Uint8Array }>}
 */
export const buildGsolMasterDocumentPdf = async (input) => {
  const kind = GSOL_MASTER_PDF_KINDS[input.kind] ? input.kind : 'enquiry'
  const meta = GSOL_MASTER_PDF_KINDS[kind]
  const title = String(input.title ?? meta.title).trim() || meta.title
  const subtitle = String(input.subtitle ?? '').trim()

  const party = [
    input.customerName ? { label: 'Prepared for', value: input.customerName } : null,
    input.customerEmail ? { label: 'Email', value: input.customerEmail } : null,
    input.customerPhone ? { label: 'Phone', value: input.customerPhone } : null,
    input.accountRef ? { label: 'Account', value: input.accountRef } : null,
    input.reference ? { label: 'Reference', value: input.reference } : null,
    input.dateLabel ? { label: 'Date', value: input.dateLabel } : null
  ].filter(Boolean)

  const extraRows = Array.isArray(input.rows)
    ? input.rows.filter((row) => row?.label && String(row.value ?? '').trim())
    : []

  const showPayment =
    input.showPayment !== false &&
    !RECEIPT_KINDS.has(kind) &&
    (input.showPayment === true || kind === 'invoice' || kind === 'quotation' || kind === 'proposal')

  let payment = input.payment ?? null
  if (showPayment && !payment) {
    const bank = await loadSitePaymentForEmail(process.env)
    payment = paymentBlockFromSettings(bank, {
      paymentReference: input.reference,
      amountDueLabel: input.amountValue
    })
  }

  const model = {
    docType: kind,
    ownerId: '',
    pdfKind: kind,
    kicker: meta.kicker,
    title,
    lead: subtitle,
    subtitle,
    reference: String(input.reference || subtitle || kind).trim(),
    dateLabel: input.dateLabel,
    rows: [...party, ...extraRows],
    lineItems: input.lineItems,
    sections: input.sections,
    amountLabel: input.amountLabel,
    amountValue: input.amountValue,
    notes: input.notes,
    showPayment: Boolean(showPayment && payment),
    payment,
    cta: input.cta,
    heroImageUrl: input.heroImageUrl,
    filename: input.filename || `golfsol-${slug(kind, 'document')}.pdf`
  }

  return buildGsolPortalDocumentPdf(model, {
    localAssets: Boolean(input.localAssets),
    assertNoClip: Boolean(input.assertNoClip)
  })
}