import { useCallback, useEffect, useMemo, useState } from 'react'
import { formatDateDdMmYyyy } from '../lib/date-format-ie'
import type { ExtraTransferRequestRow } from '../lib/extra-transfer-request-validation'
import { useAuth } from '../providers/auth-provider'
import { cx } from '../lib/utils'

type AdminRow = ExtraTransferRequestRow & {
  readonly customer?: {
    readonly id?: string
    readonly full_name?: string | null
    readonly email?: string | null
    readonly phone?: string | null
    readonly account_reference_id?: string | null
  } | null
  readonly status_label?: string
}

const STATUS_OPTIONS = ['new', 'priced', 'confirmed', 'declined', 'paid', 'refunded', 'cancelled_unpaid'] as const

const fmtEur = (n: number) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(n)

const placeLine = (kind: string, label: string, detail: string) =>
  kind === 'other' ? detail || label : label

export function AdminExtraTransferRequestsPanel() {
  const { session } = useAuth()
  const token = session?.access_token ?? null
  const [rows, setRows] = useState<AdminRow[]>([])
  const [loading, setLoading] = useState(true)
  const [tableMissing, setTableMissing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [draftPrice, setDraftPrice] = useState<Record<string, string>>({})
  const [draftNote, setDraftNote] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/extra-transfer-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action: 'admin_list' })
      })
      const data = (await res.json().catch(() => ({}))) as {
        requests?: AdminRow[]
        tableMissing?: boolean
        code?: string
        message?: string
      }
      if (data.tableMissing || data.code === 'TABLE_MISSING') {
        setTableMissing(true)
        setRows([])
        return
      }
      if (!res.ok) {
        throw new Error(data.message || 'Could not load transfer requests.')
      }
      setTableMissing(false)
      const list = data.requests ?? []
      setRows(list)
      const prices: Record<string, string> = {}
      const notes: Record<string, string> = {}
      for (const r of list) {
        prices[r.id] =
          r.admin_price_eur != null && Number.isFinite(Number(r.admin_price_eur))
            ? String(r.admin_price_eur)
            : ''
        notes[r.id] = r.admin_note ?? ''
      }
      setDraftPrice(prices)
      setDraftNote(notes)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Load failed.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  const grouped = useMemo(() => {
    const map = new Map<string, { customerLabel: string; email: string; rows: AdminRow[] }>()
    for (const r of rows) {
      const key = r.owner_id
      const name = r.customer?.full_name?.trim() || 'Guest'
      const email = r.customer?.email?.trim() || ''
      const label = email ? `${name} · ${email}` : name
      const existing = map.get(key)
      if (existing) {
        existing.rows.push(r)
      } else {
        map.set(key, { customerLabel: label, email, rows: [r] })
      }
    }
    return [...map.entries()].sort((a, b) => a[1].customerLabel.localeCompare(b[1].customerLabel, 'en'))
  }, [rows])

  const api = async (body: Record<string, unknown>) => {
    if (!token) throw new Error('Sign in again as admin.')
    const res = await fetch('/api/extra-transfer-request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(body)
    })
    const data = (await res.json().catch(() => ({}))) as { message?: string; sentTo?: string | null }
    if (!res.ok) throw new Error(data.message || 'Request failed.')
    return data
  }

  const saveRow = async (id: string, status?: string) => {
    setBusyId(id)
    setError(null)
    setStatusMsg(null)
    try {
      const priceRaw = (draftPrice[id] ?? '').trim().replace(/,/g, '.')
      const body: Record<string, unknown> = {
        action: 'admin_save',
        requestId: id,
        adminNote: draftNote[id] ?? ''
      }
      if (priceRaw) {
        const n = Number(priceRaw)
        if (!Number.isFinite(n) || n < 0) throw new Error('Enter a valid EUR price.')
        body.adminPriceEur = n
      }
      if (status) body.status = status
      await api(body)
      setStatusMsg('Saved.')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.')
    } finally {
      setBusyId(null)
    }
  }

  const sendPrice = async (id: string) => {
    setBusyId(id)
    setError(null)
    setStatusMsg(null)
    try {
      const priceRaw = (draftPrice[id] ?? '').trim().replace(/,/g, '.')
      const n = Number(priceRaw)
      if (!Number.isFinite(n) || n < 0.5) throw new Error('Set a price in EUR before sending.')
      const data = await api({
        action: 'admin_send_price',
        requestId: id,
        adminPriceEur: n,
        adminNote: draftNote[id] ?? ''
      })
      setStatusMsg(data.sentTo ? `Price emailed to ${data.sentTo}` : 'Price sent to customer portal.')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Send failed.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section
      className="scroll-mt-28 rounded-[2rem] border border-forest-100 bg-white p-5 shadow-soft sm:p-7"
      id="admin-hub-extra-transfers"
    >
      <p className="font-ge text-xs font-extrabold uppercase tracking-[0.18em] text-gs-green">
        Extra transfer requests
      </p>
      <h2 className="mt-1 font-display text-2xl font-semibold text-forest-950">
        Already-booked transfer asks
      </h2>
      <p className="mt-2 max-w-2xl font-ge text-sm leading-relaxed text-forest-700">
        Each card is one request from a customer. Set a price in EUR, add an optional note, then send the price — it
        appears in their portal and by email. No price shows to the guest until you send it.
      </p>

      {tableMissing ? (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-ge text-sm text-amber-950">
          Apply Supabase migration{' '}
          <code className="font-mono text-xs">20261130120000_portal_extra_transfer_requests.sql</code> to enable this
          queue.
        </p>
      ) : null}

      {loading ? <p className="mt-4 font-ge text-sm text-forest-600">Loading…</p> : null}
      {error ? (
        <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2 font-ge text-sm text-rose-900" role="alert">
          {error}
        </p>
      ) : null}
      {statusMsg ? (
        <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 font-ge text-sm text-emerald-950" role="status">
          {statusMsg}
        </p>
      ) : null}

      {!loading && !tableMissing && grouped.length === 0 ? (
        <p className="mt-4 font-ge text-sm text-forest-600">No extra transfer requests yet.</p>
      ) : null}

      <div className="mt-6 space-y-8">
        {grouped.map(([ownerId, group]) => (
          <div key={ownerId}>
            <h3 className="font-ge text-base font-extrabold text-forest-950">{group.customerLabel}</h3>
            <ul className="mt-3 space-y-4">
              {group.rows.map((r) => (
                <li
                  className="rounded-[1.5rem] border border-forest-100 bg-forest-50/40 p-4 sm:p-5"
                  key={r.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-ge text-sm font-bold text-forest-950">
                        {formatDateDdMmYyyy(r.transfer_date)} ·{' '}
                        {String(r.pickup_hour).padStart(2, '0')}:{String(r.pickup_minute).padStart(2, '0')} ·{' '}
                        {r.passengers} pax
                      </p>
                      <p className="mt-1 font-ge text-sm text-forest-800">
                        {placeLine(r.from_kind, r.from_label, r.from_detail)} →{' '}
                        {placeLine(r.to_kind, r.to_label, r.to_detail)}
                      </p>
                      {r.flight_number ? (
                        <p className="mt-1 font-ge text-xs text-forest-600">Flight {r.flight_number}</p>
                      ) : null}
                      {r.notes ? <p className="mt-1 font-ge text-xs text-forest-600">Notes: {r.notes}</p> : null}
                    </div>
                    <span
                      className={cx(
                        'rounded-full px-3 py-1 font-ge text-xs font-bold uppercase tracking-wide',
                        r.status === 'new' && 'bg-amber-100 text-amber-950',
                        r.status === 'priced' && 'bg-sky-100 text-sky-950',
                        r.status === 'confirmed' && 'bg-emerald-100 text-emerald-950',
                        r.status === 'declined' && 'bg-rose-100 text-rose-950',
                        r.status === 'paid' && 'bg-forest-900 text-white',
                        r.status === 'refunded' && 'bg-violet-100 text-violet-950',
                        r.status === 'cancelled_unpaid' && 'bg-rose-700 text-white'
                      )}
                    >
                      {r.status === 'cancelled_unpaid'
                        ? 'Cancelled'
                        : r.status === 'refunded'
                          ? 'Refunded'
                          : r.status}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-[8rem_1fr]">
                    <label className="block">
                      <span className="mb-1 block font-ge text-xs font-bold uppercase tracking-wide text-forest-700">
                        Price (€)
                      </span>
                      <input
                        className="w-full rounded-xl border border-forest-200 bg-white px-3 py-2.5 font-ge text-base"
                        inputMode="decimal"
                        onChange={(e) => setDraftPrice((p) => ({ ...p, [r.id]: e.target.value }))}
                        placeholder="0.00"
                        value={draftPrice[r.id] ?? ''}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block font-ge text-xs font-bold uppercase tracking-wide text-forest-700">
                        Admin note
                      </span>
                      <input
                        className="w-full rounded-xl border border-forest-200 bg-white px-3 py-2.5 font-ge text-base"
                        onChange={(e) => setDraftNote((p) => ({ ...p, [r.id]: e.target.value }))}
                        placeholder="Internal only"
                        value={draftNote[r.id] ?? ''}
                      />
                    </label>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2 font-ge text-sm text-forest-800">
                      Status
                      <select
                        className="rounded-lg border border-forest-200 bg-white px-2 py-2 disabled:opacity-60"
                        disabled={r.status === 'paid' || r.status === 'refunded'}
                        onChange={(e) => void saveRow(r.id, e.target.value)}
                        title={
                          r.status === 'paid' || r.status === 'refunded'
                            ? 'Paid and refunded requests stay on file. Use the price offer refund tools instead of changing status here.'
                            : 'Update request status'
                        }
                        value={r.status}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="rounded-xl border border-forest-200 bg-white px-3 py-2 font-ge text-sm font-semibold text-forest-900 disabled:opacity-60"
                      disabled={busyId === r.id}
                      onClick={() => void saveRow(r.id)}
                      type="button"
                    >
                      Save
                    </button>
                    <button
                      className="rounded-xl bg-gs-green px-3 py-2 font-ge text-sm font-bold text-white disabled:opacity-60"
                      disabled={busyId === r.id || r.status === 'paid' || r.status === 'refunded'}
                      onClick={() => void sendPrice(r.id)}
                      title={
                        r.status === 'paid' || r.status === 'refunded'
                          ? 'Payment or refund is already on file. Sending again would ask the guest to pay twice.'
                          : 'Email this price and show it in the guest portal'
                      }
                      type="button"
                    >
                      {busyId === r.id ? 'Working…' : 'Send price to customer'}
                    </button>
                    {r.client_price_eur != null ? (
                      <span className="font-ge text-xs text-forest-600">
                        Portal shows {fmtEur(Number(r.client_price_eur))}
                        {r.price_sent_at ? ` · sent ${formatDateDdMmYyyy(r.price_sent_at)}` : ''}
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}
