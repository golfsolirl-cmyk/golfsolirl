/**
 * Driver mode keys must match the full email. "_" in an address is a character,
 * not a wildcard that reuses another driver's token.
 */
import assert from 'node:assert/strict'
import { ensureDriverKeyForEmail } from '../server/driver-key-for-email.mjs'

/**
 * @param {Array<Record<string, unknown>>} seed
 */
const createFakeAdmin = (seed) => {
  /** @type {Array<Record<string, unknown>>} */
  const rows = seed.map((row) => ({ ...row }))
  /** @type {string[]} */
  const lookupOps = []

  const match = (filters) => {
    let matched = rows
    for (const filter of filters) {
      if (filter.type === 'eq') {
        matched = matched.filter((row) => row[filter.col] === filter.val)
      } else if (filter.type === 'ilike') {
        const pattern = String(filter.val)
          .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          .replace(/%/g, '.*')
          .replace(/_/g, '.')
        const re = new RegExp(`^${pattern}$`, 'i')
        matched = matched.filter((row) => re.test(String(row[filter.col] ?? '')))
      }
    }
    return matched
  }

  const admin = {
    from() {
      /** @type {Array<{ type: string, col: string, val: unknown }>} */
      const filters = []
      let pendingInsert = null
      const api = {
        select() {
          return api
        },
        eq(col, val) {
          filters.push({ type: 'eq', col, val })
          return api
        },
        ilike(col, val) {
          filters.push({ type: 'ilike', col, val })
          return api
        },
        order() {
          return api
        },
        limit() {
          return api
        },
        update() {
          return {
            eq() {
              return Promise.resolve({ error: null })
            }
          }
        },
        insert(row) {
          pendingInsert = {
            id: `key-${rows.length + 1}`,
            ...row
          }
          return api
        },
        maybeSingle() {
          if (pendingInsert) {
            rows.push(pendingInsert)
            return Promise.resolve({ data: pendingInsert, error: null })
          }
          lookupOps.push(filters.map((filter) => filter.type).join(','))
          const found = match(filters)[0] ?? null
          return Promise.resolve({ data: found, error: null })
        }
      }
      return api
    }
  }

  return { admin, rows, lookupOps }
}

const existing = {
  id: 'key-ana-dot',
  driver_token: 'a'.repeat(64),
  driver_email: 'ana.lopez@golfsol.ie',
  driver_name: 'Ana Lopez',
  driver_phone: '+34600000000'
}

const { admin, rows, lookupOps } = createFakeAdmin([existing])

const underscored = await ensureDriverKeyForEmail(admin, 'ana_lopez@golfsol.ie', 'Ana Underscore')
assert.notEqual(underscored.driver_token, existing.driver_token)
assert.equal(underscored.driver_email, 'ana_lopez@golfsol.ie')
assert.ok(lookupOps.every((op) => op === 'eq'))
assert.equal(rows.filter((row) => row.driver_email === 'ana.lopez@golfsol.ie').length, 1)

const again = await ensureDriverKeyForEmail(admin, 'Ana_Lopez@golfsol.ie')
assert.equal(again.driver_token, underscored.driver_token)
assert.equal(again.id, underscored.id)

const dotted = await ensureDriverKeyForEmail(admin, 'ana.lopez@golfsol.ie')
assert.equal(dotted.driver_token, existing.driver_token)
assert.equal(dotted.id, existing.id)

console.log('verify-driver-key-email-match: ok')
