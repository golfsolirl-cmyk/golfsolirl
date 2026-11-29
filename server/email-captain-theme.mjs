/**
 * Golf captain theme for customer-facing transactional emails.
 * Shared copy, assets, checklist, and official contact block.
 * Admin / ops alerts should not use these helpers for voice.
 */
import { GSOL_BUSINESS } from '../shared/business-details.mjs'
import { lean, leanFont, escapeHtml } from './lean-email-shell.mjs'

/** Absolute hosted crest — www host as used on the live site. */
export const EMAIL_CAPTAIN_LOGO_URL =
  'https://www.golfsolirl.com/images/newbf9f08a4-8fac-496b-8181-6f6b680d19c3.png'

/**
 * Costa fairway hero — PNG for Outlook/Gmail; hosted on golfsolirl.com.
 * Pair with webp on the marketing site; emails prefer PNG/JPG.
 */
export const EMAIL_CAPTAIN_HERO_URL =
  'https://www.golfsolirl.com/images/ge-premium-golf-fairway-coastal.png'

export const EMAIL_CAPTAIN_HERO_ALT =
  'Costa del Sol golf fairway at golden hour — open sky over the course'

/** Default customer email hero options for the lean shell. */
export const captainEmailHeroOpts = () => ({
  heroImageUrl: EMAIL_CAPTAIN_HERO_URL,
  heroImageAlt: EMAIL_CAPTAIN_HERO_ALT,
  logoUrl: EMAIL_CAPTAIN_LOGO_URL
})

/**
 * Captain's checklist — “What happens next”.
 * @param {string[]} [steps]
 * @param {string} [title]
 */
export const captainChecklistDefaultSteps = (hasItineraryDays = false) =>
  hasItineraryDays
    ? [
        'We walk your day-by-day brief — courses, stays, and transfers.',
        'An Irish desk captain comes back with clear next steps (nothing booked yet).',
        'When you are happy, we lock tee windows, rooms, and the airport run.'
      ]
    : [
        'We review the week you sketched — dates, group shape, and priorities.',
        'An Irish desk captain replies with clear next steps (nothing booked yet).',
        'When you say go, we line up golf, accommodation, and Málaga transfers.'
      ]

/**
 * HTML for captain checklist (table-safe).
 * @param {{ title?: string, steps?: string[] }} [opts]
 */
export function buildCaptainChecklistHtml(opts = {}) {
  const title = String(opts.title ?? "Captain's checklist — what happens next").trim()
  const steps = Array.isArray(opts.steps) && opts.steps.length
    ? opts.steps
    : captainChecklistDefaultSteps(false)
  const rows = steps
    .map((step, i) => {
      const n = i + 1
      const border =
        i < steps.length - 1 ? `border-bottom:1px solid ${lean.border};` : ''
      return `<tr>
  <td style="padding:10px 0;${border}vertical-align:top;width:36px;">
    <span style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;border-radius:8px;background:${lean.forest};color:#ffffff;font-size:13px;font-weight:800;font-family:${leanFont};">${n}</span>
  </td>
  <td style="padding:10px 0 10px 12px;${border}font-family:${leanFont};font-size:15px;line-height:22px;color:${lean.ink};">${escapeHtml(step)}</td>
</tr>`
    })
    .join('')

  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 0;border-collapse:separate;border:1px solid ${lean.border};border-radius:16px;overflow:hidden;background:${lean.card};">
  <tr>
    <td style="padding:18px 20px 6px;">
      <p style="margin:0;font-size:12px;line-height:18px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${lean.forestSoft};font-family:${leanFont};">${escapeHtml(title)}</p>
    </td>
  </tr>
  <tr>
    <td style="padding:4px 20px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${rows}</table>
    </td>
  </tr>
</table>`
}

/**
 * Official contact block — voice, WhatsApp, email, postal, company no.
 * Facts only from GSOL_BUSINESS.
 */
export function buildCaptainContactBlockHtml() {
  const b = GSOL_BUSINESS
  const line = (label, valueHtml) =>
    `<tr>
  <td style="padding:8px 0;font-family:${leanFont};font-size:13px;line-height:18px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${lean.muted};width:34%;vertical-align:top;">${escapeHtml(label)}</td>
  <td style="padding:8px 0;font-family:${leanFont};font-size:15px;line-height:22px;color:${lean.ink};vertical-align:top;">${valueHtml}</td>
</tr>`

  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 0;border-collapse:separate;border:1px solid ${lean.border};border-radius:16px;overflow:hidden;background:${lean.rowAlt};">
  <tr>
    <td style="padding:18px 20px 8px;">
      <p style="margin:0;font-size:12px;line-height:18px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${lean.forestSoft};font-family:${leanFont};">Reach the desk</p>
      <p style="margin:6px 0 0;font-size:15px;line-height:22px;color:${lean.body};font-family:${leanFont};">${escapeHtml(b.brandName)} · Irish-owned Costa del Sol golf travel</p>
    </td>
  </tr>
  <tr>
    <td style="padding:4px 20px 18px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
        ${line(
          'Ireland',
          `<a href="tel:${escapeHtml(b.irishPhoneTel)}" style="color:${lean.ink};font-weight:700;text-decoration:none;">${escapeHtml(b.irishPhoneDisplay)}</a>`
        )}
        ${line(
          'Spain',
          `<a href="tel:${escapeHtml(b.spanishPhoneTel)}" style="color:${lean.ink};font-weight:700;text-decoration:none;">${escapeHtml(b.spanishPhoneDisplay)}</a>`
        )}
        ${line(
          'WhatsApp',
          `<a href="${escapeHtml(b.whatsappHref)}" style="color:${lean.forestSoft};font-weight:700;text-decoration:none;">${escapeHtml(b.whatsappDisplay)}</a>`
        )}
        ${line(
          'Email',
          `<a href="mailto:${escapeHtml(b.email)}" style="color:${lean.forestSoft};font-weight:700;text-decoration:none;">${escapeHtml(b.email)}</a>`
        )}
        ${line(
          'Address',
          `${escapeHtml(b.brandName)}<br>${escapeHtml(b.address.streetAddress)}<br>${escapeHtml(`${b.address.addressLocality}, ${b.address.addressRegion}`)}<br>${escapeHtml(b.address.postalCode)}<br>Co. ${escapeHtml(b.companyRegistrationNumber)}`
        )}
      </table>
    </td>
  </tr>
</table>`
}

