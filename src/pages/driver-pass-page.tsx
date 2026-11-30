import { useCallback, useEffect, useMemo, useState } from 'react'
import { Car, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react'
import { captureDriverModeFromUrl, readDriverModeToken } from '../lib/driver-mode-storage'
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
    bookingId?: string
    pickupLabel?: string
    dropoffLabel?: string
    scheduledAt?: string | null
    timingNote?: string | null
  }
  balanceDueEur?: number
  passUrl?: string
  driverModeActive?: boolean
  canConfirmPickup?: boolean
  pickupConfirmed?: {
    at?: string
    driverName?: string | null
    driverEmail?: string
  } | null
  refreshedAt?: string
  message?: string
}

const BANNER_COPY: Record<
  StatusBanner,
  { title: string; detail: string; tone: 'success' | 'warning' | 'error' | 'muted' }
> = {
  paid_in_full: {
    title: 'PAID IN FULL',
    detail: 'This transfer is cleared for pickup.',
    tone: 'success'
  },
  deposit_paid: {
    title: 'DEPOSIT PAID',
    detail: 'Deposit is on file. Balance may still be due before travel.',
    tone: 'warning'
  },
  not_paid: {
    title: 'NOT PAID',
    detail: 'Payment is still outstanding. Do not depart until Golf Sol Ireland confirms payment.',
    tone: 'error'
  },
  cancelled: {
    title: 'CANCELLED',
    detail: 'This transfer booking is cancelled.',
    tone: 'muted'
  }
}

const toneClass = (tone: (typeof BANNER_COPY)[StatusBanner]['tone']) =>
  cx(
    tone === 'success' && 'border-emerald-500 bg-gradient-to-br from-emerald-50 to-white text-forest-950',
    tone === 'warning' && 'border-amber-500 bg-amber-50 text-forest-950',
    tone === 'error' && 'border-red-500 bg-red-50 text-forest-950',
    tone === 'muted' && 'border-forest-300 bg-forest-100 text-forest-900'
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

const formatDublin = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-IE', {
    timeZone: 'Europe/Dublin',
    dateStyle: 'medium',
    timeStyle: 'short'
  })
}

const fmtEur = (n: number) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 }).format(n)

