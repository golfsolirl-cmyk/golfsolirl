/**
 * Render captain-theme customer email templates to HTML and capture
 * desktop + mobile screenshots under /opt/cursor/artifacts/email-previews/
 *
 * Usage: node scripts/render-captain-email-templates.mjs
 */
import { mkdirSync, writeFileSync, existsSync, copyFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { buildGsolCatalogEmail, GSOL_EMAIL_CATALOG } from '../server/gsol-transactional-catalog.mjs'
import { buildBrandedEnquiryEmailHtml } from '../server/branded-enquiry-email.mjs'
import { buildFormAutoresponseEmailHtml } from '../server/branded-autoresponse-email.mjs'
import { finalizeGsolEmailHtml } from '../server/email-layout.mjs'
import {
  buildTransferPaymentRequestEmail,
  buildTransferDepositThankYouEmail,
  buildTransferFullPaymentThankYouEmail,
  buildTransferBalancePayNowEmail
} from '../server/branded-transfer-payment-email.mjs'
import { captainSubjects } from '../server/email-captain-theme.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = '/opt/cursor/artifacts/email-previews'
mkdirSync(outDir, { recursive: true })

/** Serve local public images so screenshots do not depend on live CDN. */
const localAssetBase = `file://${root}/public`

const rewriteAssetsForLocal = (html) =>
  String(html)
    .replaceAll('https://www.golfsolirl.com', localAssetBase)
    .replaceAll('https://golfsolirl.com', localAssetBase)

const sampleItineraryPayload = {
  enquiryId: 'GSOL-ITIN-42',
  fullName: 'Sean OBrien',
  email: 'sean@example.com',
  phoneWhatsApp: '+353 86 851 5000',
  bestTimeToCall: 'Evenings',
  enquiryDate: '29 Nov 2026, 18:00 (Irish time)',
  interest: 'Itinerary builder · 4 nights · 3 rounds',
  formPayload: {
    form: 'itinerary_builder',
    fields: {
      _itineraryBuilder: 'yes',
      'Day 1': 'Arrive Málaga · private transfer to hotel · settle in',
      'Day 2': 'Morning tee · Los Naranjos · evening at the hotel',
      'Day 3': 'La Cala South · afternoon free · dinner nearby',
      'Day 4': 'Final round · transfer to AGP'
    }
  },
  portalPrivateUrl: 'https://www.golfsolirl.com/portal/sample-token'
}

const sampleBooking = {
  pickup_label: 'Málaga Airport (AGP)',
  dropoff_label: 'Hotel Guadalmina',
  enquiry_reference_id: 'GSOL-PAY-9X',
  admin_price_eur: 490,
  deposit_percent: 30,
  payment_mode: 'deposit'
}

const templates = []

for (const item of GSOL_EMAIL_CATALOG) {
  // Skip admin-only in visual captain QA set but still render for completeness
  const built = buildGsolCatalogEmail(item.id)
  templates.push({
    id: item.id,
    label: item.label,
    subject: built.subject,
    html: built.html,
    text: built.text
  })
}

templates.push({
  id: 'enquiry-itinerary-builder',
  label: 'Enquiry confirmation — itinerary_builder',
  subject: captainSubjects.enquiryConfirmation(sampleItineraryPayload.enquiryId),
  html: buildBrandedEnquiryEmailHtml(sampleItineraryPayload, 'customer'),
  text: ''
})

templates.push({
  id: 'form-autoresponse',
  label: 'Form autoresponse',
  subject: captainSubjects.formAutoresponse('GSOL-SAMPLE-7K2M'),
  html: finalizeGsolEmailHtml(
    buildFormAutoresponseEmailHtml({
      fullName: 'Aoife Murphy',
      email: 'aoife@example.com',
      enquiryId: 'GSOL-SAMPLE-7K2M',
      interest: '5 nights · 3 rounds · Málaga transfers'
    })
  ),
  text: ''
})

const payReq = buildTransferPaymentRequestEmail(sampleBooking, {
  accountName: 'Golf Sol Ireland',
  bankName: 'Monzo Bank',
  iban: 'IE00MONZ00000000000000',
  ibanDisplay: 'IE00 MONZ 0000 0000 0000 00',
  bic: 'MONZIE2D',
  paymentReference: 'GSOL-PAY-9X',
  amountDueLabel: '€147.00'
})
templates.push({
  id: 'transfer-payment-request',
  label: 'Transfer payment request',
  subject: payReq.subject,
  html: payReq.html,
  text: ''
})

const depositThanks = buildTransferDepositThankYouEmail(sampleBooking, 30, {
  amountPaidEur: 147,
  grossEur: 490,
  balanceEur: 343
})
templates.push({
  id: 'transfer-deposit-thanks',
  label: 'Transfer deposit thank-you',
  subject: depositThanks.subject,
  html: depositThanks.html,
  text: ''
})

const paidFull = buildTransferFullPaymentThankYouEmail(sampleBooking, { amountPaidEur: 490, grossEur: 490 })
templates.push({
  id: 'transfer-paid-full',
  label: 'Transfer paid in full',
  subject: paidFull.subject,
  html: paidFull.html,
  text: ''
})

const balance = buildTransferBalancePayNowEmail(
  sampleBooking,
  30,
  { depositPaidEur: 147, balanceEur: 343, grossEur: 490 },
  {
    accountName: 'Golf Sol Ireland',
    bankName: 'Monzo Bank',
    iban: 'IE00MONZ00000000000000',
    ibanDisplay: 'IE00 MONZ 0000 0000 0000 00',
    bic: 'MONZIE2D',
    paymentReference: 'GSOL-PAY-9X',
    amountDueLabel: '€343.00'
  }
)
templates.push({
  id: 'transfer-balance-due',
  label: 'Transfer balance due',
  subject: balance.subject,
  html: balance.html,
  text: ''
})

const index = []

for (const t of templates) {
  const safe = t.id.replace(/[^a-z0-9-_]+/gi, '-')
  const htmlPath = path.join(outDir, `${safe}.html`)
  const htmlLocal = rewriteAssetsForLocal(t.html)
  writeFileSync(htmlPath, htmlLocal, 'utf8')
  // Also keep a production-URL copy for reference
  writeFileSync(path.join(outDir, `${safe}.prod.html`), t.html, 'utf8')
  if (t.text) {
    writeFileSync(path.join(outDir, `${safe}.txt`), String(t.text), 'utf8')
  }
  index.push({ id: t.id, label: t.label, subject: t.subject, html: `${safe}.html` })
}

writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index, null, 2), 'utf8')
console.log(`Wrote ${templates.length} templates to ${outDir}`)

