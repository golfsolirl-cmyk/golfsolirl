import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { ExternalLink, Search } from 'lucide-react'
import { TowAdminShell } from '../../components/tow-admin/tow-admin-bar'
import { useAdminBlockedEmails } from '../../components/tow-admin/admin-blocked-emails-context'
import { ensureAdminSession } from '../../lib/tow-admin-api'
import {
  blockCustomerEmailApi,
  fetchBlockedEmails,
  fetchCustomerLookup,
  unblockCustomerEmailApi,
  type BlockedEmailRow,
  type CustomerLookupItem,
  type CustomerLookupResult
} from '../../lib/admin-customer-lookup-api'
import { cx } from '../../lib/utils'

const TYPE_ORDER = [
  'enquiry',
  'quote',
  'payment_request',
  'payment',
  'price_offer',
  'transfer_booking',
  'extra_transfer',
  'portal_invoice',
  'package_build',
  'interest_ticket',
  'document',
  'proposal',
  'portal_account',
  'email',
  'portal_update',
  'calendar_booking',
  'testimonial',
  'newsletter',
  'account_anchor',
  'desk_note'
] as const

function formatEuro(n: number | null | undefined) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(n))
}

function readEmailFromUrl() {
  try {
    return new URLSearchParams(window.location.search).get('email')?.trim() || ''
  } catch {
    return ''
  }
}