export function DriverPassPage() {
  const token = useMemo(() => {
    const path = window.location.pathname.replace(/\/+$/, '')
    return path.startsWith('/pass/') ? path.slice('/pass/'.length).split('/')[0]?.trim().toLowerCase() ?? '' : ''
  }, [])

  const [driverToken, setDriverToken] = useState<string | null>(null)

  usePageMeta({
    title: 'Trip pass · Golf Sol Ireland',
    description: 'Live transfer payment status for Costa del Sol driver pickup.',
    canonicalPath: token ? `/pass/${token}` : '/pass',
    noIndex: true
  })

  const [data, setData] = useState<DriverPassPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [confirmFlash, setConfirmFlash] = useState<string | null>(null)

  useEffect(() => {
    setDriverToken(captureDriverModeFromUrl())
  }, [])

  const load = useCallback(async () => {
    if (!token) {
      setError('This trip pass link is incomplete.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      // DEV visual QA: /pass/demo-paid_in_full | demo-deposit_paid | demo-not_paid | demo-cancelled
      if (import.meta.env.DEV && token.startsWith('demo-')) {
        const bannerKey = token.slice('demo-'.length) as StatusBanner
        const statusBanner = BANNER_COPY[bannerKey] ? bannerKey : 'paid_in_full'
        const key = driverToken || readDriverModeToken()
        setData({
          ok: true,
          statusBanner,
          bookingRef: 'GSOL-DEMO-001',
          leadName: 'Thomas O.',
          passengers: 4,
          nextTransfer: {
            bookingId: 'demo-booking-1',
            pickupLabel: 'Málaga Airport AGP',
            dropoffLabel: 'Marbella',
            scheduledAt: '2026-08-26T12:30:00.000Z',
            timingNote: null
          },
          balanceDueEur: statusBanner === 'paid_in_full' ? 0 : statusBanner === 'deposit_paid' ? 320 : 640,
          passUrl: `${window.location.origin}/pass/${token}`,
          driverModeActive: Boolean(key),
          canConfirmPickup: Boolean(key) && (statusBanner === 'paid_in_full' || statusBanner === 'deposit_paid'),
          pickupConfirmed: null,
          refreshedAt: new Date().toISOString()
        })
        return
      }
      const key = driverToken || readDriverModeToken()
      const qs = new URLSearchParams({ token })
      if (key) qs.set('driverToken', key)
      const res = await fetch(`/api/driver-pass?${qs.toString()}`, {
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
  }, [token, driverToken])

  useEffect(() => {
    void load()
    const t = window.setInterval(() => {
      void load()
    }, 45_000)
    return () => window.clearInterval(t)
  }, [load])

  const confirmPickup = async () => {
    const key = driverToken || readDriverModeToken()
    if (!token || !key) {
      setConfirmFlash('Open driver mode from your assignment email first.')
      return
    }
    setConfirmBusy(true)
    setConfirmFlash(null)
    try {
      const res = await fetch('/api/driver-pass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ action: 'confirm-pickup', token, driverToken: key })
      })
      const j = (await res.json().catch(() => ({}))) as {
        message?: string
        alreadyConfirmed?: boolean
        pickupConfirmedAt?: string
      }
      if (!res.ok) {
        setConfirmFlash(j.message ?? 'Could not confirm pickup.')
        return
      }
      setConfirmFlash(
        j.alreadyConfirmed
          ? `Pickup was already confirmed${j.pickupConfirmedAt ? ` at ${formatDublin(j.pickupConfirmedAt)}` : ''}.`
          : `Pickup confirmed${j.pickupConfirmedAt ? ` · ${formatDublin(j.pickupConfirmedAt)} (Dublin)` : ''}.`
      )
      await load()
    } catch {
      setConfirmFlash('Network error while confirming pickup.')
    } finally {
      setConfirmBusy(false)
    }
  }

  const banner = data?.statusBanner ? BANNER_COPY[data.statusBanner] : null
  const next = data?.nextTransfer

  const showDriverConfirm =
    Boolean(data?.canConfirmPickup) && !data?.pickupConfirmed?.at
  const showDriverOnlyNote =
    Boolean(data) &&
    !data?.driverModeActive &&
    !data?.pickupConfirmed?.at &&
    (data?.statusBanner === 'paid_in_full' || data?.statusBanner === 'deposit_paid')

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-fairway-50 via-white to-fairway-50/80">
      <header
        className="border-b border-forest-950 px-5 py-5"
        style={{ backgroundColor: '#062016', color: '#ffffff' }}
      >
        <p
          className="font-ge text-xs font-extrabold uppercase tracking-[0.2em]"
          style={{ color: '#F3E6C0' }}
        >
          Golf Sol Ireland
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold leading-tight" style={{ color: '#ffffff' }}>
          Driver trip pass
        </h1>
        <p className="mt-2 text-base leading-relaxed" style={{ color: '#E8F5EE' }}>
          Live payment status · no login required
        </p>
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
              <p className="mt-2 font-display text-3xl font-bold tracking-tight">{banner.title}</p>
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
                    <p className="font-ge text-xs font-extrabold uppercase tracking-[0.16em] text-brand-600">Transfer</p>
                    <p className="mt-2 text-lg font-semibold leading-snug text-forest-950">
                      {next.pickupLabel} → {next.dropoffLabel}
                    </p>
                    <p className="mt-2 text-base text-forest-700">{formatWhen(next.scheduledAt ?? null, next.timingNote ?? null)}</p>
                  </div>
                </div>
              </div>
            ) : null}

            {data.pickupConfirmed?.at ? (
              <div className="rounded-[1.75rem] border-2 border-emerald-400 bg-emerald-50 px-5 py-5 text-forest-950">
                <p className="flex items-center gap-2 font-display text-xl font-bold">
                  <CheckCircle2 aria-hidden className="h-6 w-6 text-emerald-700" />
                  Pickup complete
                </p>
                <p className="mt-2 text-base leading-relaxed">
                  {formatDublin(data.pickupConfirmed.at)} (Dublin)
                  {data.pickupConfirmed.driverName ? ` · ${data.pickupConfirmed.driverName}` : ''}
                </p>
              </div>
            ) : null}

            {showDriverConfirm ? (
              <button
                className="inline-flex min-h-[3.5rem] w-full items-center justify-center rounded-2xl bg-brand-800 px-5 py-4 text-lg font-bold text-white shadow-md transition hover:bg-brand-700 disabled:cursor-wait disabled:opacity-80"
                disabled={confirmBusy}
                onClick={() => void confirmPickup()}
                type="button"
              >
                {confirmBusy ? 'Confirming…' : 'Confirm pickup'}
              </button>
            ) : null}

            {showDriverOnlyNote ? (
              <p
                className="rounded-2xl border-2 border-forest-300 bg-white px-5 py-4 text-center text-base font-semibold leading-relaxed text-forest-950"
                role="note"
              >
                Only the assigned driver can confirm pickup.
              </p>
            ) : null}

            {data.driverModeActive && !showDriverConfirm && !data.pickupConfirmed ? (
              <p className="rounded-2xl border border-forest-200 bg-forest-50 px-4 py-3 text-center text-base font-medium text-forest-900">
                Driver mode is active on this phone.
              </p>
            ) : null}

            {confirmFlash ? (
              <p className="rounded-2xl border border-forest-200 bg-white px-4 py-3 text-base text-forest-900" role="status">
                {confirmFlash}
              </p>
            ) : null}

            <p className="flex items-start gap-2 text-base leading-relaxed text-forest-700">
              <ShieldCheck aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
              This page refreshes automatically. It never shows email, full surname, or admin links.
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
