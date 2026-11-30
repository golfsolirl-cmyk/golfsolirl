import { useState } from 'react'
import { formatDateDdMmYyyy } from '../lib/date-format-ie'
import {
  assertPriceOfferQuestionMessage,
  isPriceOfferFrozen,
  priceOfferCancelledDetail,
  priceOfferStatusLabel,
  type PriceOfferAcceptCardOffer
} from '../lib/price-offer'
import { cx } from '../lib/utils'

type Props = {
  readonly offer: PriceOfferAcceptCardOffer
  readonly accessToken: string | null
  readonly onChanged?: () => void | Promise<void>
}

const fmtEur = (n: number) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(n)

const statusBadgeClass = (status: string) => {
  switch (status) {
    case 'priced':
      return 'bg-gold-100 text-forest-950'
    case 'accepted':
      return 'bg-sky-100 text-sky-950'
    case 'paid':
      return 'bg-forest-900 text-white'
    case 'refunded':
      return 'bg-violet-100 text-violet-950'
    case 'cancelled_unpaid':
      return 'bg-rose-700 text-white'
    case 'declined':
      return 'bg-amber-100 text-amber-950'
    default:
      return 'bg-forest-100 text-forest-900'
  }
}

export function PriceAcceptCard({ offer, accessToken, onChanged }: Props) {
  const frozen = isPriceOfferFrozen(offer.status)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [questionOpen, setQuestionOpen] = useState(false)
  const [questionText, setQuestionText] = useState('')

  const displayAmount = offer.accepted_amount_eur ?? offer.amount_eur

  const apiPost = async (body: Record<string, unknown>) => {
    if (!accessToken) throw new Error('Sign in again to manage this price.')
    const res = await fetch('/api/price-offer', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify(body)
    })
    const data = (await res.json().catch(() => ({}))) as { message?: string; code?: string }
    if (!res.ok) throw new Error(data.message || 'Request failed.')
    return data
  }

  const onAccept = async () => {
    setError(null)
    setBusy(true)
    try {
      await apiPost({
        action: 'accept',
        offerId: offer.id,
        expectedAmountEur: offer.amount_eur
      })
      await onChanged?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not accept.')
    } finally {
      setBusy(false)
    }
  }

  const onSendQuestion = async () => {
    setError(null)
    const checked = assertPriceOfferQuestionMessage(questionText)
    if (!checked.ok) {
      setError(checked.message)
      return
    }
    setBusy(true)
    try {
      await apiPost({
        action: 'question',
        offerId: offer.id,
        message: checked.message
      })
      setQuestionOpen(false)
      setQuestionText('')
      await onChanged?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send your message.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <article
      className={cx(
        'rounded-2xl border border-forest-100 bg-forest-50/60 p-4 sm:p-5',
        frozen && 'opacity-60 grayscale-[0.15]'
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-ge text-xs font-extrabold uppercase tracking-[0.14em] text-gs-green">
            {fmtEur(Number(displayAmount))}
          </p>
          <h3 className="mt-1 font-ge text-lg font-extrabold text-forest-950">{offer.title}</h3>
          {offer.summary ? (
            <p className="mt-1 font-ge text-sm leading-relaxed text-forest-800">{offer.summary}</p>
          ) : null}
        </div>
        <span
          className={cx(
            'shrink-0 rounded-full px-3 py-1 font-ge text-xs font-bold uppercase tracking-wide',
            statusBadgeClass(offer.status)
          )}
        >
          {priceOfferStatusLabel(offer.status)}
        </span>
      </div>

      {offer.status === 'cancelled_unpaid' ? (
        <p className="mt-3 font-ge text-sm text-forest-700">{priceOfferCancelledDetail}</p>
      ) : null}

      {offer.status === 'refunded' && offer.refunded_at ? (
        <p className="mt-3 font-ge text-sm text-forest-700">
          Refunded on {formatDateDdMmYyyy(offer.refunded_at)}
        </p>
      ) : null}

      {offer.status === 'accepted' ? (
        <div className="mt-4 space-y-2">
          <p className="font-ge text-sm font-semibold text-emerald-900">
            You accepted this price
            {offer.customer_accepted_at ? ` on ${formatDateDdMmYyyy(offer.customer_accepted_at)}` : ''}.
          </p>
          {offer.payment_reference ? (
            <p className="font-ge text-sm text-forest-800">
              Payment reference:{' '}
              <span className="font-mono font-semibold text-forest-950">{offer.payment_reference}</span>
            </p>
          ) : (
            <p className="font-ge text-sm text-forest-700">
              Use the bank details we sent you by email for this reference amount.
            </p>
          )}
        </div>
      ) : null}

      {offer.status === 'paid' ? (
        <div className="mt-4 space-y-1">
          {offer.receipt_number ? (
            <p className="font-ge text-sm text-forest-800">
              Receipt <span className="font-mono font-semibold">{offer.receipt_number}</span>
            </p>
          ) : null}
          <p className="font-ge text-sm text-forest-700">
            Your receipt is in{' '}
            <a className="font-semibold text-gs-green underline decoration-forest-200 underline-offset-2" href="/dashboard">
              Documents
            </a>{' '}
            on your portal.
          </p>
        </div>
      ) : null}

      {offer.status === 'declined' ? (
        <p className="mt-3 font-ge text-sm text-forest-700">Your question was sent to the desk. We will reply by email.</p>
      ) : null}

      {error ? (
        <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 font-ge text-sm text-rose-900" role="alert">
          {error}
        </p>
      ) : null}

      {offer.status === 'priced' ? (
        <div className={cx('mt-4 space-y-3', frozen && 'pointer-events-none')}>
          <button
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-gs-green px-4 py-2.5 font-ge text-sm font-bold text-white transition hover:bg-forest-800 disabled:opacity-60 sm:w-auto"
            disabled={busy || !accessToken}
            onClick={() => void onAccept()}
            type="button"
          >
            {busy ? 'Working…' : 'Accept this price'}
          </button>
          {!questionOpen ? (
            <button
              className="block font-ge text-sm font-semibold text-forest-800 underline decoration-gold-300 underline-offset-2 disabled:opacity-60"
              disabled={busy || !accessToken}
              onClick={() => setQuestionOpen(true)}
              type="button"
            >
              Question / decline
            </button>
          ) : (
            <div className="space-y-2">
              <label className="block">
                <span className="mb-1 block font-ge text-xs font-bold uppercase tracking-wide text-forest-700">
                  Message for the desk
                </span>
                <textarea
                  className="min-h-[80px] w-full rounded-xl border border-forest-200 bg-white px-3 py-2.5 font-ge text-sm"
                  disabled={busy}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Ask a question or let us know if this price does not work…"
                  value={questionText}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  className="rounded-xl bg-forest-900 px-3 py-2 font-ge text-sm font-bold text-white disabled:opacity-60"
                  disabled={busy}
                  onClick={() => void onSendQuestion()}
                  type="button"
                >
                  Send
                </button>
                <button
                  className="rounded-xl border border-forest-200 bg-white px-3 py-2 font-ge text-sm font-semibold text-forest-900 disabled:opacity-60"
                  disabled={busy}
                  onClick={() => {
                    setQuestionOpen(false)
                    setQuestionText('')
                  }}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </article>
  )
}