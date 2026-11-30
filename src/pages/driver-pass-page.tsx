import { useCallback, useEffect, useMemo, useState } from 'react'
import { Car, RefreshCw, ShieldCheck } from 'lucide-react'
import { usePageMeta } from '../lib/use-page-meta'
import { cx } from '../lib/utils'

type StatusBanner = 'paid_in_full' | 'deposit_paid' | 'not_paid' | 'cancelled'

type DriverPassPayload = {
  ok?: boolean
  statusBanner?: StatusBanner
  bookingRef?: string
  leadName?: string
  passengers?: number | null
  nextTransfer?: {
    pickupLabel?: string
    dropoffLabel?: string
    scheduledAt?: string | null
    timingNote?: string | null
  }
  balanceDueEur?: number
  passUrl?: string
  refreshedAt?: string
  message?: string
}

const BANNER_COPY: Record<
  StatusBanner,
  { title: string; detail: string; tone: 'success' | 'warning' | 'error' | 'muted' }
> = {
  paid_in_full: {
    title: 'Paid in full',
    detail: 'This transfer is cleared for pickup. Show this screen to your driver.',
    tone: 'success'
  },
  deposit_paid: {
    title: 'Deposit received',
    detail: 'Deposit is on file. Balance is due before travel unless ops has confirmed otherwise.',
    tone: 'warning'
  },
  not_paid: {
    title: 'Not paid yet',
    detail: 'Payment is still outstanding. Do not travel until Golf Sol Ireland confirms payment.',
    tone: 'error'
  },
  cancelled: {
    title: 'Cancelled',
    detail: 'This transfer booking is cancelled. Contact Golf Sol Ireland if you think this is wrong.',
    tone: 'muted'
  }
}

const toneClass = (tone: (typeof BANNER_COPY)[StatusBanner]['tone']) =>
  cx(
    tone === 'success' && 'border-emerald-400 bg-gradient-to-br from-fairway-50 to-white text-forest-950',
    tone === 'warning' && 'border-amber-400 bg-amber-50 text-forest-950',
    tone === 'error' && 'border-red-400 bg-red-50 text-forest-950',
    tone === 'muted' && 'border-forest-200 bg-forest-50 text-forest-900'
  )

const formatWhen = (iso: string | null | undefined, timingNote: string | null | undefined) => {
  if (iso) {
    const d = new Date(iso)
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Madrid'
      })
    }
  }
  return (timingNote ?? '').trim() || 'ASAP · next available driver'
}

const fmtEur = (n: number) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }).format(n)

export function DriverPassPage() {
  const token = useMemo(() => {
    const path = window.location.pathname.replace(/\/+$/, '')
    return path.startsWith('/pass/') ? path.slice('/pass/'.length).split('/')[0]?.trim().toLowerCase() ?? '' : ''
  }, [])

  usePageMeta({
    title: 'Trip pass · Golf Sol Ireland',
    description: 'Live transfer payment status for your Costa del Sol driver pickup.',
    canonicalPath: token ? `/pass/${token}` : '/pass',
    noIndex: true
  })

  const [data, setData] = useState<DriverPassPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!token) {
      setError('This trip pass link is incomplete.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/driver-pass?token=${encodeURIComponent(token)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' }
      })
      const j = (await res.json().catch(() => ({}))) as DriverPassPayload
      if (!res.ok) {
        setData(null)
        setError(j.message ?? 'Could not load trip pass.')
        return
      }
      setData(j)
    } catch {
      setError('Network error. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }, [token])

  useEffect(() => {
    void load()
    const t = window.setInterval(() => {
      void load()
    }, 45_000)
    return () => window.clearInterval(t)
  }, [load])

  const banner = data?.statusBanner ? BANNER_COPY[data.statusBanner] : null
  const next = data?.nextTransfer

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-fairway-50 via-white to-fairway-50/80">
      <header className="border-b border-forest-100 bg-brand-900 px-5 py-5 text-white">
        <p className="font-ge text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-100/90">Golf Sol Ireland</p>
        <h1 className="mt-2 font-display text-2xl font-bold leading-tight">Driver trip pass</h1>
        <p className="mt-2 text-base leading-relaxed text-emerald-50/90">Live payment status · no login required</p>
      </header>

      <main className="mx-auto max-w-md px-4 pb-16 pt-6">
        {!token ? (
          <p className="text-lg font-semibold text-red-800" role="alert">
            Missing pass token. Open the QR link from the guest&apos;s phone.
          </p>
        ) : null}

        {error ? (
          <div className="mb-6 rounded-2xl border border-red-300 bg-red-50 px-5 py-4 text-lg text-forest-950" role="alert">
            {error}
          </div>
        ) : null}

        {busy && !data ? (
          <p className="text-center text-lg text-forest-600" aria-live="polite">
            Loading live status…
          </p>
        ) : null}

        {banner && data ? (
          <div className="space-y-5">
            <div className={cx('rounded-[1.75rem] border-2 px-5 py-6 shadow-soft', toneClass(banner.tone))}>
              <p className="font-ge text-xs font-extrabold uppercase tracking-[0.18em] text-brand-700">Status</p>
              <p className="mt-2 font-display text-3xl font-bold">{banner.title}</p>
              <p className="mt-3 text-lg leading-relaxed">{banner.detail}</p>
              {data.statusBanner === 'deposit_paid' && typeof data.balanceDueEur === 'number' ? (
                <p className="mt-4 text-xl font-bold text-amber-900">Balance due: {fmtEur(data.balanceDueEur)}</p>
              ) : null}
            </div>

            <div className="rounded-[1.75rem] border border-forest-100 bg-white p-5 shadow-soft">
              <p className="font-ge text-xs font-extrabold uppercase tracking-[0.16em] text-brand-600">Booking</p>
              <p className="mt-2 font-display text-2xl font-bold text-forest-950">{data.bookingRef ?? '—'}</p>
              <p className="mt-3 text-lg text-forest-800">
                <span className="font-semibold">Lead guest:</span> {data.leadName ?? 'Guest'}
              </p>
              {typeof data.passengers === 'number' ? (
                <p className="mt-1 text-lg text-forest-800">
                  <span className="font-semibold">Passengers:</span> {data.passengers}
                </p>
              ) : null}
            </div>

            {next ? (
              <div className="rounded-[1.75rem] border border-forest-100 bg-white p-5 shadow-soft">
                <div className="flex items-start gap-3">
                  <Car aria-hidden className="mt-1 h-6 w-6 shrink-0 text-brand-600" />
                  <div>
                    <p className="font-ge text-xs font-extrabold uppercase tracking-[0.16em] text-brand-600">Next transfer</p>
                    <p className="mt-2 text-lg font-semibold leading-snug text-forest-950">
                      {next.pickupLabel} → {next.dropoffLabel}
                    </p>
                    <p className="mt-2 text-base text-forest-700">{formatWhen(next.scheduledAt ?? null, next.timingNote ?? null)}</p>
                  </div>
                </div>
              </div>
            ) : null}

            <p className="flex items-start gap-2 text-base leading-relaxed text-forest-700">
              <ShieldCheck aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
              This page refreshes automatically. It never shows email, phone, or admin links.
            </p>

            <button
              className="inline-flex min-h-[3rem] w-full items-center justify-center gap-2 rounded-2xl border-2 border-forest-200 bg-white px-5 py-3 text-base font-bold text-forest-900"
              disabled={busy}
              onClick={() => void load()}
              type="button"
            >
              <RefreshCw aria-hidden className={cx('h-5 w-5', busy && 'animate-spin')} />
              Refresh now
            </button>
          </div>
        ) : null}
      </main>
    </div>
  )
}