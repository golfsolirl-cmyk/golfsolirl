import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { assertApiRateLimit } from './api-rate-limit.mjs'
import { isAuthEmailBlocked } from './email-address-registry.mjs'
import {
  buildGsolTransactionalEmail,
  escapeHtml,
  finalizeGsolEmailHtml,
  getGsolSiteUrl,
  leanFont
} from './email-layout.mjs'
import { resolveResendToAddress } from './resend-delivery-email.mjs'
import { collectReferencesForEmail } from './portal-forgot-reference-lookup.mjs'

export { collectReferencesForEmail, escapeIlikeLiteral } from './portal-forgot-reference-lookup.mjs'

/** Same neutral copy whether or not the email exists / is blocked / has refs. */
export const FORGOT_REFERENCE_NEUTRAL_MESSAGE =
  "If that email matches a booking, we've sent your reference number."

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

const normalizeEmail = (e) => (typeof e === 'string' ? e.trim().toLowerCase() : '')

/**
 * @param {Array<{ reference: string; bookingDate: string | null }>} rows
 * @param {string} portalLoginUrl
 */
const buildForgotReferenceEmailHtml = (rows, portalLoginUrl) => {
  const listHtml = rows
    .map((row) => {
      const dateBit = row.bookingDate
        ? ` <span style="color:#4a6356;">· booking ${escapeHtml(row.bookingDate)}</span>`
        : ''
      return `<li style="margin:0 0 10px;font-family:${leanFont};font-size:16px;line-height:1.5;color:#0b4934;"><strong style="font-family:ui-monospace,monospace;letter-spacing:0.04em;">${escapeHtml(row.reference)}</strong>${dateBit}</li>`
    })
    .join('')

  const bodyHtml = `
    <p style="margin:0 0 14px;font-family:${leanFont};font-size:15px;line-height:1.75;color:#1a2e24;">
      Here ${rows.length === 1 ? 'is the Golf Sol Ireland reference' : 'are the Golf Sol Ireland references'} linked to this email.
    </p>
    <ul style="margin:0 0 18px;padding-left:1.25rem;">
      ${listHtml}
    </ul>
    <p style="margin:0 0 18px;font-family:${leanFont};font-size:15px;line-height:1.75;color:#1a2e24;">
      Use your email and reference to open your trip desk.
    </p>
    <p style="margin:0;">
      <a href="${escapeHtml(portalLoginUrl)}" style="display:inline-block;background:#0b4934;color:#ffffff;font-family:${leanFont};font-size:15px;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:12px;">
        Open portal login
      </a>
    </p>
  `

  return buildGsolTransactionalEmail({
    documentTitle: 'Your Golf Sol Ireland reference',
    preheader: 'Your booking reference for the client portal.',
    heroKicker: 'Golf Sol Ireland',
    heroTitle: 'Your reference number',
    heroLead: 'Use this with your email to open your trip desk.',
    bodyHtml
  })
}

/**
 * POST /api/portal-forgot-reference — always returns the same neutral message.
 * @param {{ email?: string }} payload
 * @param {NodeJS.ProcessEnv} env
 * @param {{ clientIp?: string }} meta
 */
export const handlePortalForgotReference = async (payload = {}, env = process.env, meta = {}) => {
  const emailNorm = normalizeEmail(payload.email)
  const ip = typeof meta.clientIp === 'string' && meta.clientIp.trim() ? meta.clientIp.trim() : 'unknown'
  const ok = { message: FORGOT_REFERENCE_NEUTRAL_MESSAGE, ok: true }

  // Rate-limit even invalid emails / blocked addresses. Always return the same 200 body.
  try {
    assertApiRateLimit('portal-forgot-ref-ip', ip, env, {
      max: 3,
      windowMs: 3_600_000,
      message: FORGOT_REFERENCE_NEUTRAL_MESSAGE
    })
    if (emailNorm) {
      assertApiRateLimit('portal-forgot-ref-email', emailNorm, env, {
        max: 3,
        windowMs: 3_600_000,
        message: FORGOT_REFERENCE_NEUTRAL_MESSAGE
      })
    }
  } catch (err) {
    if (err && typeof err === 'object' && 'statusCode' in err && err.statusCode === 429) {
      return ok
    }
    throw err
  }

  if (!emailNorm || !isValidEmail(emailNorm)) {
    return ok
  }

  const url = env.SUPABASE_URL?.trim()
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const resendKey = env.RESEND_API_KEY?.trim()
  const fromEmail = env.RESEND_FROM_EMAIL?.trim()

  if (!url || !serviceKey) {
    console.error('[portal-forgot-reference] Supabase not configured')
    return ok
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  })

  if (await isAuthEmailBlocked(admin, emailNorm)) {
    return ok
  }

  let rows = []
  try {
    rows = await collectReferencesForEmail(admin, emailNorm)
  } catch (e) {
    console.error('[portal-forgot-reference] lookup failed', e instanceof Error ? e.message : e)
    return ok
  }

  if (rows.length === 0) {
    return ok
  }

  if (!resendKey || !fromEmail) {
    console.error('[portal-forgot-reference] Resend not configured — skipping send')
    return ok
  }

  const site = getGsolSiteUrl().replace(/\/+$/, '')
  const portalLoginUrl = `${site}/portal`
  const htmlRaw = buildForgotReferenceEmailHtml(rows, portalLoginUrl)
  const html = finalizeGsolEmailHtml(htmlRaw)
  const to = resolveResendToAddress(emailNorm, env)

  try {
    const resend = new Resend(resendKey)
    const { error } = await resend.emails.send({
      from: fromEmail,
      to: [to],
      subject: 'Golf Sol Ireland — your reference number',
      html
    })
    if (error) {
      console.error('[portal-forgot-reference] resend', error.message ?? error)
    }
  } catch (e) {
    console.error('[portal-forgot-reference] send failed', e instanceof Error ? e.message : e)
  }

  return ok
}
