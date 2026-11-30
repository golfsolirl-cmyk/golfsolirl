import { useState, type FormEvent } from 'react'
import { MinimalLoginShell } from '../components/minimal-login-shell'
import { isSafeInternalPath } from '../lib/internal-redirect'

const FORGOT_REFERENCE_NEUTRAL_MESSAGE =
  "If that email matches a booking, we've sent your reference number."

/**
 * TOW-style client portal login: email + booking reference (or open a private /portal/:token link).
 * No password and no email code by default.
 */
export function PortalLoginPage() {
  const params = new URLSearchParams(window.location.search)
  const nextRaw = params.get('next') ?? ''
  const safeNext = nextRaw && isSafeInternalPath(nextRaw) ? nextRaw : null

  const [email, setEmail] = useState('')
  const [reference, setReference] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [forgotOpen, setForgotOpen] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotBusy, setForgotBusy] = useState(false)
  const [forgotMessage, setForgotMessage] = useState<string | null>(null)

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const res = await fetch('/api/portal-login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          reference: reference.trim(),
          ...(safeNext ? { next: safeNext } : {})
        })
      })
      const data = (await res.json().catch(() => ({}))) as {
        message?: string
        error?: string
        redirectTo?: string
        path?: string
      }
      if (!res.ok) {
        setError(
          data.message ||
            data.error ||
            "We couldn't open your portal. Check the email and reference from your confirmation."
        )
        return
      }
      if (data.redirectTo) {
        window.location.replace(data.redirectTo)
        return
      }
      if (data.path) {
        window.location.replace(data.path)
        return
      }
      window.location.replace(safeNext ?? '/dashboard')
    } catch {
      setError('Network error. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const onForgotSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setForgotBusy(true)
    setForgotMessage(null)
    try {
      const res = await fetch('/api/portal-forgot-reference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() || email.trim() })
      })
      const data = (await res.json().catch(() => ({}))) as { message?: string }
      setForgotMessage(data.message?.trim() || FORGOT_REFERENCE_NEUTRAL_MESSAGE)
    } catch {
      setForgotMessage(FORGOT_REFERENCE_NEUTRAL_MESSAGE)
    } finally {
      setForgotBusy(false)
    }
  }

  return (
    <MinimalLoginShell
      helper="Email and reference from your confirmation."
      title="Open your portal"
      whatsappMessage="Hi Golf Sol Ireland — I need help opening my client portal."
    >
      <form aria-label="Open your portal" className="space-y-4" noValidate onSubmit={(e) => void onSubmit(e)}>
        <div>
          <label className="mb-1.5 block font-ge text-sm font-semibold text-forest-950" htmlFor="portal-email">
            Email
          </label>
          <input
            autoComplete="email"
            className="w-full rounded-xl border-2 border-[rgba(11,77,59,0.45)] bg-white px-3 py-3 font-ge text-base text-forest-950 shadow-sm outline-none placeholder:text-forest-400 focus:border-gs-green focus:ring-2 focus:ring-gs-green/25"
            id="portal-email"
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            type="email"
            value={email}
          />
        </div>
        <div>
          <label className="mb-1.5 block font-ge text-sm font-semibold text-forest-950" htmlFor="portal-ref">
            Your reference
          </label>
          <input
            autoComplete="off"
            className="w-full rounded-xl border-2 border-[rgba(11,77,59,0.45)] bg-white px-3 py-3 font-mono text-base uppercase text-forest-950 shadow-sm outline-none placeholder:text-forest-400 focus:border-gs-green focus:ring-2 focus:ring-gs-green/25"
            id="portal-ref"
            onChange={(e) => setReference(e.target.value)}
            placeholder="GSI-XXXX-XXXX"
            required
            value={reference}
          />
          <button
            className="mt-2 font-ge text-sm font-semibold text-fairway-800 underline decoration-fairway-600/40 underline-offset-2 hover:text-forest-950"
            onClick={() => {
              setForgotOpen(true)
              setForgotMessage(null)
              if (!forgotEmail.trim() && email.trim()) {
                setForgotEmail(email.trim())
              }
            }}
            type="button"
          >
            Forgot your reference number?
          </button>
        </div>
        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 font-ge text-sm text-rose-900" role="alert">
            {error}
          </p>
        ) : null}
        <button
          className="inline-flex w-full min-h-12 items-center justify-center rounded-xl bg-forest-900 px-4 py-3.5 font-ge text-base font-bold text-white transition hover:bg-forest-800 disabled:opacity-60"
          disabled={busy}
          type="submit"
        >
          {busy ? 'Opening…' : 'Open my portal'}
        </button>
      </form>

      {forgotOpen ? (
        <div
          className="mt-6 rounded-2xl border border-forest-200 bg-offwhite/80 p-4 sm:p-5"
          id="forgot-reference"
        >
          <p className="font-ge text-sm font-semibold text-forest-950">Forgot your reference number?</p>
          <p className="mt-1 font-ge text-sm leading-relaxed text-forest-700">
            Enter the email you used on your booking. We will email your reference if we find a match.
          </p>
          <form aria-label="Recover reference number" className="mt-4 space-y-3" noValidate onSubmit={(e) => void onForgotSubmit(e)}>
            <div>
              <label className="mb-1.5 block font-ge text-sm font-semibold text-forest-950" htmlFor="forgot-ref-email">
                Email
              </label>
              <input
                autoComplete="email"
                className="w-full rounded-xl border-2 border-[rgba(11,77,59,0.45)] bg-white px-3 py-3 font-ge text-base text-forest-950 shadow-sm outline-none placeholder:text-forest-400 focus:border-gs-green focus:ring-2 focus:ring-gs-green/25"
                id="forgot-ref-email"
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="you@example.com"
                required
                type="email"
                value={forgotEmail}
              />
            </div>
            {forgotMessage ? (
              <p className="rounded-xl border border-fairway-200 bg-fairway-50/80 px-3 py-2.5 font-ge text-sm text-forest-900" role="status">
                {forgotMessage}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-forest-900 px-4 py-2.5 font-ge text-sm font-bold text-white transition hover:bg-forest-800 disabled:opacity-60 sm:flex-none"
                disabled={forgotBusy}
                type="submit"
              >
                {forgotBusy ? 'Sending…' : 'Email my reference'}
              </button>
              <button
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-forest-200 bg-white px-4 py-2.5 font-ge text-sm font-semibold text-forest-800"
                disabled={forgotBusy}
                onClick={() => {
                  setForgotOpen(false)
                  setForgotMessage(null)
                }}
                type="button"
              >
                Close
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </MinimalLoginShell>
  )
}
