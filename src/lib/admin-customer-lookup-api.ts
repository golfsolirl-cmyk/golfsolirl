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
  summary: CustomerLookupSummary | null
  items: CustomerLookupItem[]
  typeCounts: Record<string, number>
  paidBreakdown: Array<{ source: string; amountEur: number; id: string }>
  message?: string
}

export async function fetchCustomerLookup(email: string): Promise<CustomerLookupResult> {
  const authHeader = await adminAuthHeader()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (authHeader) headers.Authorization = authHeader

  const res = await fetch('/api/admin-customer-lookup', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify({ email })
  })
  const data = (await res.json().catch(() => ({}))) as CustomerLookupResult
  if (!res.ok) {
    throw new Error(data.message || 'Lookup failed.')
  }
  return data
}
