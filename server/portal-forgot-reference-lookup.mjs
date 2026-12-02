/**
 * Exact email lookup for “forgot my reference”.
 * No Supabase import so the matcher can be tested without the client SDK.
 */

/**
 * Postgres ILIKE treats `_` as one character and `%` as any run. PostgREST also
 * treats `*` as a wildcard. A forgot-reference lookup must be the submitted
 * address only — `mary_smith@…` must not receive `mary.smith@…`'s booking reference.
 *
 * @param {string} value
 */
export const escapeIlikeLiteral = (value) =>
  String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .replace(/\*/g, '\\*')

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
 * Collect real GSI / account references for an email (case-insensitive exact match).
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 * @param {string} emailNorm
 * @returns {Promise<Array<{ reference: string; bookingDate: string | null }>>}
 */
export const collectReferencesForEmail = async (admin, emailNorm) => {
  /** @type {Map<string, string | null>} */
  const byRef = new Map()
  const emailPattern = escapeIlikeLiteral(emailNorm)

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
      .ilike('email', emailPattern)
      .limit(20),
    admin
      .from('enquiries')
      .select('reference_id, created_at, email')
      .ilike('email', emailPattern)
      .order('created_at', { ascending: true })
      .limit(40),
    admin
      .from('email_account_anchors')
      .select('account_reference_id, email, created_at')
      .ilike('email', emailPattern)
      .limit(10),
    admin
      .from('transfer_bookings')
      .select('enquiry_reference_id, created_at, scheduled_at, client_email')
      .ilike('client_email', emailPattern)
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
