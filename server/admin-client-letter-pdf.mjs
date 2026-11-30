/**
 * Simple branded letter PDF for admin → client sends (email-style HTML).
 */
import { loadSitePaymentForEmail, paymentBlockFromSettings } from './load-site-payment-for-email.mjs'
import { buildGsolPortalDocumentPdf } from './gsol-portal-document-pdf.mjs'

/**
 * @param {{
 *   docTitle: string
 *   kicker?: string
 *   subtitle?: string
 *   clientName?: string
 *   clientEmail?: string
 *   clientPhone?: string
 *   clientRef?: string
 *   message: string
 * }} input
 */
export const buildAdminClientLetterPdfBytes = async (input) => {
  const docTitle = String(input.docTitle ?? 'Client document').trim() || 'Client document'
  const kicker = String(input.kicker ?? 'Client document').trim() || 'Client document'
  const subtitle = String(input.subtitle ?? '').trim()
  const message = String(input.message ?? '').trim()
  const clientName = String(input.clientName ?? '').trim() || '—'
  const clientEmail = String(input.clientEmail ?? '').trim() || '—'
  const clientPhone = String(input.clientPhone ?? '').trim() || '—'
  const clientRef = String(input.clientRef ?? '').trim() || '—'

  const bank = await loadSitePaymentForEmail(process.env)
  const payment = paymentBlockFromSettings(bank, { paymentReference: clientRef !== '—' ? clientRef : null })

  const { bytes } = await buildGsolPortalDocumentPdf({
    docType: 'customer_letter',
    ownerId: '',
    pdfKind: 'customer_letter',
    kicker,
    title: docTitle,
    lead: subtitle || 'Prepared for your Costa del Sol trip desk.',
    reference: clientRef !== '—' ? clientRef : docTitle,
    rows: [
      { label: 'Name', value: clientName },
      { label: 'Email', value: clientEmail },
      { label: 'Phone', value: clientPhone },
      { label: 'Client / booking ID', value: clientRef }
    ],
    notes: message || 'Please see the attached documents for full details.',
    showPayment: true,
    payment,
    filename: `golfsol-letter-${clientRef.replace(/[^\w.-]+/g, '-').slice(0, 40)}.pdf`
  })
  return bytes
}

export const slugifyDocFilename = (value) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'client-document'