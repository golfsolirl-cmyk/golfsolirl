import { getSupabaseBrowserClient } from './supabase-client'

async function adminAuthHeader(): Promise<string | undefined> {
  const supabase = getSupabaseBrowserClient()
  if (!supabase) return undefined
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    return token ? `Bearer ${token}` : undefined
  } catch {
    return undefined
  }
}

async function postLookup<T>(body: Record<string, unknown>): Promise<T> {
  const authHeader = await adminAuthHeader()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (authHeader) headers.Authorization = authHeader

  const res = await fetch('/api/admin-customer-lookup', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(body)
  })
  const data = (await res.json().catch(() => ({}))) as T & { message?: string }
  if (!res.ok) {
    throw new Error(data.message || 'Request failed.')
  }
  return data
}

export type CustomerLookupItem = {
  id: string
  type: string
  typeLabel: string
  ref: string
  dateIso: string
  dateLabel: string
  status: string
  amountEur: number | null
  href: string
  summary: string
}

export type CustomerLookupSummary = {
  email: string
  emailBlocked?: boolean
  names: string[]
  phones: string[]
  portalAccount: boolean
  portalProfileId: string | null
  accountReference: string | null
  firstActivity: string | null
  firstActivityLabel: string
  lastActivity: string | null
  lastActivityLabel: string
  bookingCount: number
  totalPaidEur: number
  itemCount: number
}

export type CustomerLookupResult = {
  ok: boolean
  found: boolean
  email: string
  emailBlocked?: boolean
  summary: CustomerLookupSummary | null
  items: CustomerLookupItem[]
  typeCounts: Record<string, number>
  paidBreakdown: Array<{ source: string; amountEur: number; id: string }>
  message?: string
}

export type BlockedEmailRow = {
  email: string
  reason: string
  blockedBy: string
  blockedAt: string
  blockedAtLabel: string
  source?: string
}

export async function fetchCustomerLookup(email: string): Promise<CustomerLookupResult> {
  return postLookup<CustomerLookupResult>({ action: 'lookup', email })
}

export async function fetchBlockedEmails(): Promise<BlockedEmailRow[]> {
  const data = await postLookup<{ blocks: BlockedEmailRow[] }>({ action: 'list_blocked' })
  return data.blocks || []
}

export async function blockCustomerEmailApi(email: string, reason: string): Promise<void> {
  await postLookup({ action: 'block', email, reason })
}

export async function unblockCustomerEmailApi(email: string): Promise<void> {
  await postLookup({ action: 'unblock', email })
}
