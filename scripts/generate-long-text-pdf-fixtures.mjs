#!/usr/bin/env node
/**
 * Long-text portal PDF fixtures — verify wrapping (no overlapping text).
 * Writes PDFs to /opt/cursor/artifacts/
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { buildGsolPortalDocumentPdf } from '../server/gsol-portal-document-pdf.mjs'
import { closeGsolPdfBrowser } from '../server/gsol-email-html-to-pdf.mjs'

const outDir = '/opt/cursor/artifacts/pdf-fixtures'

const longParagraph = (label) =>
  `${label}: ${'Private Málaga Airport transfer with golf bags, hotel-to-course legs, and flexible pickup windows. '.repeat(
    18
  )}`.slice(0, 4200)

const fixtures = [
  {
    name: 'long-invoice',
    model: {
      docType: 'invoice',
      ownerId: 'fixture',
      pdfKind: 'invoice',
      kicker: 'Invoice',
      title: 'Trip invoice (fixture)',
      lead: 'Layout stress test with long copy.',
      subtitle: 'GSOL-LONG-INV-001',
      reference: 'GSOL-LONG-INV-001',
      dateLabel: '30 Nov 2026',
      rows: [
        { label: 'Prepared for', value: 'Sample Society with a very long legal name that should wrap cleanly' },
        { label: 'Trip reference', value: 'GSI-LONGTEXT-FIXTURE-2026-00001' },
        { label: 'Details', value: longParagraph('Itinerary notes') }
      ],
      amountLabel: 'Amount due',
      amountValue: '€12,480.00',
      notes: longParagraph('Notes'),
      filename: 'long-invoice.pdf'
    }
  },
  {
    name: 'long-receipt-qr',
    model: {
      docType: 'receipt',
      ownerId: 'fixture',
      pdfKind: 'paid_in_full',
      kicker: 'Receipt',
      title: 'Paid in full',
      lead: longParagraph('Transfer receipt'),
      subtitle: 'GSI-TRANSFER-LONG',
      reference: 'GSI-TRANSFER-LONG',
      dateLabel: '30 Nov 2026',
      rows: [
        { label: 'Transfer', value: 'Málaga Airport AGP → Marbella Old Town → Finca Cortesín Golf Resort' },
        { label: 'Description', value: longParagraph('Route notes') }
      ],
      amountLabel: 'Amount received',
      amountValue: '€640.00',
      notes: longParagraph('Receipt notes'),
      qrPassPayload: 'GSOLPAY|00000000-0000-4000-8000-000000000099|PAID',
      qrCaption: 'Driver pass — show this QR at pickup',
      filename: 'long-receipt-with-qr.pdf'
    }
  }
]

await mkdir(outDir, { recursive: true })

for (const fx of fixtures) {
  const { filename, bytes } = await buildGsolPortalDocumentPdf(fx.model)
  const dest = join(outDir, filename)
  await writeFile(dest, bytes)
  console.log('Wrote', dest)
}

await closeGsolPdfBrowser()
console.log('Done — open PDFs in', outDir, '(also run generate-email-style-pdf-fixtures.mjs for full set + PNGs)')