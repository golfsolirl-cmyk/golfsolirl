import { createEnquiryReferenceId } from '../shared/document-templates.mjs'

const normalizeEmail = (e) => (typeof e === 'string' ? e.trim().toLowerCase() : '')

/** Neutral copy for blocked public submissions — never reveal the block. */
export const BLOCKED_EMAIL_PUBLIC_MESSAGE =
  "We couldn't process this request. Please contact info@golfsolirl.com."

/**
 * @param {import('@supabase/supabase-js').SupabaseClient} sb service-role client
 * @param {string} email
 * @returns {Promise<string | null>} stable account_reference_id or null if email invalid
 */
export const ensureEmailAccountAnchor = async (sb, email) => {
  const em = normalizeEmail(email)
  if (!em || !em.includes('@')) {
    return null
  }

  const { data: existing, error: exErr } = await sb
    .from('email_account_anchors')
    .select('account_reference_id')
    .eq('email', em)
    .maybeSingle()

  if (exErr) {
    console.error('[email-address-registry] anchor select failed:', exErr.message)
    return null
  }
  if (existing?.account_reference_id) {
    return String(existing.account_reference_id)
  }

  const ref = createEnquiryReferenceId()
  const { error: insErr } = await sb.from('email_account_anchors').insert({
    email: em,
    account_reference_id: ref
  })

  if (!insErr) {
    return ref
  }

  if (String(insErr.code) === '23505') {
    const { data: again } = await sb.from('email_account_anchors').select('account_reference_id').eq('email', em).maybeSingle()
    if (again?.account_reference_id) {
      return String(again.account_reference_id)
    }
  }

  console.error('[email-address-registry] anchor insert failed:', insErr.message)
  return null
}

const missingRelation = (error) =>
  /schema cache|does not exist|could not find the table/i.test(String(error?.message || ''))

/**
 * True when the email is on blocked_emails or legacy auth_email_blocks.
 * @param {import('@supabase/supabase-js').SupabaseClient} sb
 * @param {string} email
 */
export const isAuthEmailBlocked = async (sb, email) => {
  const em = normalizeEmail(email)
  if (!em || !em.includes('@')) {
    return false
  }

  const primary = await sb.from('blocked_emails').select('email').eq('email', em).maybeSingle()
  if (!primary.error && primary.data?.email) {
    return true
  }
  if (primary.error && !missingRelation(primary.error)) {
    console.warn('[email-address-registry] blocked_emails check failed:', primary.error.message)
  }

  const legacy = await sb.from('auth_email_blocks').select('email').eq('email', em).maybeSingle()
  if (legacy.error) {
    if (!missingRelation(legacy.error)) {
      console.warn('[email-address-registry] auth_email_blocks check failed:', legacy.error.message)
    }
    return false
  }
  return Boolean(legacy.data?.email)
}

/**
 * Reject blocked customer emails with a neutral public message (no emails should be sent after this).
 * @param {import('@supabase/supabase-js').SupabaseClient} sb
 * @param {string} email
 */
export const assertCustomerEmailAllowed = async (sb, email) => {
  if (await isAuthEmailBlocked(sb, email)) {
    const err = new Error(BLOCKED_EMAIL_PUBLIC_MESSAGE)
    err.statusCode = 403
    err.code = 'EMAIL_NOT_PROCESSED'
    throw err
  }
}

/**
 * @param {import('@supabase/supabase-js').SupabaseClient} sb
 * @param {{ email: string; reason?: string; blockedBy?: string }} input
 */
export const blockCustomerEmail = async (sb, input) => {
  const em = normalizeEmail(input?.email)
  if (!em || !em.includes('@')) {
    const err = new Error('Enter a valid email address.')
    err.statusCode = 400
    throw err
  }
  const reason = typeof input?.reason === 'string' ? input.reason.trim().slice(0, 500) : ''
  const blockedBy = typeof input?.blockedBy === 'string' ? input.blockedBy.trim().slice(0, 180) : ''
  const now = new Date().toISOString()

  const { error } = await sb.from('blocked_emails').upsert(
    {
      email: em,
      reason,
      blocked_by: blockedBy,
      blocked_at: now
    },
    { onConflict: 'email' }
  )
  if (error) {
    if (missingRelation(error)) {
      const err = new Error(
        'Apply migration 20261130150000_customer_lookup_email_lower_indexes.sql to enable email blocking.'
      )
      err.statusCode = 503
      throw err
    }
    const err = new Error(error.message)
    err.statusCode = 500
    throw err
  }

  // Keep legacy table in sync so older admin tools stay consistent.
  await sb.from('auth_email_blocks').upsert(
    { email: em, reason: reason || null, blocked_at: now },
    { onConflict: 'email' }
  )

  return { email: em, reason, blockedBy, blockedAt: now }
}

/**
 * @param {import('@supabase/supabase-js').SupabaseClient} sb
 * @param {string} email
 */
export const unblockCustomerEmail = async (sb, email) => {
  const em = normalizeEmail(email)
  if (!em || !em.includes('@')) {
    const err = new Error('Enter a valid email address.')
    err.statusCode = 400
    throw err
  }

  const { error } = await sb.from('blocked_emails').delete().eq('email', em)
  if (error && !missingRelation(error)) {
    const err = new Error(error.message)
    err.statusCode = 500
    throw err
  }

  await sb.from('auth_email_blocks').delete().eq('email', em)
  return { email: em }
}

/**
 * @param {import('@supabase/supabase-js').SupabaseClient} sb
 */
export const listBlockedCustomerEmails = async (sb) => {
  const formatDdMmYyyy = (iso) => {
    if (!iso) return ''
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return String(iso)
    const dd = String(d.getUTCDate()).padStart(2, '0')
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
    const yyyy = d.getUTCFullYear()
    return `${dd}/${mm}/${yyyy}`
  }

  /** @type {Map<string, { email: string; reason: string; blockedBy: string; blockedAt: string; blockedAtLabel: string; source: string }>} */
  const byEmail = new Map()

  const primary = await sb
    .from('blocked_emails')
    .select('email, reason, blocked_by, blocked_at')
    .order('blocked_at', { ascending: false })
    .limit(500)

  if (primary.error && !missingRelation(primary.error)) {
    const err = new Error(primary.error.message)
    err.statusCode = 500
    throw err
  }

  for (const row of primary.data || []) {
    const email = normalizeEmail(row.email)
    if (!email) continue
    byEmail.set(email, {
      email,
      reason: typeof row.reason === 'string' ? row.reason : '',
      blockedBy: typeof row.blocked_by === 'string' ? row.blocked_by : '',
      blockedAt: row.blocked_at || '',
      blockedAtLabel: formatDdMmYyyy(row.blocked_at),
      source: 'blocked_emails'
    })
  }

  const legacy = await sb
    .from('auth_email_blocks')
    .select('email, reason, blocked_at')
    .order('blocked_at', { ascending: false })
    .limit(500)

  if (!legacy.error) {
    for (const row of legacy.data || []) {
      const email = normalizeEmail(row.email)
      if (!email || byEmail.has(email)) continue
      byEmail.set(email, {
        email,
        reason: typeof row.reason === 'string' ? row.reason : '',
        blockedBy: '',
        blockedAt: row.blocked_at || '',
        blockedAtLabel: formatDdMmYyyy(row.blocked_at),
        source: 'auth_email_blocks'
      })
    }
  }

  return [...byEmail.values()].sort((a, b) => (a.blockedAt < b.blockedAt ? 1 : -1))
}
