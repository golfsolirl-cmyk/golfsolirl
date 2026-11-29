/**
 * Auto-response emails for Golf Sol Ireland:
 * 1. Form submission confirmation (enquiry / contact / quote)
 * 2. Sign-in / magic link notification
 *
 * Uses the unified branded shell via `buildGsolTransactionalEmail`.
 */
import { buildGsolTransactionalEmail, finalizeGsolEmailHtml } from './email-layout.mjs'
import {
  emailFonts,
  escapeHtml,
  gs,
  ctaGold,
  phoneIrelandDisplay,
  phoneIrelandHref
} from './branded-email-shell.mjs'
import {
  buildCaptainChecklistHtml,
  buildCaptainContactBlockHtml,
  captainEmailHeroOpts,
  captainSubjects
} from './email-captain-theme.mjs'

/**
 * Form auto-response — sent immediately when a visitor submits any form.
 * @param {{ fullName: string, email: string, enquiryId?: string, interest?: string }} data
 */
export function buildFormAutoresponseEmailHtml(data) {
  const firstName = escapeHtml((data.fullName || '').split(' ')[0] || 'Captain')
  const refHtml = data.enquiryId
    ? `<p style="margin:20px 0 0 0;font-family:${emailFonts.sans};font-size:13px;line-height:1.6;color:${gs.muted};">Your reference: <strong style="color:${gs.text};font-weight:800;letter-spacing:0.02em;">${escapeHtml(data.enquiryId)}</strong></p>`
    : ''

  const interestHtml = data.interest
    ? `<tr>
        <td style="padding:22px 0 0 0;">
          <table role="presentation" border="0" width="100%" cellpadding="0" cellspacing="0" style="background:${gs.rowA};border-radius:16px;border:1px solid ${gs.border};">
            <tr>
              <td style="padding:20px 24px;font-family:${emailFonts.sans};font-size:13px;line-height:1.65;color:${gs.muted};">
                <p style="margin:0;font-size:10px;font-weight:800;letter-spacing:0.2em;text-transform:uppercase;color:${gs.green};">Your brief</p>
                <p style="margin:10px 0 0 0;color:${gs.text};font-weight:600;">${escapeHtml(data.interest)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : ''

  const bodyHtml = `
    <p style="margin:0;font-family:${emailFonts.sans};font-size:16px;line-height:1.75;color:${gs.text};font-weight:600;">
      Captain ${firstName},
    </p>
    <p style="margin:18px 0 0 0;font-family:${emailFonts.sans};font-size:15px;line-height:1.75;color:${gs.text};">
      Your brief is on the tee sheet. An Irish desk captain will come back shortly — usually within a couple of hours during business hours.
    </p>
    ${refHtml}
    <table role="presentation" border="0" width="100%" cellpadding="0" cellspacing="0">
      ${interestHtml}
    </table>
    ${buildCaptainChecklistHtml({
      steps: [
        'We review the week you sketched and any notes you left.',
        'You get a clear reply from Ireland — courses, stays, transfers as needed.',
        'When you are happy, your trip desk opens with the full plan.'
      ]
    })}
    ${buildCaptainContactBlockHtml()}
    <p style="margin:28px 0 0 0;font-family:${emailFonts.sans};font-size:14px;line-height:1.65;color:${gs.muted};">
      Looking forward to lining up a smooth Costa del Sol week for your group.
    </p>
    <p style="margin:18px 0 0 0;font-family:${emailFonts.sans};font-size:15px;line-height:1.5;color:${gs.text};font-weight:700;">
      Golf Sol Ireland
    </p>`

  const hero = captainEmailHeroOpts()
  return buildGsolTransactionalEmail({
    documentTitle: captainSubjects.formAutoresponse(data.enquiryId),
    preheader: `Captain ${firstName} — your Costa del Sol brief is on the tee sheet.`,
    heroKicker: 'Golf Sol Ireland',
    heroTitle: 'Brief received, Captain',
    heroLead: 'Your Costa del Sol week is one step closer. Here is what happens next.',
    heroMetaHtml: data.enquiryId
      ? `<p style="margin:0;font-family:${emailFonts.sans};font-size:13px;color:rgba(255,255,255,0.9);">Reference: <strong>${escapeHtml(data.enquiryId)}</strong></p>`
      : '',
    bodyHtml,
    ...hero
  })
}

/**
 * Sign-in / magic link email — sent when a user logs in or accesses their portal.
 * @param {{ fullName: string, email: string, magicLink: string, enquiryId?: string }} data
 */
export function buildSignInEmailHtml(data) {
  const firstName = escapeHtml((data.fullName || '').split(' ')[0] || 'Captain')
  const refHtml = data.enquiryId
    ? `<p style="margin:16px 0 0 0;font-family:${emailFonts.sans};font-size:13px;line-height:1.6;color:${gs.muted};">Trip reference: <strong style="color:${gs.text};font-weight:800;">${escapeHtml(data.enquiryId)}</strong></p>`
    : ''

  const bodyHtml = `
    <p style="margin:0;font-family:${emailFonts.sans};font-size:16px;line-height:1.75;color:${gs.text};font-weight:600;">
      Captain ${firstName},
    </p>
    <p style="margin:18px 0 0 0;font-family:${emailFonts.sans};font-size:15px;line-height:1.75;color:${gs.text};">
      Use the button below to sign in to your Golf Sol Ireland trip desk. This link is valid for 60 minutes and can only be used once.
    </p>
    ${refHtml}
    <table role="presentation" border="0" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center" style="padding:32px 0;">
          <a href="${escapeHtml(data.magicLink)}" style="${ctaGold}" target="_blank">Sign in to your trip desk</a>
        </td>
      </tr>
    </table>
    <table role="presentation" border="0" width="100%" cellpadding="0" cellspacing="0" style="background:${gs.rowA};border-radius:16px;border:1px solid ${gs.border};">
      <tr>
        <td style="padding:22px 26px;font-family:${emailFonts.sans};font-size:13px;line-height:1.65;color:${gs.muted};">
          <p style="margin:0;font-size:10px;font-weight:800;letter-spacing:0.2em;text-transform:uppercase;color:${gs.green};">Your trip desk</p>
          <p style="margin:10px 0 0 0;color:${gs.text};font-weight:500;">
            View your itinerary, transfer details, golf course selections, and accommodation — all in one place.
          </p>
        </td>
      </tr>
    </table>
    ${buildCaptainContactBlockHtml()}
    <p style="margin:24px 0 0 0;font-family:${emailFonts.sans};font-size:13px;line-height:1.65;color:${gs.muted};">
      If you didn't request this sign-in link, you can safely ignore this email. If you need help, reply to this email or call us at <a href="${phoneIrelandHref}" style="color:${gs.green};font-weight:700;text-decoration:none;">${phoneIrelandDisplay}</a>.
    </p>
    <p style="margin:20px 0 0 0;font-family:${emailFonts.sans};font-size:14px;line-height:1.5;color:${gs.text};font-weight:700;">
      Golf Sol Ireland
    </p>`

  const hero = captainEmailHeroOpts()
  return buildGsolTransactionalEmail({
    documentTitle: 'Captain, sign in to your trip desk',
    preheader: `Captain ${firstName} — your secure sign-in link for Golf Sol Ireland.`,
    heroKicker: 'Golf Sol Ireland',
    heroTitle: 'Sign in to your trip desk',
    heroLead: 'Tap the button below to open your personalised trip dashboard.',
    heroMetaHtml: '',
    bodyHtml,
    ...hero
  })
}

/** Finalize helper for callers that still expect raw shell output. */
export function finalizeFormAutoresponseEmailHtml(data) {
  return finalizeGsolEmailHtml(buildFormAutoresponseEmailHtml(data))
}
