import { useEffect, useState } from 'react'
import { FocusTrapDialog } from './focus-trap-dialog'
import { formatIbanGroupsOf4 } from '../lib/format-iban'
import { fetchSitePaymentSettings, type SiteBankPaymentSettings } from '../lib/site-payment-settings'
import { CLIENT_BANK_HOW_TO_PAY_INTRO, CLIENT_BANK_PAYMENT } from '../lib/client-enquiry-document'
import { useAuth } from '../providers/auth-provider'
import { cx } from '../lib/utils'

const FALLBACK_BANK: SiteBankPaymentSettings = {
  accountName: CLIENT_BANK_PAYMENT.accountName,
  bankName: CLIENT_BANK_PAYMENT.bankName,
  iban: CLIENT_BANK_PAYMENT.iban,
  ibanDisplay: CLIENT_BANK_PAYMENT.ibanDisplay,
  bic: CLIENT_BANK_PAYMENT.bic
}

export type HowToPayTarget = {
  readonly kind: 'invoice' | 'transfer' | 'generic'
  readonly id?: string | null
  readonly title: string
  readonly amountEur: number
  readonly paymentReference: string
  /** Optional deposit vs full label for the amount line. */
  readonly amountLabel?: string | null
}

type HowToPayModalProps = {
  readonly open: boolean
  readonly target: HowToPayTarget | null
  readonly onClose: () => void
}

const formatEur = (n: number) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(n)

/**
 * Customer-facing Monzo bank-transfer panel — replaces Stripe Pay invoice / Pay now / Pay deposit.
 */
export function HowToPayModal({ open, target, onClose }: HowToPayModalProps) {
  const { session } = useAuth()
  const [settings, setSettings] = useState<SiteBankPaymentSettings | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const [reportBusy, setReportBusy] = useState(false)
  const [reportMessage, setReportMessage] = useState<string | null>(null)
  const [reportError, setReportError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setReportMessage(null)
    setReportError(null)
    let cancelled = false
    void (async () => {
      const next = await fetchSitePaymentSettings(session?.access_token ?? null)
      if (!cancelled) {
        setSettings(next ?? FALLBACK_BANK)
        setLoaded(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, session?.access_token])

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(key)
      window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600)
    } catch {
      setCopied(null)
    }
  }

  const reportPaid = async () => {
    if (!session?.access_token || !target) return
    setReportBusy(true)
    setReportError(null)
    setReportMessage(null)
    try {
      const res = await fetch('/api/portal-report-paid', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          kind: target.kind,
          id: target.id ?? null,
          paymentReference: target.paymentReference,
          amountEur: target.amountEur,
          title: target.title
        })
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      if (!res.ok) throw new Error(data.message || 'Could not notify the desk.')
      setReportMessage(data.message || 'Thanks — we told the desk. We’ll match your Monzo transfer shortly.')
    } catch (e) {
      setReportError(e instanceof Error ? e.message : 'Could not notify the desk.')
    } finally {
      setReportBusy(false)
    }
  }

  if (!open || !target) return null

  const ibanGrouped = settings ? formatIbanGroupsOf4(settings.ibanDisplay || settings.iban) : ''
  const rows = settings
    ? [
        { label: 'Account name', value: settings.accountName, copy: settings.accountName },
        { label: 'Bank', value: settings.bankName, copy: settings.bankName },
        { label: 'IBAN', value: ibanGrouped, copy: settings.iban.replace(/\s+/g, '').toUpperCase() },
        { label: 'BIC', value: settings.bic, copy: settings.bic }
      ]
    : []

  return (
    <FocusTrapDialog
      active={open}
      className="fixed inset-0 z-[var(--z-modal,90)] flex items-end justify-center bg-[rgba(4,20,12,0.62)] p-0 pt-[calc(var(--ge-fixed-header-h,6rem)+0.5rem)] sm:items-center sm:p-6 sm:pt-6"
      labelledBy="how-to-pay-title"
      onClose={onClose}
    >
      <div className="gsol-modal-panel relative max-h-full w-full max-w-lg overflow-y-auto rounded-t-[1.75rem] border border-forest-100 bg-[#ffffff] pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[min(92dvh,640px)] sm:rounded-[1.75rem]">
        <div className="border-b border-forest-100 px-5 py-4 sm:px-6">
          <p className="font-ge text-[0.7rem] font-extrabold uppercase tracking-[0.16em] text-brand-600">How to pay</p>
          <h2 className="font-display mt-1 text-xl font-semibold text-forest-950 sm:text-2xl" id="how-to-pay-title">
            Bank transfer (Monzo)
          </h2>
          <p className="mt-1 font-ge text-sm text-forest-700">{target.title}</p>
          <button
            aria-label="Close"
            className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full border border-forest-200 bg-white text-forest-800"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </div>

        <div className="space-y-4 px-5 py-5 sm:px-6">
          <div className="rounded-2xl border border-fairway-200 bg-fairway-50/80 px-4 py-3">
            <p className="font-ge text-xs font-extrabold uppercase tracking-[0.14em] text-brand-700">
              {target.amountLabel?.trim() || 'Amount due'}
            </p>
            <p className="mt-1 font-display text-2xl font-semibold text-forest-950">{formatEur(target.amountEur)}</p>
            <p className="mt-2 font-ge text-sm text-forest-800">
              Payment reference:{' '}
              <span className="font-mono font-bold text-forest-950">{target.paymentReference}</span>
              <button
                className="ml-2 rounded-full border border-forest-300 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-forest-800"
                onClick={() => void copyValue('ref', target.paymentReference)}
                type="button"
              >
                {copied === 'ref' ? 'Copied' : 'Copy'}
              </button>
            </p>
          </div>

          <p className="font-ge text-sm leading-relaxed text-forest-700">{CLIENT_BANK_HOW_TO_PAY_INTRO}</p>

          {!loaded ? (
            <p className="font-ge text-sm text-forest-600">Loading bank details…</p>
          ) : !settings ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 font-ge text-sm text-amber-950">
              Bank details are not available right now. WhatsApp the desk and quote reference {target.paymentReference}.
            </p>
          ) : (
            <dl className="grid gap-3 sm:grid-cols-2">
              {rows.map((row) => (
                <div className="rounded-2xl border border-forest-100 bg-offwhite/80 px-4 py-3" key={row.label}>
                  <dt className="font-ge text-[11px] font-extrabold uppercase tracking-[0.14em] text-brand-600">
                    {row.label}
                  </dt>
                  <dd className="mt-1 flex items-start justify-between gap-2">
                    <span className="font-ge text-sm font-semibold text-forest-950">{row.value}</span>
                    <button
                      className="shrink-0 rounded-full border border-forest-300 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-forest-800"
                      onClick={() => void copyValue(row.label, row.copy)}
                      type="button"
                    >
                      {copied === row.label ? 'Copied' : 'Copy'}
                    </button>
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {reportMessage ? (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 font-ge text-sm text-emerald-950" role="status">
              {reportMessage}
            </p>
          ) : null}
          {reportError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 font-ge text-sm text-rose-900" role="alert">
              {reportError}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button
              className={cx(
                'inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-forest-900 px-4 font-ge text-sm font-bold text-white',
                'hover:bg-forest-800 disabled:opacity-60'
              )}
              disabled={reportBusy || !session?.access_token}
              onClick={() => void reportPaid()}
              type="button"
            >
              {reportBusy ? 'Sending…' : 'I’ve paid'}
            </button>
            <button
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-forest-200 bg-white px-4 font-ge text-sm font-semibold text-forest-900"
              onClick={onClose}
              type="button"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </FocusTrapDialog>
  )
}
