import { isPublicMarketingPath } from './is-public-marketing-path'

/** First-party only — never sent to the server or analytics. */
export const PREFERRED_FIRST_NAME_KEY = 'gsol-preferred-first-name-v1'
export const PREFERRED_FIRST_NAME_SKIP_KEY = 'gsol-preferred-first-name-skip-v1'

/** Remember a skip for ~30 days before offering the prompt again. */
export const PREFERRED_FIRST_NAME_SKIP_TTL_MS = 30 * 24 * 60 * 60 * 1000

export const PREFERRED_FIRST_NAME_MAX_LEN = 20
/** Surname on enquiry forms — still device-typed; combined into fullName for the payload. */
export const SURNAME_MAX_LEN = 40

/** Open / re-open the name prompt (e.g. “Not Thomas? Change”). */
export const OPEN_PREFERRED_FIRST_NAME_PROMPT_EVENT = 'gsol:open-preferred-first-name-prompt'

/** Broadcast when the stored name or skip state changes. */
export const PREFERRED_FIRST_NAME_CHANGED_EVENT = 'gsol:preferred-first-name-changed'

type SkipRecord = {
  readonly skippedAt: string
}

function emitChanged(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(PREFERRED_FIRST_NAME_CHANGED_EVENT))
}

/**
 * Trim, keep letters / spaces / hyphens / apostrophes, cap length, capitalise first letter.
 * Returns null when nothing usable remains.
 */
export function sanitizePreferredFirstName(raw: string): string | null {
  const trimmed = String(raw ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
  if (!trimmed) return null

  const cleaned = trimmed
    .replace(/[^\p{L}\s'\-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, PREFERRED_FIRST_NAME_MAX_LEN)
  if (!cleaned) return null

  return cleaned.charAt(0).toLocaleUpperCase('en-IE') + cleaned.slice(1)
}

export function readPreferredFirstName(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(PREFERRED_FIRST_NAME_KEY)
    if (!raw) return null
    return sanitizePreferredFirstName(raw)
  } catch {
    return null
  }
}

export function writePreferredFirstName(raw: string): string | null {
  if (typeof window === 'undefined') return null
  const cleaned = sanitizePreferredFirstName(raw)
  if (!cleaned) return null
  try {
    window.localStorage.setItem(PREFERRED_FIRST_NAME_KEY, cleaned)
    window.localStorage.removeItem(PREFERRED_FIRST_NAME_SKIP_KEY)
  } catch {
    /* private mode / quota */
  }
  emitChanged()
  return cleaned
}

export function clearPreferredFirstName(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(PREFERRED_FIRST_NAME_KEY)
  } catch {
    /* private mode */
  }
  emitChanged()
}

function isFreshSkip(record: SkipRecord): boolean {
  const skipped = Date.parse(record.skippedAt)
  if (Number.isNaN(skipped)) return false
  return Date.now() - skipped < PREFERRED_FIRST_NAME_SKIP_TTL_MS
}

export function readPreferredFirstNameSkipped(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const raw = window.localStorage.getItem(PREFERRED_FIRST_NAME_SKIP_KEY)
    if (!raw) return false
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return false
    const skippedAt = (parsed as Partial<SkipRecord>).skippedAt
    if (typeof skippedAt !== 'string') return false
    return isFreshSkip({ skippedAt })
  } catch {
    return false
  }
}

export function writePreferredFirstNameSkipped(): void {
  if (typeof window === 'undefined') return
  const record: SkipRecord = { skippedAt: new Date().toISOString() }
  try {
    window.localStorage.setItem(PREFERRED_FIRST_NAME_SKIP_KEY, JSON.stringify(record))
    window.localStorage.removeItem(PREFERRED_FIRST_NAME_KEY)
  } catch {
    /* private mode / quota */
  }
  emitChanged()
}

export function clearPreferredFirstNameSkip(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(PREFERRED_FIRST_NAME_SKIP_KEY)
  } catch {
    /* private mode */
  }
  emitChanged()
}

export function openPreferredFirstNamePrompt(): void {
  if (typeof window === 'undefined') return
  clearPreferredFirstNameSkip()
  window.dispatchEvent(new Event(OPEN_PREFERRED_FIRST_NAME_PROMPT_EVENT))
}

/** Initial value for the First name form field (local only). */
export function preferredFirstNamePrefill(): string {
  return readPreferredFirstName() ?? ''
}

/**
 * How we address the visitor in UI copy.
 * Stored first name when present; otherwise the generic “Captain”.
 */
export function captainAddress(firstName: string | null | undefined): string {
  const name = firstName ? sanitizePreferredFirstName(firstName) : null
  return name ?? 'Captain'
}

/** Possessive form: Captain’s / Thomas’s (names ending in s use ’). */
export function captainPossessive(firstName: string | null | undefined): string {
  const who = captainAddress(firstName)
  if (who === 'Captain') return 'Captain’s'
  const endsWithS = /s$/iu.test(who)
  return endsWithS ? `${who}’` : `${who}’s`
}

/** Light sanitize for surname fields (letters / spaces / hyphens / apostrophes). */
export function sanitizeSurname(raw: string): string {
  return String(raw ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^\p{L}\s'\-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SURNAME_MAX_LEN)
}

/** Combine first + surname for enquiry payloads / email (single fullName field). */
export function joinPersonFullName(firstName: string, surname: string): string {
  const first = String(firstName ?? '')
    .trim()
    .replace(/\s+/g, ' ')
  const last = sanitizeSurname(surname)
  return [first, last].filter(Boolean).join(' ')
}

export function shouldOfferPreferredFirstNamePrompt(pathname: string): boolean {
  if (!isPublicMarketingPath(pathname)) return false
  const path = pathname.replace(/\/+$/, '') || '/'
  if (
    path.includes('privacy') ||
    path.includes('cookie-policy') ||
    path.includes('terms-and-conditions') ||
    path.includes('/terms')
  ) {
    return false
  }
  return true
}

/** Pick personalised copy when a first name is known; otherwise the graceful fallback. */
export function withPreferredFirstName(
  firstName: string | null | undefined,
  whenNamed: (name: string) => string,
  fallback: string
): string {
  const name = firstName ? sanitizePreferredFirstName(firstName) : null
  return name ? whenNamed(name) : fallback
}
