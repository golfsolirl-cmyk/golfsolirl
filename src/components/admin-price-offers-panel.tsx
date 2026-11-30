import { useCallback, useEffect, useMemo, useState } from 'react'
import { AdminPriceAcceptedBadge } from './admin-price-accepted-badge'
import { formatDateDdMmYyyy } from '../lib/date-format-ie'
import { PRICE_OFFER_ADMIN_FILTERS, type PriceOfferAdminRow } from '../lib/price-offer'
import { useAuth } from '../providers/auth-provider'
import { cx } from '../lib/utils'

const DEFAULT_PAYMENT_METHOD = 'Bank transfer (Monzo)'

const fmtEur = (n: number) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(n)

export function AdminPriceOffersPanel() {
  const { session } = useAuth()
  const token = session?.access_token ?? null
  const [rows, setRows] = useState<PriceOfferAdminRow[]>([])
  const [loading, setLoading] = useState(true)
  const [tableMissing, setTableMissing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [filter, setFilter] = useState('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [paymentMethodById, setPaymentMethodById] = useState<Record<string, string>>({})
  const [refundDialogId, setRefundDialogId] = useState<string | null>(null)
  const [refundNote, setRefundNote] = useState('')

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/price-offer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action: 'admin_list' })
      })
      const data = (await res.json().catch(() => ({}))) as {
        offers?: PriceOfferAdminRow[]
        tableMissing?: boolean
        code?: string
        message?: string
      }
      if (data.tableMissing || data.code === 'TABLE_MISSING') {
        setTableMissing(true)
        setRows([])
        return
      }
      if (!res.ok) throw new Error(data.message || 'Could not load price offers.')
      setTableMissing(false)
      const list = data.offers ?? []
      setRows(list)
      const methods: Record<string, string> = {}
      for (const o of list) {
        methods[o.id] = String(o.payment_method || '').trim() || DEFAULT_PAYMENT_METHOD
      }
      setPaymentMethodById(methods)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Load failed.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  const filteredRows = useMemo(() => {
    if (filter === 'all') return rows
    return rows.filter((r) => r.status === filter)
  }, [rows, filter])

  const api = async (body: Record<string, unknown>) => {
    if (!token) throw new Error('Sign in again as admin.')
    const res = await fetch('/api/price-offer', {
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

  const runAction = async (offerId: string, body: Record<string, unknown>) => {
    setBusyId(offerId)
    setError(null)
    setStatusMsg(null)
    try {
      const data = await api(body)
      setStatusMsg(data.message || 'Saved.')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed.')
    } finally {
      setBusyId(null)
    }
  }

  const markPaid = async (row: PriceOfferAdminRow) => {
    const method = (paymentMethodById[row.id] ?? DEFAULT_PAYMENT_METHOD).trim() || DEFAULT_PAYMENT_METHOD
    const ok = window.confirm(
      `Mark as paid — ${fmtEur(row.accepted_amount_eur ?? row.amount_eur)} via ${method}?`
    )
    if (!ok) return
    await runAction(row.id, {
      action: 'admin_mark_paid',
      offerId: row.id,
      paymentMethod: method
    })
  }

  const reopen = async (row: PriceOfferAdminRow) => {
    const ok = window.confirm('Reopen this offer for the customer to accept and pay again?')
    if (!ok) return
    await runAction(row.id, { action: 'admin_reopen', offerId: row.id })
  }

  const resendReceipt = async (row: PriceOfferAdminRow) => {
    await runAction(row.id, { action: 'admin_resend_receipt', offerId: row.id })
  }

  const issueRefund = async (row: PriceOfferAdminRow) => {
    setRefundDialogId(row.id)
    setRefundNote('')
  }

  const confirmRefund = async (row: PriceOfferAdminRow) => {
    setRefundDialogId(null)
    await runAction(row.id, {
      action: 'admin_issue_refund',
      offerId: row.id,
      refundNote: refundNote.trim()
    })
    setRefundNote('')
  }

  const resendRefundReceipt = async (row: PriceOfferAdminRow) => {
    await runAction(row.id, { action: 'admin_resend_refund_receipt', offerId: row.id })
  }

  const customerLabel = (row: PriceOfferAdminRow) => {
    const name = row.customer?.full_name?.trim() || 'Guest'
    const email = row.customer?.email?.trim()
    return email ? `${name} · ${email}` : name
  }

  return (
    <section
      className="scroll-mt-28 rounded-[2rem] border border-forest-100 bg-white p-5 shadow-soft sm:p-7"
      id="admin-hub-price-offers"
    >
      <p className="font-ge text-xs font-extrabold uppercase tracking-[0.18em] text-gs-green">Price offers</p>
      <h2 className="mt-1 font-display text-2xl font-semibold text-forest-950">Portal prices &amp; payments</h2>
      <p className="mt-2 max-w-2xl font-ge text-sm leading-relaxed text-forest-700">
        Sent prices, customer accepts, bank transfer, receipts, and refunds — one queue for every offer type.
      </p>

      {tableMissing ? (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-ge text-sm text-amber-950">
          Apply Supabase migration{' '}
          <code className="font-mono text-xs">20261130140000_portal_price_offers.sql</code> to enable this queue.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 font-ge text-sm font-semibold text-forest-800">
          Filter
          <select
            className="rounded-xl border border-forest-200 bg-white px-3 py-2 font-ge text-sm"
            onChange={(e) => setFilter(e.target.value)}
            value={filter}
          >
            {PRICE_OFFER_ADMIN_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
      </div>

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

      {!loading && !tableMissing && filteredRows.length === 0 ? (
        <p className="mt-4 font-ge text-sm text-forest-600">No price offers in this filter.</p>
      ) : null}

      <ul className="mt-6 space-y-4">
        {filteredRows.map((row) => {
          const busy = busyId === row.id
          const canMarkPaid = row.status === 'accepted' || row.status === 'cancelled_unpaid'
          const canReopen = row.status === 'cancelled_unpaid'
          const canResendReceipt =
            (row.status === 'paid' || row.status === 'refunded') && Boolean(row.receipt_number?.trim())
          const canRefund = row.status === 'paid' && !row.refunded_at
          const canResendRefundReceipt = row.status === 'refunded' && Boolean(row.refund_receipt_number?.trim())

          return (
            <li
              className="rounded-[1.5rem] border border-forest-100 bg-forest-50/40 p-4 sm:p-5"
              key={row.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-ge text-base font-extrabold text-forest-950">{row.title}</p>
                  <p className="mt-0.5 font-ge text-sm text-forest-700">{customerLabel(row)}</p>
                  {row.summary ? (
                    <p className="mt-1 max-w-2xl font-ge text-sm text-forest-800">{row.summary}</p>
                  ) : null}
                  <p className="mt-2 font-ge text-sm font-bold text-forest-950">
                    {fmtEur(row.amount_eur)}
                    {row.price_sent_at ? (
                      <span className="font-normal text-forest-600"> · sent {formatDateDdMmYyyy(row.price_sent_at)}</span>
                    ) : null}
                  </p>
                </div>
                <AdminPriceAcceptedBadge
                  customerAcceptedAt={row.customer_accepted_at}
                  customerName={row.customer?.full_name}
                  paidAt={row.paid_at}
                  refundedAt={row.refunded_at}
                  status={row.status}
                />
              </div>

              {(row.receipt_number || row.refund_receipt_number) && (
                <p className="mt-2 font-ge text-xs text-forest-600">
                  {row.receipt_number ? (
                    <span className="mr-3">
                      Receipt <span className="font-mono font-semibold text-forest-900">{row.receipt_number}</span>
                    </span>
                  ) : null}
                  {row.refund_receipt_number ? (
                    <span>
                      Refund receipt{' '}
                      <span className="font-mono font-semibold text-forest-900">{row.refund_receipt_number}</span>
                    </span>
                  ) : null}
                </p>
              )}

              {refundDialogId === row.id ? (
                <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50/80 p-3">
                  <p className="font-ge text-sm font-semibold text-violet-950">
                    Full refund of {fmtEur(row.accepted_amount_eur ?? row.amount_eur)}?
                  </p>
                  <textarea
                    className="mt-2 min-h-[72px] w-full rounded-xl border border-violet-200 bg-white px-3 py-2 font-ge text-sm"
                    onChange={(e) => setRefundNote(e.target.value)}
                    placeholder="Optional note for records…"
                    value={refundNote}
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      className="rounded-xl bg-violet-900 px-3 py-2 font-ge text-sm font-bold text-white disabled:opacity-60"
                      disabled={busy}
                      onClick={() => void confirmRefund(row)}
                      type="button"
                    >
                      Confirm refund
                    </button>
                    <button
                      className="rounded-xl border border-forest-200 bg-white px-3 py-2 font-ge text-sm font-semibold disabled:opacity-60"
                      disabled={busy}
                      onClick={() => {
                        setRefundDialogId(null)
                        setRefundNote('')
                      }}
                      type="button"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {canMarkPaid ? (
                  <>
                    <input
                      className="min-w-[12rem] rounded-xl border border-forest-200 bg-white px-3 py-2 font-ge text-sm"
                      onChange={(e) =>
                        setPaymentMethodById((p) => ({
                          ...p,
                          [row.id]: e.target.value
                        }))
                      }
                      placeholder={DEFAULT_PAYMENT_METHOD}
                      value={paymentMethodById[row.id] ?? DEFAULT_PAYMENT_METHOD}
                    />
                    <button
                      className="rounded-xl bg-gs-green px-3 py-2 font-ge text-sm font-bold text-white disabled:opacity-60"
                      disabled={busy}
                      onClick={() => void markPaid(row)}
                      type="button"
                    >
                      Mark as paid
                    </button>
                  </>
                ) : null}

                {canReopen ? (
                  <button
                    className="rounded-xl border border-forest-200 bg-white px-3 py-2 font-ge text-sm font-semibold text-forest-900 disabled:opacity-60"
                    disabled={busy}
                    onClick={() => void reopen(row)}
                    type="button"
                  >
                    Reopen
                  </button>
                ) : null}

                {canResendReceipt ? (
                  <button
                    className="rounded-xl border border-forest-200 bg-white px-3 py-2 font-ge text-sm font-semibold text-forest-900 disabled:opacity-60"
                    disabled={busy}
                    onClick={() => void resendReceipt(row)}
                    type="button"
                  >
                    Resend receipt
                  </button>
                ) : null}

                {canRefund ? (
                  <button
                    className={cx(
                      'rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 font-ge text-sm font-semibold text-violet-950 disabled:opacity-60'
                    )}
                    disabled={busy || refundDialogId === row.id}
                    onClick={() => void issueRefund(row)}
                    type="button"
                  >
                    Issue refund
                  </button>
                ) : null}

                {canResendRefundReceipt ? (
                  <button
                    className="rounded-xl border border-forest-200 bg-white px-3 py-2 font-ge text-sm font-semibold text-forest-900 disabled:opacity-60"
                    disabled={busy}
                    onClick={() => void resendRefundReceipt(row)}
                    type="button"
                  >
                    Resend refund receipt
                  </button>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}