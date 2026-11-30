import { buildGsolPortalDocumentPdf } from './gsol-portal-document-pdf.mjs'

const fmtEur = (cents) =>
  new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format((Number(cents) || 0) / 100)

/**
 * @param {{
 *   invoiceNumber: string
 *   enquiryReferenceId: string
 *   accountReferenceDisplay: string
 *   clientName: string
 *   clientEmail: string
 *   amountCents: number
 *   issuedAtIso: string
 *   status?: string
 *   ownerId?: string
 * }} input
 * @returns {Promise<Uint8Array>}
 */
export const buildPortalInvoicePdfBytes = async (input) => {
  const issued = new Date(input.issuedAtIso || Date.now()).toLocaleString('en-IE', {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
  const paid = String(input.status || '').toLowerCase() === 'paid'
  const { bytes } = await buildGsolPortalDocumentPdf({
    docType: 'invoice',
    ownerId: input.ownerId || '',
    pdfKind: 'invoice',
    kicker: 'Invoice',
    title: paid ? 'Trip invoice — paid' : 'Trip invoice',
    lead: paid
      ? 'Thank you — this invoice is marked paid on your trip desk.'
      : 'Amount due for your Golf Sol Ireland trip. Pay by Monzo bank transfer using your reference.',
    subtitle: input.invoiceNumber,
    reference: input.invoiceNumber,
    dateLabel: issued,
    rows: [
      { label: 'Prepared for', value: input.clientName },
      { label: 'Email', value: input.clientEmail },
      input.accountReferenceDisplay
        ? { label: 'Account', value: input.accountReferenceDisplay || input.enquiryReferenceId }
        : null,
      { label: 'Enquiry reference', value: input.enquiryReferenceId },
      { label: 'Invoice number', value: input.invoiceNumber }
    ].filter(Boolean),
    amountLabel: paid ? 'Amount paid' : 'Amount due',
    amountValue: fmtEur(input.amountCents),
    notes: paid
      ? 'Keep this document for your records. Irish VAT treatment follows your written proposal.'
      : 'Pay via the link in your client dashboard or contact info@golfsolirl.com. Irish VAT treatment follows your written proposal.',
    showPayment: false,
    filename: `golfsol-invoice-${String(input.invoiceNumber || 'trip').replace(/[^\w.-]+/g, '-')}.pdf`
  })
  return bytes
}