export function TowAdminCustomerLookupPage() {
  const { reload: reloadBlockedSet } = useAdminBlockedEmails()
  const [ready, setReady] = useState(false)
  const [emailInput, setEmailInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CustomerLookupResult | null>(null)
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [blockReason, setBlockReason] = useState('')
  const [blockBusy, setBlockBusy] = useState(false)
  const [blockMsg, setBlockMsg] = useState<string | null>(null)
  const [blockedList, setBlockedList] = useState<BlockedEmailRow[]>([])

  const loadBlockedList = useCallback(async () => {
    try {
      const rows = await fetchBlockedEmails()
      setBlockedList(rows)
    } catch {
      /* ignore list errors on load */
    }
  }, [])

  const runLookup = useCallback(async (raw: string) => {
    const email = raw.trim()
    if (!email.includes('@')) {
      setError('Enter a valid email address.')
      setResult(null)
      return
    }
    setBusy(true)
    setError(null)
    setTypeFilter('all')
    setBlockMsg(null)
    try {
      const data = await fetchCustomerLookup(email)
      setResult(data)
      const next = `/admin/lookup?email=${encodeURIComponent(data.email)}`
      if (window.location.pathname + window.location.search !== next) {
        window.history.replaceState({}, '', next)
      }
    } catch (e) {
      setResult(null)
      setError(e instanceof Error ? e.message : 'Lookup failed.')
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    document.title = 'Customer lookup · Admin · Golf Sol Ireland'
    let cancelled = false
    void (async () => {
      const ok = await ensureAdminSession('/admin/lookup')
      if (!ok || cancelled) return
      const initial = readEmailFromUrl()
      if (!cancelled) {
        setEmailInput(initial)
        setReady(true)
      }
      await loadBlockedList()
      if (initial && !cancelled) {
        await runLookup(initial)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loadBlockedList, runLookup])

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void runLookup(emailInput)
  }

  const emailBlocked = Boolean(result?.emailBlocked || result?.summary?.emailBlocked)

  const onBlock = async () => {
    const email = (result?.email || emailInput).trim()
    if (!email.includes('@')) return
    const ok = window.confirm(
      `Block ${email}?\n\nPublic forms and portal actions for this address will be rejected with a neutral message. No customer emails will be sent.`
    )
    if (!ok) return
    setBlockBusy(true)
    setBlockMsg(null)
    try {
      await blockCustomerEmailApi(email, blockReason)
      setBlockMsg(`Blocked ${email}.`)
      setBlockReason('')
      await Promise.all([reloadBlockedSet(), loadBlockedList(), runLookup(email)])
    } catch (e) {
      setBlockMsg(e instanceof Error ? e.message : 'Could not block.')
    } finally {
      setBlockBusy(false)
    }
  }

  const onUnblock = async (email: string) => {
    const ok = window.confirm(`Unblock ${email}?`)
    if (!ok) return
    setBlockBusy(true)
    setBlockMsg(null)
    try {
      await unblockCustomerEmailApi(email)
      setBlockMsg(`Unblocked ${email}.`)
      await Promise.all([reloadBlockedSet(), loadBlockedList()])
      if (result?.email === email.trim().toLowerCase()) {
        await runLookup(email)
      }
    } catch (e) {
      setBlockMsg(e instanceof Error ? e.message : 'Could not unblock.')
    } finally {
      setBlockBusy(false)
    }
  }

  const shownItems = useMemo(() => {
    const items = result?.items || []
    if (typeFilter === 'all') return items
    return items.filter((i) => i.type === typeFilter)
  }, [result, typeFilter])

  const chipTypes = useMemo(() => {
    const counts = result?.typeCounts || {}
    return TYPE_ORDER.filter((t) => (counts[t] || 0) > 0).map((t) => ({
      id: t,
      count: counts[t],
      label: result?.items.find((i) => i.type === t)?.typeLabel || t
    }))
  }, [result])

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">Loading…</div>
  }

  return (
    <TowAdminShell active="lookup">
      <div className="max-w-3xl">
        <h1 className="font-ge text-3xl font-extrabold text-gs-dark">Customer lookup</h1>
        <p className="mt-1 text-sm text-slate-500">
          Find everything linked to one email across forms, quotes, bookings, payments, and the portal.
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="mt-6 flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:flex-row sm:items-center sm:p-5"
      >
        <label className="relative flex-1">
          <span className="sr-only">Find customer by email</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="email"
            autoComplete="email"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="Find customer by email"
            className="w-full rounded-xl border border-slate-300 py-3 pl-9 pr-3 font-ge text-base text-gs-dark"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-gs-green px-5 py-3 font-ge text-sm font-semibold text-white hover:bg-[#0f4d38] disabled:opacity-60"
        >
          {busy ? 'Searching…' : 'Search'}
        </button>
      </form>

      {error ? <p className="mt-4 text-sm text-rose-700">{error}</p> : null}
      {blockMsg ? <p className="mt-4 text-sm text-emerald-800">{blockMsg}</p> : null}

      {result && !result.found ? (
        <div className="mt-8 rounded-2xl bg-white px-6 py-12 text-center shadow-sm ring-1 ring-slate-200">
          <p className="font-ge text-lg font-bold text-gs-dark">No records for {result.email}</p>
          <p className="mt-2 text-sm text-slate-500">
            Nothing in forms, quotes, bookings, payments, or the portal matches this address.
          </p>
          {emailBlocked ? (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-rose-800">
              Blocked
            </p>
          ) : null}
          <BlockControls
            email={result.email}
            blocked={emailBlocked}
            reason={blockReason}
            setReason={setBlockReason}
            busy={blockBusy}
            onBlock={() => void onBlock()}
            onUnblock={() => void onUnblock(result.email)}
          />
        </div>
      ) : null}

      {result?.found && result.summary ? (
        <>
          <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Customer</p>
                <h2 className="mt-1 flex flex-wrap items-center gap-2 font-ge text-2xl font-extrabold text-gs-dark">
                  {result.summary.names[0] || result.summary.email}
                  {emailBlocked ? (
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-rose-800">
                      Blocked
                    </span>
                  ) : null}
                </h2>
                <p className="mt-1 font-mono text-sm text-slate-600">{result.summary.email}</p>
              </div>
              {result.summary.portalProfileId ? (
                <a
                  href={`/admin/customers/${result.summary.portalProfileId}`}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-gs-dark hover:bg-slate-50"
                >
                  Open portal profile
                </a>
              ) : null}
            </div>

            <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Names used" value={result.summary.names.join(' · ') || '—'} />
              <Stat label="Phone(s)" value={result.summary.phones.join(' · ') || '—'} />
              <Stat label="Portal account" value={result.summary.portalAccount ? 'Yes' : 'No'} />
              <Stat label="Account ref" value={result.summary.accountReference || '—'} mono />
              <Stat label="First activity" value={result.summary.firstActivityLabel || '—'} />
              <Stat label="Last activity" value={result.summary.lastActivityLabel || '—'} />
              <Stat label="Bookings" value={String(result.summary.bookingCount)} />
              <Stat label="Total paid" value={formatEuro(result.summary.totalPaidEur)} />
            </dl>

            <BlockControls
              email={result.email}
              blocked={emailBlocked}
              reason={blockReason}
              setReason={setBlockReason}
              busy={blockBusy}
              onBlock={() => void onBlock()}
              onUnblock={() => void onUnblock(result.email)}
            />
          </section>

          <div className="mt-6 flex flex-wrap gap-2">
            <Chip active={typeFilter === 'all'} onClick={() => setTypeFilter('all')} label={`All (${result.items.length})`} />
            {chipTypes.map((c) => (
              <Chip
                key={c.id}
                active={typeFilter === c.id}
                onClick={() => setTypeFilter(c.id)}
                label={`${c.label} (${c.count})`}
              />
            ))}
          </div>

          <section className="mt-4 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
            {shownItems.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">No items in this filter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[40rem] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 font-semibold">Ref</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold" />
                    </tr>
                  </thead>
                  <tbody>
                    {shownItems.map((item) => (
                      <TimelineRow key={item.id} item={item} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      <section className="mt-10 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
        <h2 className="font-ge text-xl font-extrabold text-gs-dark">Blocked emails</h2>
        <p className="mt-1 text-sm text-slate-500">
          These addresses are rejected on public forms and portal actions without revealing the block.
        </p>
        {blockedList.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">No blocked emails.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Email</th>
                  <th className="px-3 py-2.5 font-semibold">Reason</th>
                  <th className="px-3 py-2.5 font-semibold">Blocked by</th>
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold" />
                </tr>
              </thead>
              <tbody>
                {blockedList.map((row) => (
                  <tr key={row.email} className="border-t border-slate-100">
                    <td className="px-3 py-3">
                      <a
                        href={`/admin/lookup?email=${encodeURIComponent(row.email)}`}
                        className="font-mono text-gs-green hover:underline"
                      >
                        {row.email}
                      </a>
                      <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-800">
                        Blocked
                      </span>
                    </td>
                    <td className="px-3 py-3 text-slate-600">{row.reason || '—'}</td>
                    <td className="px-3 py-3 text-slate-600">{row.blockedBy || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-600">{row.blockedAtLabel || '—'}</td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        disabled={blockBusy}
                        onClick={() => void onUnblock(row.email)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-gs-dark hover:bg-slate-50 disabled:opacity-60"
                      >
                        Unblock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </TowAdminShell>
  )
}

function BlockControls({
  email,
  blocked,
  reason,
  setReason,
  busy,
  onBlock,
  onUnblock
}: {
  email: string
  blocked: boolean
  reason: string
  setReason: (v: string) => void
  busy: boolean
  onBlock: () => void
  onUnblock: () => void
}) {
  if (!email.includes('@')) return null
  if (blocked) {
    return (
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
        <p className="text-sm text-rose-800">This email is blocked from public forms and portal actions.</p>
        <button
          type="button"
          disabled={busy}
          onClick={onUnblock}
          className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-gs-dark hover:bg-slate-50 disabled:opacity-60"
        >
          Unblock
        </button>
      </div>
    )
  }
  return (
    <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
      <label className="block text-sm text-slate-600">
        Optional reason
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Why is this address blocked?"
          className="mt-1 w-full max-w-lg rounded-xl border border-slate-300 px-3 py-2"
        />
      </label>
      <button
        type="button"
        disabled={busy}
        onClick={onBlock}
        className="rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
      >
        Block this email
      </button>
    </div>
  )
}

function Stat({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className={cx('mt-1 text-sm font-semibold text-gs-dark', mono && 'font-mono')}>{value}</dd>
    </div>
  )
}

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'rounded-full px-3 py-1.5 text-xs font-semibold transition',
        active ? 'bg-gs-dark text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
      )}
    >
      {label}
    </button>
  )
}

function TimelineRow({ item }: { item: CustomerLookupItem }) {
  return (
    <tr className="border-t border-slate-100 align-top hover:bg-slate-50/80">
      <td className="px-4 py-3">
        <p className="font-semibold text-gs-dark">{item.typeLabel}</p>
        {item.summary ? <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{item.summary}</p> : null}
      </td>
      <td className="px-4 py-3 font-mono text-xs text-slate-700">{item.ref}</td>
      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{item.dateLabel || '—'}</td>
      <td className="px-4 py-3 text-slate-600">{item.status}</td>
      <td className="whitespace-nowrap px-4 py-3 font-semibold text-gs-dark">{formatEuro(item.amountEur)}</td>
      <td className="px-4 py-3 text-right">
        <a
          href={item.href}
          className="inline-flex items-center gap-1 text-sm font-semibold text-gs-green hover:underline"
        >
          Open
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </td>
    </tr>
  )
}
