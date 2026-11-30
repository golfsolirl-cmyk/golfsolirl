#!/usr/bin/env node
/**
 * Render PNG proofs for PDF fixtures via Playwright print HTML (same source as PDF).
 * Also tries pdftoppm when available.
 */
import { spawnSync } from 'node:child_process'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { buildGsolMasterDocumentPdf } from '../server/gsol-master-document-pdf.mjs'
import { buildGsolPortalDocumentBodyHtml } from '../server/gsol-portal-document-html.mjs'
import { closeGsolPdfBrowser } from '../server/gsol-email-html-to-pdf.mjs'

const outDir = '/opt/cursor/artifacts/pdf-fixtures'

const LONG =
  'Málaga Airport AGP private transfer with golf bags to Finca Cortesín Golf Club and Marbella Old Town hotel with an extremely long dispatch note. '
const long = (n = 6) => LONG.repeat(n).trim()

const htmlFixtures = [
  {
    name: 'png-invoice',
    model: {
      kicker: 'Invoice',
      title: 'Trip invoice',
      lead: 'Long-text fixture — must wrap, never clip',
      reference: 'GSOL-CLIP-INV-0001-VERY-LONG-REFERENCE-CODE-2026',
      rows: [
        {
          label: 'Prepared for',
          value:
            'Seán Ó Murchú-MacDonald of the Southern Irish Golf Society and Friends of Costa del Sol Travel Club'
        },
        { label: 'Email', value: 'sean.o.murchu.macdonald.southern.irish.golf.society@example-long-domain.ie' },
        { label: 'Hotel', value: long(4) },
        { label: 'Courses', value: long(3) }
      ],
      lineItems: [
        { description: long(5), qty: '8', unit: '€185.00', total: '€1,480.00' },
        { description: long(4), qty: '1', unit: '€640.00', total: '€640.00' }
      ],
      amountLabel: 'Amount due',
      amountValue: '€2,120.00',
      notes: long(6),
      showPayment: true,
      payment: {
        accountName: 'Gregory Mc Donald',
        bankName: 'Monzo Bank',
        iban: 'IE07MONZ91004078972387',
        ibanDisplay: 'IE07 MONZ 9100 4078 9723 87',
        bic: 'MONZIE22',
        paymentReference: 'GSOL-CLIP-INV-0001'
      }
    }
  },
  {
    name: 'png-paid-in-full',
    model: {
      kicker: 'Receipt',
      title: 'Paid in full',
      lead: long(2),
      reference: 'GSOL-CLIP-PAID-0001',
      rows: [
        { label: 'Prepared for', value: 'Aoife Ní Bhraonáin of Killarney & District Golf Society' },
        { label: 'Route', value: long(3) }
      ],
      amountLabel: 'Amount received',
      amountValue: '€640.00',
      notes: long(4)
    }
  },
  {
    name: 'png-quotation',
    model: {
      kicker: 'Quotation',
      title: 'Quotation',
      reference: 'GSOL-CLIP-QUOTE-0001',
      rows: [
        {
          label: 'Prepared for',
          value: 'Padraig Harrington Memorial Society Organising Committee (Captain Thomas O’Shea)'
        },
        { label: 'Package detail', value: long(5) }
      ],
      lineItems: Array.from({ length: 5 }, (_, i) => ({
        description: `Line ${i + 1}: ${long(2)}`,
        qty: String(i + 1),
        unit: '€99.00',
        total: `€${(99 * (i + 1)).toFixed(2)}`
      })),
      amountLabel: 'Quoted total',
      amountValue: '€1,485.00',
      notes: long(3),
      showPayment: true,
      payment: {
        accountName: 'Gregory Mc Donald',
        iban: 'IE07MONZ91004078972387',
        ibanDisplay: 'IE07 MONZ 9100 4078 9723 87',
        bic: 'MONZIE22'
      }
    }
  }
]

await mkdir(outDir, { recursive: true })

// Ensure PDFs exist via master builder (email HTML path)
await buildGsolMasterDocumentPdf({
  kind: 'invoice',
  title: 'Trip invoice',
  reference: 'GSOL-CLIP-INV-PNG',
  customerName: 'Long Name Fixture Customer',
  notes: long(4),
  filename: 'clipcheck-invoice.pdf',
  showPayment: true
})

const browser = await chromium.launch({ headless: true })
try {
  for (const fx of htmlFixtures) {
    const html = buildGsolPortalDocumentBodyHtml(fx.model)
    const page = await browser.newPage({ viewport: { width: 900, height: 1400 } })
    await page.setContent(html, { waitUntil: 'networkidle' })
    const path = join(outDir, `${fx.name}.png`)
    await page.screenshot({ path, fullPage: true, type: 'png' })
    await page.close()
    console.log('Wrote', path)
  }
} finally {
  await browser.close()
  await closeGsolPdfBrowser()
}

// Optional: pdftoppm for already-written PDFs
const pdfs = (await readdir(outDir)).filter((f) => f.endsWith('.pdf'))
const hasPdftoppm = spawnSync('which', ['pdftoppm'], { encoding: 'utf8' }).status === 0
if (hasPdftoppm) {
  for (const pdf of pdfs) {
    const base = pdf.replace(/\.pdf$/i, '')
    const res = spawnSync('pdftoppm', ['-png', '-r', '140', join(outDir, pdf), join(outDir, `${base}-page`)], {
      encoding: 'utf8'
    })
    if (res.status === 0) console.log('pdftoppm', pdf)
    else console.warn('pdftoppm failed', pdf, res.stderr)
  }
} else {
  console.log('pdftoppm not available — HTML Playwright PNGs written instead')
}

await writeFile(
  join(outDir, 'README.txt'),
  'PNG proofs from email-template HTML (zero-clip). PDFs generated via Playwright A4 print.\n'
)
console.log('Done', outDir)
