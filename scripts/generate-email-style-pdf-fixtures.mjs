#!/usr/bin/env node
/**
 * Email-style PDF fixtures — long copy + PNG previews for visual QA.
 * Output: /opt/cursor/artifacts/pdf-fixtures/
 *
 * Usage: node scripts/generate-email-style-pdf-fixtures.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { buildGsolPortalDocumentPdf } from '../server/gsol-portal-document-pdf.mjs'
import { buildGsolMasterDocumentPdf } from '../server/gsol-master-document-pdf.mjs'
import {
  createBrandedEnquiryPdf,
  createTermsAndConditionsPdf,
  createTravellerContactsPdf,
  createPackingChecklistPdf
} from '../server/enquiry-form-pdfs-unified.mjs'
import { createProposalPdf } from '../server/proposal-service.mjs'
import {
  createTransferFormSubmissionPdf,
  createTransferVatQuotePdf,
  createTransferPaymentReceiptPdf,
  createTermsSummaryPdf
} from '../server/transfer-portal-pdf-bundle.mjs'
import { buildPortalInvoicePdfBytes } from '../server/portal-invoice-pdf.mjs'
import { buildTransferRefundPdfBytes } from '../server/transfer-refund-pdf.mjs'
import { buildClientEnquiryDocumentPdf } from '../server/client-enquiry-document-pdf.mjs'
import { buildAdminClientLetterPdfBytes } from '../server/admin-client-letter-pdf.mjs'
import { buildAdminMailQuotationPdf } from '../server/admin-mail-quotation-pdf.mjs'
import { buildHomepageBrandedClientPdfBytes } from '../server/homepage-branded-client-pdf.mjs'
import { buildWebsiteQuotePdfBytes } from '../server/website-quote-pdf.mjs'
import { closeGsolPdfBrowser } from '../server/gsol-email-html-to-pdf.mjs'
import { defaultClientDocumentDraft } from '../shared/client-enquiry-document.mjs'

const outDir = '/opt/cursor/artifacts/pdf-fixtures'

const long = (label) =>
  `${label}: ${'Private Málaga Airport transfer with golf bags, hotel-to-course legs, and flexible pickup windows for Irish societies. '.repeat(
    14
  )}`.slice(0, 3800)

const bookingFixture = {
  id: '00000000-0000-4000-8000-000000000099',
  pickup_label: 'Málaga Airport (AGP) — Terminal 3 arrivals hall with very long signage',
  dropoff_label: 'Finca Cortesín Golf Resort — hotel lobby with extended address line',
  scheduled_at: '2026-04-12T11:30:00.000Z',
  client_display_name: 'Society captain with an unusually long display name for layout testing',
  client_phone: '+353 86 600 6202',
  booking_source: 'portal',
  enquiry_reference_id: 'GSI-LONGTEXT-FIXTURE-2026-00001',
  admin_price_eur: 640,
  admin_price_vat_treatment: 'tourism',
  deposit_percent: 20,
  payment_status: 'unpaid',
  client_timing_note: long('Timing note')
}

const writers = []

const save = async (name, bytes) => {
  const fp = join(outDir, name)
  await writeFile(fp, Buffer.from(bytes))
  console.log('Wrote', fp)
  writers.push(fp)
}

const portalLong = {
  docType: 'invoice',
  ownerId: 'fixture',
  pdfKind: 'invoice',
  kicker: 'Invoice',
  title: 'Trip invoice (long-text fixture)',
  lead: long('Lead'),
  reference: 'GSOL-LONG-INV-001',
  rows: [
    { label: 'Prepared for', value: long('Guest name') },
    { label: 'Trip reference', value: 'GSI-LONGTEXT-FIXTURE-2026-00001' },
    { label: 'Details', value: long('Itinerary notes') }
  ],
  lineItems: [
    {
      description: long('Line item description'),
      qty: '4',
      unit: 'EUR 120.00',
      total: 'EUR 480.00'
    }
  ],
  amountLabel: 'Amount due',
  amountValue: '€12,480.00',
  notes: long('Notes'),
  qrPassPayload: 'GSOLPAY|00000000-0000-4000-8000-000000000099|PAID',
  qrCaption: 'Driver pass — show this QR at pickup',
  filename: 'long-invoice.pdf'
}

await mkdir(outDir, { recursive: true })

const { bytes: longInv } = await buildGsolPortalDocumentPdf(portalLong, { localAssets: true })
await save('long-invoice.pdf', longInv)

for (const kind of [
  'deposit_receipt',
  'payment_receipt',
  'paid_in_full',
  'quotation',
  'booking_confirmation',
  'refund_receipt',
  'enquiry_acknowledgement'
]) {
  const { bytes } = await buildGsolMasterDocumentPdf({
    kind,
    title: `${kind} (fixture)`,
    reference: `GSOL-FIX-${kind}`,
    dateLabel: '30 Nov 2026',
    customerName: long('Customer'),
    rows: [{ label: 'Detail block', value: long('Detail') }],
    amountLabel: 'Amount',
    amountValue: 'EUR 640.00',
    notes: long('Notes'),
    filename: `master-${kind}.pdf`
  })
  await save(`master-${kind}.pdf`, bytes)
}

await save('enquiry-branded.pdf', await createBrandedEnquiryPdf({
  fullName: long('Name'),
  email: 'fixture@example.com',
  interest: long('Interest'),
  phoneWhatsApp: '+353 86 600 6202',
  bestTimeToCall: 'Evenings',
  enquiryId: 'GSOL-FIX-ENQ',
  enquiryDate: '30 Nov 2026'
}))

await save('terms-and-conditions.pdf', await createTermsAndConditionsPdf())
await save('traveller-contacts.pdf', await createTravellerContactsPdf())
await save('packing-checklist.pdf', await createPackingChecklistPdf())
await save('terms-summary.pdf', await createTermsSummaryPdf())

const { pdfBytes } = await createProposalPdf({
  packageName: 'Stay & Play',
  customerFullName: long('Proposal guest'),
  proposalId: 'GSI-PROP-FIX',
  perPersonPrice: 'EUR 890',
  groupTotal: 'EUR 3,560'
})
await save('proposal.pdf', pdfBytes)

await save(
  'transfer-form-snapshot.pdf',
  await createTransferFormSubmissionPdf({
    booking: bookingFixture,
    packageBuild: null,
    profileName: 'Fixture guest',
    profileEmail: 'fixture@example.com'
  })
)

await save(
  'transfer-vat-quote.pdf',
  await createTransferVatQuotePdf({
    booking: bookingFixture,
    profileName: long('Bill to'),
    profileEmail: 'fixture@example.com',
    accountRef: 'GSOL-FIX',
    siteOrigin: 'https://www.golfsolirl.com'
  })
)

await save(
  'transfer-deposit-receipt.pdf',
  await createTransferPaymentReceiptPdf({
    booking: { ...bookingFixture, payment_status: 'deposit' },
    profileName: 'Fixture guest',
    profileEmail: 'fixture@example.com',
    accountRef: 'GSOL-FIX',
    receiptType: 'deposit',
    amountChargedEur: 128,
    tripRows: [{ label: 'Route', value: long('Route') }]
  })
)

await save(
  'portal-invoice.pdf',
  await buildPortalInvoicePdfBytes({
    invoiceNumber: 'INV-FIX-001',
    enquiryReferenceId: 'GSI-LONGTEXT-FIXTURE',
    accountReferenceDisplay: 'GSOL-FIX',
    clientName: long('Client'),
    clientEmail: 'fixture@example.com',
    amountCents: 1248000,
    issuedAtIso: new Date().toISOString(),
    status: 'unpaid'
  })
)

await save(
  'transfer-refund.pdf',
  await buildTransferRefundPdfBytes({
    customerLabel: long('Guest'),
    route: long('Route'),
    bookingId: bookingFixture.id,
    refundAmountEur: 64,
    refundKind: 'partial',
    cumulativeRefundedEur: 64
  })
)

const draft = defaultClientDocumentDraft()
draft.documentType = 'quotation'
draft.reference = 'GSOL-ADMIN-DOC'
draft.customer.name = long('Desk customer')
draft.message = long('Message')
const clientDoc = await buildClientEnquiryDocumentPdf(draft)
await save('client-enquiry-document.pdf', clientDoc.bytes)

await save(
  'admin-client-letter.pdf',
  await buildAdminClientLetterPdfBytes({
    docTitle: 'Booking update',
    clientName: long('Client'),
    clientEmail: 'fixture@example.com',
    message: long('Letter body')
  })
)

const mailQuote = await buildAdminMailQuotationPdf({
  customerName: long('Quotation guest'),
  reference: 'GS-Q-FIX',
  quotation: {
    destination: 'Costa del Sol',
    travelDates: 'April 2026',
    golfers: '16',
    hotels: long('Hotels copy'),
    golf: long('Golf copy')
  }
})
await save('admin-mail-quotation.pdf', mailQuote.bytes)

await save('homepage-client-overview.pdf', await buildHomepageBrandedClientPdfBytes())

await save(
  'website-quote.pdf',
  await buildWebsiteQuotePdfBytes({
    label: long('Website package label'),
    config: {
      version: 3,
      enquiryReferenceId: 'WEB-FIX',
      formKey: 'stay_and_play',
      fields: { interest: long('Field value') },
      adminQuote: {
        grossTotalEur: 2450,
        vatRate: 0.135,
        netServicesEur: 2158.59,
        vatAmountEur: 291.41,
        deposit20Eur: 490,
        balance80Eur: 1960
      }
    }
  })
)

for (const pdfPath of writers) {
  const pngBase = pdfPath.replace(/\.pdf$/i, '')
  const r = spawnSync('pdftoppm', ['-png', '-r', '150', pdfPath, pngBase], { encoding: 'utf8' })
  if (r.status !== 0) {
    console.warn('pdftoppm failed for', pdfPath, r.stderr)
  } else {
    console.log('PNG previews for', pdfPath)
  }
}

await closeGsolPdfBrowser()
console.log('Done — fixtures in', outDir)