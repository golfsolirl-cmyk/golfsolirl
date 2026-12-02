/**
 * Forgot-reference must not email another customer's booking reference.
 * Run: node scripts/verify-portal-forgot-reference.mjs
 *
 * Trigger: POST /api/portal-forgot-reference with mary_smith@example.com.
 * Unescaped ILIKE treats `_` as one character, so the message also included
 * mary.smith@example.com's reference. That reference is the portal sign-in secret.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { collectReferencesForEmail, escapeIlikeLiteral } from '../server/portal-forgot-reference-lookup.mjs'

const assert = (cond, message) => {
  if (!cond) {
    console.error(`verify-portal-forgot-reference: ${message}`)
    process.exit(1)
  }
}

/** Postgres ILIKE, including backslash escapes. `*` is not a SQL wildcard. */
const ilikeMatch = (pattern, value) => {
  if (value == null) return false
  let regex = ''
  const src = String(pattern)
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i]
    if (ch === '\\') {
      const next = src[i + 1]
      if (next == null) break
      i += 1
      regex += next.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      continue
    }
    if (ch === '%') regex += '.*'
    else if (ch === '_') regex += '.'
    else regex += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${regex}$`, 'i').test(String(value))
}

assert(ilikeMatch('mary_smith@example.com', 'mary.smith@example.com'), 'harness: underscore matches one character')
assert(ilikeMatch('a%@example.com', 'alice@example.com'), 'harness: percent matches a run')
assert(!ilikeMatch(escapeIlikeLiteral('mary_smith@example.com'), 'mary.smith@example.com'), 'escaped underscore is literal')
assert(ilikeMatch(escapeIlikeLiteral('mary_smith@example.com'), 'Mary_Smith@example.com'), 'escaped underscore still matches itself')
assert(!ilikeMatch(escapeIlikeLiteral('a%@example.com'), 'alice@example.com'), 'escaped percent is literal')
assert(!ilikeMatch(escapeIlikeLiteral('a*b@example.com'), 'axb@example.com'), 'star is not widened by SQL ILIKE')
assert(escapeIlikeLiteral('a\\b') === 'a\\\\b', 'backslash escaped first')

const tables = {
  profiles: [
    {
      email: 'mary.smith@example.com',
      account_reference_id: 'GSI-DOT-1111',
      created_at: '2026-06-01T00:00:00.000Z'
    },
    {
      email: 'Mary_Smith@Example.com',
      account_reference_id: 'GSI-UND-2222',
      created_at: '2026-07-01T00:00:00.000Z'
    }
  ],
  enquiries: [
    {
      email: 'mary.smith@example.com',
      reference_id: 'GSI-DOT-3333',
      created_at: '2026-06-02T00:00:00.000Z'
    },
    {
      email: 'alice@example.com',
      reference_id: 'GSI-PCT-4444',
      created_at: '2026-08-01T00:00:00.000Z'
    }
  ],
  email_account_anchors: [
    {
      email: 'mary.smith@example.com',
      account_reference_id: 'GSI-DOT-5555',
      created_at: '2026-06-03T00:00:00.000Z'
    }
  ],
  transfer_bookings: [
    {
      client_email: 'mary.smith@example.com',
      enquiry_reference_id: 'GSI-DOT-6666',
      created_at: '2026-06-04T00:00:00.000Z',
      scheduled_at: '2026-09-01T00:00:00.000Z'
    }
  ]
}

const rowMatches = (row, filters) =>
  filters.every((filter) => {
    const value = row[filter.col]
    if (filter.op === 'eq') return value === filter.val
    return ilikeMatch(filter.val, value)
  })

const admin = {
  from(table) {
    const rows = tables[table]
    if (!rows) throw new Error(`unexpected table ${table}`)
    const state = { filters: [], limit: rows.length }
    const chain = {
      select() {
        return chain
      },
      eq(col, val) {
        state.filters.push({ op: 'eq', col, val })
        return chain
      },
      ilike(col, val) {
        state.filters.push({ op: 'ilike', col, val })
        return chain
      },
      order() {
        return chain
      },
      limit(n) {
        state.limit = n
        return chain
      },
      then(resolve, reject) {
        try {
          const data = rows.filter((row) => rowMatches(row, state.filters)).slice(0, state.limit)
          resolve({ data, error: null })
        } catch (error) {
          reject(error)
        }
      }
    }
    return chain
  }
}

const underscore = await collectReferencesForEmail(admin, 'mary_smith@example.com')
const underscoreRefs = underscore.map((row) => row.reference).sort()
assert(underscoreRefs.length === 1 && underscoreRefs[0] === 'GSI-UND-2222', 'underscore address keeps only its own reference')
assert(!underscoreRefs.some((ref) => ref.startsWith('GSI-DOT')), 'underscore address must not receive the dotted address references')

const dotted = await collectReferencesForEmail(admin, 'mary.smith@example.com')
const dottedRefs = new Set(dotted.map((row) => row.reference))
assert(dottedRefs.has('GSI-DOT-1111'), 'dotted profile reference still returned')
assert(dottedRefs.has('GSI-DOT-3333'), 'dotted enquiry reference still returned')
assert(dottedRefs.has('GSI-DOT-5555'), 'dotted anchor reference still returned')
assert(dottedRefs.has('GSI-DOT-6666'), 'dotted transfer reference still returned')
assert(!dottedRefs.has('GSI-UND-2222'), 'dotted address must not receive the underscore reference')

const percent = await collectReferencesForEmail(admin, 'a%@example.com')
assert(
  !percent.some((row) => row.reference === 'GSI-PCT-4444'),
  'percent wildcard must not collect alice@example.com'
)

const src = readFileSync(fileURLToPath(new URL('../server/portal-forgot-reference-lookup.mjs', import.meta.url)), 'utf8')
assert(src.includes('escapeIlikeLiteral(emailNorm)'), 'lookup escapes the submitted email')
assert(!src.includes(".ilike('email', emailNorm)"), 'raw email must not be an ILIKE pattern')
assert(!src.includes(".ilike('client_email', emailNorm)"), 'raw client email must not be an ILIKE pattern')

console.log('verify-portal-forgot-reference: ok')
