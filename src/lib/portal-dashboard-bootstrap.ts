const CACHE_PREFIX = 'gsol-portal-bootstrap:v1:'

export type PortalDashboardBootstrapPayload = {
  readonly fetchedAt: string
  readonly userId: string
  readonly profile: Record<string, unknown> | null
  readonly proposals: readonly Record<string, unknown>[]
  readonly proposalsError: string | null
  readonly packageBuilds: readonly Record<string, unknown>[]
  readonly documentAccess: { readonly terms: boolean; readonly welcome: boolean }
  readonly enquiries: readonly Record<string, unknown>[]
  readonly transferBookings: readonly Record<string, unknown>[]
  readonly transferPortalDocuments: readonly Record<string, unknown>[]
  readonly interestTickets: readonly Record<string, unknown>[]
  readonly interestTicketsError: string | null
  readonly interestTicketLatestAdminAt: Record<string, string>
}

export const portalBootstrapCacheKey = (userId: string) => `${CACHE_PREFIX}${userId}`

export function readPortalBootstrapCache(userId: string): PortalDashboardBootstrapPayload | null {
  if (typeof window === 'undefined' || !userId) return null
  try {
    const raw = sessionStorage.getItem(portalBootstrapCacheKey(userId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as PortalDashboardBootstrapPayload
    if (!parsed || parsed.userId !== userId || typeof parsed.fetchedAt !== 'string') return null
    return parsed
  } catch {
    return null
  }
}

export function writePortalBootstrapCache(payload: PortalDashboardBootstrapPayload): void {
  if (typeof window === 'undefined' || !payload?.userId) return
  try {
    sessionStorage.setItem(portalBootstrapCacheKey(payload.userId), JSON.stringify(payload))
  } catch {
    /* private mode / quota */
  }
}

export function clearPortalBootstrapCache(userId?: string): void {
  if (typeof window === 'undefined') return
  try {
    if (userId) {
      sessionStorage.removeItem(portalBootstrapCacheKey(userId))
      return
    }
    for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
      const key = sessionStorage.key(i)
      if (key?.startsWith(CACHE_PREFIX)) sessionStorage.removeItem(key)
    }
  } catch {
    /* ignore */
  }
}

/** Performance mark helpers for time-to-content reporting. */
export function markPortalPerf(name: string): void {
  if (typeof performance === 'undefined' || typeof performance.mark !== 'function') return
  try {
    performance.mark(name)
  } catch {
    /* ignore */
  }
}

export function measurePortalPerf(name: string, startMark: string, endMark: string): number | null {
  if (typeof performance === 'undefined' || typeof performance.measure !== 'function') return null
  try {
    performance.measure(name, startMark, endMark)
    const entries = performance.getEntriesByName(name)
    const last = entries[entries.length - 1]
    return last ? Math.round(last.duration) : null
  } catch {
    return null
  }
}

/**
 * Server-side parallel bootstrap for the client trip desk.
 * Prefetch from auth callback; hydrate dashboard from sessionStorage on first paint.
 */
export async function fetchPortalDashboardBootstrap(
  accessToken: string
): Promise<PortalDashboardBootstrapPayload> {
  markPortalPerf('portal-bootstrap-fetch-start')
  const res = await fetch('/api/portal-dashboard-bootstrap', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json'
    }
  })
  const data = (await res.json().catch(() => ({}))) as PortalDashboardBootstrapPayload & {
    message?: string
  }
  if (!res.ok) {
    throw new Error(data.message || 'Could not load your trip desk.')
  }
  if (!data.userId) {
    throw new Error('Trip desk response was incomplete.')
  }
  writePortalBootstrapCache(data)
  markPortalPerf('portal-bootstrap-fetch-end')
  const ms = measurePortalPerf(
    'portal-bootstrap-fetch',
    'portal-bootstrap-fetch-start',
    'portal-bootstrap-fetch-end'
  )
  if (ms != null && typeof console !== 'undefined') {
    console.info(`[portal] bootstrap fetch ${ms}ms`)
  }
  return data
}
