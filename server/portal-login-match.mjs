/**
 * Exact email + booking-reference checks for portal sign-in.
 * PostgREST `ilike` is SQL ILIKE: `%` and `_` are wildcards, and `*` is rewritten to `%`.
 * A reference of `GSI-**` or `%%%%%%` would otherwise match every GSI account.
 */

/** @param {unknown} raw */
export const normalizePortalReference = (raw) =>
  typeof raw === 'string' ? raw.trim().replace(/\s+/g, '').toUpperCase() : ''

/** @param {unknown} raw */
export const normalizePortalLoginEmail = (raw) =>
  typeof raw === 'string' ? raw.trim().toLowerCase() : ''

/**
 * Pattern for PostgREST `.ilike()` that matches this string literally (case-insensitive).
 * `*` is escaped before PostgREST rewrites each `*` to `%`.
 * @param {unknown} value
 */
export const escapePostgrestIlike = (value) =>
  String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .replace(/\*/g, '\\*')

/**
 * True only when both the email and the booking reference match exactly
 * after the same normalization used at sign-in. Wildcards never pass.
 * @param {unknown} storedEmail
 * @param {unknown} storedReference
 * @param {unknown} email
 * @param {unknown} reference
 */
export const portalLoginIdentityMatches = (storedEmail, storedReference, email, reference) => {
  const em = normalizePortalLoginEmail(email)
  const ref = normalizePortalReference(reference)
  if (!em || !em.includes('@') || ref.length < 6) {
    return false
  }
  return normalizePortalLoginEmail(storedEmail) === em && normalizePortalReference(storedReference) === ref
}