/** Plain-text contact block for multipart alternatives. */
export function buildCaptainContactBlockPlain() {
  const b = GSOL_BUSINESS
  return [
    'Reach the desk',
    `${b.brandName} · Irish-owned Costa del Sol golf travel`,
    `Ireland ${b.irishPhoneDisplay}`,
    `Spain ${b.spanishPhoneDisplay}`,
    `WhatsApp ${b.whatsappDisplay}`,
    b.email,
    `${b.brandName}, ${b.address.streetAddress}, ${b.address.addressLocality}, ${b.address.addressRegion}, ${b.address.postalCode}`,
    `Co. ${b.companyRegistrationNumber}`
  ].join('\n')
}

/**
 * Rough HTML → plain text for multipart alternatives.
 * @param {string} html
 */
export function htmlToEmailPlainText(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/h1>/gi, '\n\n')
    .replace(/<\/td>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Subject helpers — warm captain voice, not cheesy. */
export const captainSubjects = {
  enquiryConfirmation: (enquiryId) =>
    `Captain, your Costa del Sol week is on the tee sheet (${enquiryId})`,
  callbackConfirmation: (enquiryId) =>
    `Captain, we will ring you (${enquiryId})`,
  portalInvite: (enquiryId) =>
    `Captain, your trip desk is open — ${enquiryId}`,
  paymentRequest: (ref) =>
    `Captain, payment details for your week (${ref})`,
  paymentReceipt: (ref) =>
    `Captain, payment received — thank you (${ref})`,
  quoteReady: (ref) =>
    `Captain, your Costa del Sol quote is ready (${ref})`,
  invoiceReady: (ref) =>
    `Captain, your invoice is ready (${ref})`,
  transferPaymentReady: (fullUpfront, pct) =>
    fullUpfront
      ? 'Captain, your transfer is ready to pay'
      : `Captain, ${pct}% deposit for your transfer`,
  transferDepositThanks: (paidTxt) =>
    `Captain, deposit received (${paidTxt})`,
  transferPaidFull: (paidTxt) =>
    paidTxt
      ? `Captain, paid in full (${paidTxt})`
      : 'Captain, your trip is paid in full',
  balanceDue: (balanceTxt) =>
    `Captain, please pay your balance (${balanceTxt})`,
  formAutoresponse: (enquiryId) =>
    enquiryId
      ? `Captain, we have your brief (${enquiryId})`
      : 'Captain, we have your brief'
}
