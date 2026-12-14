import { randomBytes } from 'node:crypto'

const throwStatus = (message, statusCode = 400) => {
  const e = new Error(message)
  e.statusCode = statusCode
  throw e
}

/** Lowercased address, or '' when it is not a single email. */
export const normalizeDriverKeyEmail = (value) => {
  const s = String(value ?? '').trim()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s.toLowerCase() : ''
}

/**
 * Reuse an existing driver key for this exact email, or mint a new long-lived token.
 * Match is equality, not ILIKE: "_" and "%" in an address must not select another driver.
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 * @param {string} driverEmail
 * @param {string} [driverName]
 * @param {string | null} [driverPhone]
 */
export const ensureDriverKeyForEmail = async (admin, driverEmail, driverName = '', driverPhone = null) => {
  const email = normalizeDriverKeyEmail(driverEmail)
  if (!email) {
    throwStatus('Driver email is required.', 400)
  }
  const { data: existing } = await admin
    .from('transfer_driver_keys')
    .select('id, driver_token, driver_email, driver_name, driver_phone')
    .eq('driver_email', email)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (existing?.driver_token) {
    const patch = { last_seen_at: new Date().toISOString() }
    if (driverName && !existing.driver_name) patch.driver_name = driverName
    if (driverPhone && !existing.driver_phone) patch.driver_phone = driverPhone
    if (Object.keys(patch).length > 1) {
      await admin.from('transfer_driver_keys').update(patch).eq('id', existing.id)
    }
    return existing
  }
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const driver_token = randomBytes(32).toString('hex')
    const row = {
      driver_token,
      driver_email: email,
      driver_name: driverName || null,
      driver_phone: driverPhone || null
    }
    let { data: inserted, error } = await admin
      .from('transfer_driver_keys')
      .insert(row)
      .select('id, driver_token, driver_email, driver_name, driver_phone')
      .maybeSingle()
    if (error && /driver_phone/i.test(error.message ?? '')) {
      delete row.driver_phone
      ;({ data: inserted, error } = await admin
        .from('transfer_driver_keys')
        .insert(row)
        .select('id, driver_token, driver_email, driver_name')
        .maybeSingle())
    }
    if (error) {
      if (String(error.code) === '23505') continue
      throwStatus(error.message, 500)
    }
    if (inserted?.driver_token) return inserted
  }
  throwStatus('Could not create driver mode key.', 500)
}
