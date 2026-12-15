/**
 * Portal sign-in must not treat the booking reference or email as an ILIKE wildcard.
 */
import assert from 'node:assert/strict'
import {
  escapePostgrestIlike,
  normalizePortalReference,
  portalLoginIdentityMatches
} from '../server/portal-login-match.mjs'

/** PostgREST rewrites `*` to `%` before SQL ILIKE. */
const sqlIlikePattern = (raw) => escapePostgrestIlike(raw).replaceAll('*', '%')

/** Minimal SQL ILIKE: `%` any string, `_` one char, `\` escapes. */
const sqlIlikeMatch = (pattern, text) => {
  let re = ''
  const src = String(pattern)
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i]
    if (c === '\\' && i + 1 < src.length) {
      re += src[i + 1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      i += 1
      continue
    }
    if (c === '%') re += '[\\s\\S]*'
    else if (c === '_') re += '[\\s\\S]'
    else re += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${re}$`, 'i').test(String(text))
}

const realRef = 'GSI-AB12-3456'
const realEmail = 'mary.okeeffe@gmail.com'

for (const wildcard of ['GSI-**', '******', '%%%%%%', 'GSI-%', '%', '____']) {
  assert.equal(
    sqlIlikeMatch(sqlIlikePattern(wildcard.length >= 6 ? wildcard : `${wildcard}XXXX`), realRef),
    false,
    `escaped pattern for ${wildcard} must not match ${realRef}`
  )
  assert.equal(
    portalLoginIdentityMatches(realEmail, realRef, realEmail, wildcard),
    false,
    `identity check must reject reference ${wildcard}`
  )
}

assert.equal(sqlIlikeMatch(sqlIlikePattern(realRef), 'gsi-ab12-3456'), true)
assert.equal(sqlIlikeMatch(sqlIlikePattern('mary_okeeffe@gmail.com'), 'mary.okeeffe@gmail.com'), false)
assert.equal(sqlIlikeMatch(sqlIlikePattern('mary_okeeffe@gmail.com'), 'mary_okeeffe@gmail.com'), true)
assert.equal(sqlIlikeMatch(sqlIlikePattern('100%_off*@x.com'), '100%_off*@x.com'), false)
assert.equal(sqlIlikeMatch(sqlIlikePattern('100%_off@x.com'), '100%_off@x.com'), true)

assert.equal(portalLoginIdentityMatches(realEmail, realRef, 'Mary.OKeeffe@gmail.com', 'gsi-ab12-3456'), true)
assert.equal(portalLoginIdentityMatches(realEmail, realRef, 'mary_okeeffe@gmail.com', realRef), false)
assert.equal(portalLoginIdentityMatches(realEmail, realRef, realEmail, 'GSI- AB12-3456'), true)
assert.equal(normalizePortalReference('  gsi-ab12-3456  '), 'GSI-AB12-3456')
assert.equal(portalLoginIdentityMatches(realEmail, null, realEmail, realRef), false)
assert.equal(portalLoginIdentityMatches(realEmail, realRef, realEmail, 'GSI'), false)

console.log('verify-portal-login-reference: ok')
