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

/** Same neutral copy whether or not the email exists / is blocked / has refs. */
export const FORGOT_REFERENCE_NEUTRAL_MESSAGE =
  "If that email matches a booking, we've sent your reference number."

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

const normalizeEmail = (e) => (typeof e === 'string' ? e.trim().toLowerCase() : '')

const pad2 = (n) => String(n).padStart(2, '0')

/** Calendar date → DD/MM/YYYY (Ireland). */
const formatDateDdMmYyyy = (input) => {
  if (!input) return null
  const s = String(input).trim()
  if (!s) return null
  const ymd = s.slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    const [y, m, d] = ymd.split('-').map(Number)
    if (!y || !m || !d) return null
    return `${pad2(d)}/${pad2(m)}/${y}`
  }
  const dt = new Date(s)
  if (Number.isNaN(dt.getTime())) return null
  return `${pad2(dt.getUTCDate())}/${pad2(dt.getUTCMonth() + 1)}/${dt.getUTCFullYear()}`
}

/**
 * Collect real GSI / account references for an email (case-insensitive).
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 * @param {string} emailNorm
 * @returns {Promise<Array<{ reference: string; bookingDate: string | null }>>}
 */
const collectReferencesForEmail = async (admin, emailNorm) => {
  /** @type {Map<string, string | null>} */
  const byRef = new Map()

  const remember = (refRaw, dateRaw) => {
    const ref = typeof refRaw === 'string' ? refRaw.trim().toUpperCase() : ''
    if (!ref) return
    const date = formatDateDdMmYyyy(dateRaw)
    const prev = byRef.get(ref)
    if (!prev) {
      byRef.set(ref, date)
      return
    }
    // Prefer earliest known booking date when both exist
    if (date && prev) {
      const [pd, pm, py] = prev.split('/').map(Number)
      const [dd, dm, dy] = date.split('/').map(Number)
      const prevTs = Date.UTC(py, pm - 1, pd)
      const nextTs = Date.UTC(dy, dm - 1, dd)
      if (nextTs < prevTs) byRef.set(ref, date)
    } else if (date && !prev) {
      byRef.set(ref, date)
    }
  }

  const [profilesRes, enquiriesRes, anchorsRes, transfersRes] = await Promise.all([
    admin
      .from('profiles')
      .select('account_reference_id, created_at, email')
      .ilike('email', emailNorm)
      .limit(20),
    admin
      .from('enquiries')
      .select('reference_id, created_at, email')
      .ilike('email', emailNorm)
      .order('created_at', { ascending: true })
      .limit(40),
    admin
      .from('email_account_anchors')
      .select('account_reference_id, email, created_at')
      .eq('email', emailNorm)
      .limit(10),
    admin
      .from('transfer_bookings')
      .select('enquiry_reference_id, created_at, scheduled_at, client_email')
      .ilike('client_email', emailNorm)
      .order('created_at', { ascending: true })
      .limit(40)
  ])

  if (!profilesRes.error && profilesRes.data) {
    for (const row of profilesRes.data) {
      remember(row.account_reference_id, row.created_at)
    }
  }

  if (!enquiriesRes.error && enquiriesRes.data) {
    for (const row of enquiriesRes.data) {
      remember(row.reference_id, row.created_at)
    }
  }

  if (!anchorsRes.error && anchorsRes.data) {
    for (const row of anchorsRes.data) {
      remember(row.account_reference_id, row.created_at)
    }
  }

  if (!transfersRes.error && transfersRes.data) {
    for (const row of transfersRes.data) {
      remember(row.enquiry_reference_id, row.scheduled_at || row.created_at)
    }
  }

  return [...byRef.entries()]
    .map(([reference, bookingDate]) => ({ reference, bookingDate }))
    .sort((a, b) => a.reference.localeCompare(b.reference))
}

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
