import { ctaGreen, emailFonts, gs } from './branded-email-shell.mjs'
import { buildGsolTransactionalEmail, finalizeGsolEmailHtml } from './email-layout.mjs'

/** Inline QR attachment for Resend (`cid:` in HTML). */
export const DRIVER_PASS_QR_CONTENT_ID = 'gsol-driver-pass-qr'

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')

const paymentStatusLabel = (raw) => {
  const p = String(raw ?? 'unpaid').toLowerCase()
  if (p === 'paid') return 'Paid in full'
  if (p === 'deposit') return 'Deposit received'
  return 'Payment pending'
}

const legRowsHtml = (legs) => {
  const list = Array.isArray(legs) ? legs.filter(Boolean) : []
  if (!list.length) {
    return ''
  }
  const cards = list
    .map((leg, i) => {
      const rows = []
      if (leg.dateLabel) {
        rows.push(
          `<tr><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:13px;color:#6b7280;width:38%;">Date</td><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:14px;font-weight:600;color:${gs.text};text-align:right;">${esc(leg.dateLabel)}</td></tr>`
        )
      }
      if (leg.pickupTimeLabel) {
        rows.push(
          `<tr><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:13px;color:#6b7280;">Pickup time</td><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:14px;font-weight:600;color:${gs.text};text-align:right;">${esc(leg.pickupTimeLabel)}</td></tr>`
        )
      }
      rows.push(
        `<tr><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:13px;color:#6b7280;">Pickup</td><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:14px;font-weight:600;color:${gs.text};text-align:right;">${esc(leg.pickup)}</td></tr>`,
        `<tr><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:13px;color:#6b7280;">Drop-off</td><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:14px;font-weight:600;color:${gs.text};text-align:right;">${esc(leg.dropoff)}</td></tr>`
      )
      if (leg.passengers != null && Number.isFinite(leg.passengers)) {
        rows.push(
          `<tr><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:13px;color:#6b7280;">Passengers</td><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:14px;font-weight:600;color:${gs.text};text-align:right;">${esc(String(leg.passengers))}</td></tr>`
        )
      }
      if (leg.flightNumber) {
        rows.push(
          `<tr><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:13px;color:#6b7280;">Flight</td><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:14px;font-weight:600;color:${gs.text};text-align:right;">${esc(leg.flightNumber)}</td></tr>`
        )
      }
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:${i ? '12px' : '0'} 0 0 0;border-collapse:collapse;background:${i % 2 ? gs.rowB : gs.rowA};border:1px solid rgba(13,61,46,0.1);border-radius:12px;">
        <tr><td style="padding:14px 16px;">
          <p style="margin:0 0 8px 0;font-family:${emailFonts.sans};font-size:11px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:${gs.green};">Transfer ${esc(String(i + 1))}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${rows.join('')}</table>
        </td></tr>
      </table>`
    })
    .join('')

  return `<p style="margin:0 0 10px 0;font-family:${emailFonts.sans};font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#6b7280;">Transfer runs</p>${cards}`
}

/**
 * Driver assignment — logistics only (no prices, guest surname, or client email).
 * @param {{
 *   driverName?: string | null
 *   adminNote?: string | null
 *   customerFirstName: string
 *   customerMobile: string
 *   bookingRef: string
 *   paymentStatus: string
 *   passUrl: string
 *   driverModeUrl?: string | null
 *   qrImgSrc: string
 *   transferLegs: Array<{
 *     dateLabel?: string
 *     pickupTimeLabel?: string
 *     pickup: string
 *     dropoff: string
 *     passengers?: number | null
 *     flightNumber?: string | null
 *   }>
 * }} input
 */
export const buildBrandedDriverAssignmentEmail = (input) => {
  const first = esc((input.customerFirstName || 'Guest').trim() || 'Guest')
  const mobile = esc((input.customerMobile || '—').trim() || '—')
  const ref = esc((input.bookingRef || '').trim() || '—')
  const pay = esc(paymentStatusLabel(input.paymentStatus))
  const passUrl = esc(input.passUrl)
  const driverModeUrl = esc(String(input.driverModeUrl || input.passUrl || '').trim() || input.passUrl)
  const qrSrc = esc(input.qrImgSrc)
  const driverLine =
    input.driverName && String(input.driverName).trim()
      ? `Hi ${esc(String(input.driverName).trim())}, here is your Golf Sol Costa transfer job.`
      : 'Hi, here is your Golf Sol Costa transfer job.'

  const noteBlock =
    input.adminNote && String(input.adminNote).trim()
      ? `<p style="margin:16px 0 0 0;font-family:${emailFonts.sans};font-size:14px;line-height:1.65;color:${gs.text};padding:14px 16px;background:${gs.rowA};border-radius:12px;border-left:4px solid ${gs.gold};"><strong>Note from dispatch:</strong> ${esc(String(input.adminNote).trim().slice(0, 2000))}</p>`
      : ''

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-family:${emailFonts.sans};font-size:15px;line-height:1.75;color:${gs.text};">${driverLine}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px 0;border-collapse:collapse;background:${gs.rowA};border-radius:12px;border:1px solid rgba(13,61,46,0.1);">
      <tr><td style="padding:16px 18px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
          <tr><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:13px;color:#6b7280;">Guest (first name)</td><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:14px;font-weight:700;color:${gs.text};text-align:right;">${first}</td></tr>
          <tr><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:13px;color:#6b7280;">Guest mobile</td><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:14px;font-weight:700;color:${gs.text};text-align:right;">${mobile}</td></tr>
          <tr><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:13px;color:#6b7280;">Booking ref</td><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:14px;font-weight:700;color:${gs.text};text-align:right;">${ref}</td></tr>
          <tr><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:13px;color:#6b7280;">Payment</td><td style="padding:6px 0;font-family:${emailFonts.sans};font-size:14px;font-weight:700;color:${gs.text};text-align:right;">${pay}</td></tr>
        </table>
      </td></tr>
    </table>
    ${legRowsHtml(input.transferLegs)}
    ${noteBlock}
    <p style="margin:18px 0 0 0;font-family:${emailFonts.sans};font-size:14px;line-height:1.7;color:${gs.text};">Open <strong>driver mode</strong> once on this phone, then scan the guest QR at pickup to confirm.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0 0;border-collapse:collapse;">
      <tr><td align="center" style="padding:0 0 12px 0;">
        <a href="${driverModeUrl}" style="${ctaGreen}">Open driver mode</a>
      </td></tr>
      <tr><td align="center" style="padding:0 0 14px 0;">
        <a href="${passUrl}" style="font-family:${emailFonts.sans};font-size:14px;font-weight:700;color:${gs.green};text-decoration:underline;">View guest trip pass</a>
      </td></tr>
      <tr><td align="center" style="padding:0;">
        <img src="${qrSrc}" alt="QR code — guest trip pass" width="200" height="200" style="display:block;border:0;max-width:200px;height:auto;" />
      </td></tr>
      <tr><td align="center" style="padding:10px 0 0 0;font-family:${emailFonts.sans};font-size:12px;line-height:1.5;color:#6b7280;">
        Guest QR opens live payment status · <a href="${passUrl}" style="color:${gs.green};font-weight:700;text-decoration:none;">${passUrl}</a>
      </td></tr>
    </table>`

  const subject = `Golf Sol transfer job — ${(input.bookingRef || 'trip').trim()}`
  const heroLead = `Transfer logistics for ref ${(input.bookingRef || '').trim() || '—'} · guest ${first} · ${pay}.`

  const htmlRaw = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: heroLead.slice(0, 120),
    heroKicker: 'Driver desk',
    heroTitle: 'Your transfer assignment',
    heroLead,
    heroMetaHtml: `<p style="margin:0;font-family:${emailFonts.sans};font-size:13px;line-height:1.5;color:rgba(255,255,255,0.88);">Payment status: <strong>${pay}</strong></p>`,
    bodyHtml
  })

  return { subject, html: finalizeGsolEmailHtml(htmlRaw) }
}