const browser = await chromium.launch({ headless: true })
for (const t of index) {
  const htmlPath = path.join(outDir, t.html)
  const fileUrl = `file://${htmlPath}`
  for (const [vpName, viewport] of [
    ['desktop', { width: 1280, height: 1600 }],
    ['mobile', { width: 390, height: 1200 }]
  ]) {
    const context = await browser.newContext({ viewport })
    const page = await context.newPage()
    await page.goto(fileUrl, { waitUntil: 'load', timeout: 60000 })
    await page.waitForTimeout(400)
    const shot = path.join(outDir, `${t.id.replace(/[^a-z0-9-_]+/gi, '-')}-${vpName}.png`)
    await page.screenshot({ path: shot, fullPage: true })
    await context.close()
    console.log('shot', shot)
  }
}
await browser.close()

// Copy a few hero shots up to artifacts root for easy PR embedding
const highlights = [
  'enquiry-customer-desktop.png',
  'enquiry-customer-mobile.png',
  'enquiry-itinerary-builder-desktop.png',
  'enquiry-itinerary-builder-mobile.png',
  'payment-request-desktop.png',
  'payment-request-mobile.png',
  'transfer-payment-request-desktop.png',
  'portal-access-desktop.png'
]
for (const name of highlights) {
  const src = path.join(outDir, name)
  if (existsSync(src)) {
    copyFileSync(src, path.join('/opt/cursor/artifacts', `email-${name}`))
  }
}

console.log('done')
