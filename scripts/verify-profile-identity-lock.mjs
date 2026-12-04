/**
 * Profile identity columns must not be a client-writable capability, and
 * PostgREST `.or()` values must stay inside one eq clause.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgrestEq, postgrestQuotedValue } from '../shared/postgrest-filter.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(path.join(root, rel), 'utf8')

assert.equal(postgrestQuotedValue('plain@example.com'), '"plain@example.com"')
assert.equal(
  postgrestEq('enquiry_reference_id', 'x,id.not.is.null'),
  'enquiry_reference_id.eq."x,id.not.is.null"'
)
assert.equal(postgrestEq('email', 'a"b\\c@x.com'), 'email.eq."a\\"b\\\\c@x.com"')
assert.throws(() => postgrestEq('email.eq.x', 'y'), /Invalid PostgREST column/)

const injected = [
  postgrestEq('client_user_id', '11111111-1111-1111-1111-111111111111'),
  postgrestEq('enquiry_reference_id', 'x,id.not.is.null')
].join(',')
assert.equal(
  injected,
  'client_user_id.eq."11111111-1111-1111-1111-111111111111",enquiry_reference_id.eq."x,id.not.is.null"'
)
assert.match(injected, /enquiry_reference_id\.eq\."x,id\.not\.is\.null"/)
assert.doesNotMatch(injected, /enquiry_reference_id\.eq\.x,/)

const migration = read('supabase/migrations/20261204120000_lock_profile_identity_columns.sql')
for (const column of [
  'new.email := old.email',
  'new.role := old.role',
  'new.account_reference_id := old.account_reference_id',
  'new.phone_e164 := old.phone_e164',
  'new.portal_token := old.portal_token',
  'new.portal_auth := old.portal_auth'
]) {
  assert.match(migration, new RegExp(column.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
}
assert.match(migration, /auth\.jwt\(\) ->> 'email'/)
assert.match(migration, /auth\.uid\(\) is null/)
assert.doesNotMatch(migration, /profiles p where p\.id = auth\.uid\(\)[\s\S]{0,80}p\.email/)

const bootstrap = read('server/portal-dashboard-bootstrap-service.mjs')
assert.match(bootstrap, /postgrestEq/)
assert.match(bootstrap, /profileEmailRaw\.toLowerCase\(\) === loginEmail\.toLowerCase\(\)/)
assert.doesNotMatch(bootstrap, /enquiry_reference_id\.eq\.\$\{/)
assert.doesNotMatch(bootstrap, /client_email\.eq\.\$\{/)

const dashboard = read('src/pages/client-dashboard-page.tsx')
assert.match(dashboard, /postgrestEq\('enquiry_reference_id'/)
assert.doesNotMatch(dashboard, /enquiry_reference_id\.eq\.\$\{/)

console.log('verify-profile-identity-lock: ok')
