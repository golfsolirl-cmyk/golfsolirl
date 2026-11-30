import assert from 'node:assert/strict'
import { buildBrandedDriverAssignmentEmail, DRIVER_PASS_QR_CONTENT_ID } from '../server/branded-driver-assignment-email.mjs'
import { generateDriverPassQrPng } from '../server/driver-pass-qr.mjs'

const passUrl = 'https://www.golfsolirl.com/pass/' + 'a'.repeat(48)
const qrPng = await generateDriverPassQrPng(passUrl, { width: 120 })
const qrDataUri = `data:image/png;base64,${qrPng.toString('base64')}`

const { subject, html } = buildBrandedDriverAssignmentEmail({
  driverName: 'Martin',
  adminNote: 'Meet at arrivals hall B.',
  customerFirstName: 'Patrick',
  customerMobile: '+353 86 000 0000',
  bookingRef: 'GSI-TEST-001',
  paymentStatus: 'paid',
  passUrl,
  qrImgSrc: `cid:${DRIVER_PASS_QR_CONTENT_ID}`,
  transferLegs: [
    {
      dateLabel: 'Mon 12 Jan 2026',
      pickupTimeLabel: '14:30',
      pickup: 'Málaga AGP',
      dropoff: 'Marbella hotel',
      passengers: 4,
      flightNumber: 'FR1234'
    }
  ]
})

assert.match(subject, /GSI-TEST-001/)
assert.match(html, /Patrick/)
assert.match(html, /\+353 86 000 0000/)
assert.match(html, /Paid in full/)
assert.match(html, /pass\//)
assert.match(html, /cid:gsol-driver-pass-qr/)
assert.doesNotMatch(html, /€|EUR|euro/i)
assert.doesNotMatch(html, /\@.*\.com/i) // no guest email
assert.doesNotMatch(html, /Surname|Last name/i)

const preview = buildBrandedDriverAssignmentEmail({
  customerFirstName: 'Pat',
  customerMobile: '+34 600 000 000',
  bookingRef: 'GSI-X',
  paymentStatus: 'deposit',
  passUrl,
  qrImgSrc: qrDataUri,
  transferLegs: [
    { pickup: 'A', dropoff: 'B', pickupTimeLabel: 'ASAP', dateLabel: 'Today', passengers: 2 }
  ]
})
assert.match(preview.html, /Deposit received/)
assert.match(preview.html, /data:image\/png;base64,/)

console.log('verify-driver-assignment-email: ok')