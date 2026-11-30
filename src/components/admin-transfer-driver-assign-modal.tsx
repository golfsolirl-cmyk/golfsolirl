import { useCallback, useEffect, useState } from 'react'
import { Car, X } from 'lucide-react'
import { LuxuryButton } from './ui/button'
import { TransferPaymentStatusBadge } from './transfer-payment-status-badge'

type AssignBookingTarget = {
  readonly id: string
  readonly pickup_label: string
  readonly dropoff_label: string
  readonly payment_status?: string | null
  readonly deposit_percent?: number | null
  readonly enquiry_reference_id?: string | null
}

type LatestAssignment = {
  readonly driver_email?: string
  readonly driver_name?: string | null
  readonly driver_phone?: string | null
  readonly sent_at?: string
}

type AdminTransferDriverAssignModalProps = {
  readonly accessToken: string | null
  readonly row: AssignBookingTarget | null
  readonly defaultDriverEmail?: string
  readonly onClose: () => void
  readonly onSent?: (assignment: LatestAssignment) => void
}

export function AdminTransferDriverAssignModal({
  accessToken,
  row,
  defaultDriverEmail = '',
  onClose,
  onSent
}: AdminTransferDriverAssignModalProps) {
  const [driverEmail, setDriverEmail] = useState(defaultDriverEmail)
  const [driverName, setDriverName] = useState('')
  const [driverPhone, setDriverPhone] = useState('')
  const [note, setNote] = useState('')
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [subject, setSubject] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [latest, setLatest] = useState<LatestAssignment | null>(null)

  const post = useCallback(
    async (action: 'preview' | 'send' | 'list') => {
      if (!row || !accessToken) {
        setMessage('Sign in again as admin.')
        return null
      }
      setBusy(action)
      setMessage(null)
      try {
        const res = await fetch('/api/transfer-driver-assign', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            action,
            transferBookingId: row.id,
            driverEmail: driverEmail.trim(),
            driverName: driverName.trim(),
            driverPhone: driverPhone.trim(),
            note: note.trim()
          })
        })
        const data = (await res.json().catch(() => ({}))) as {
          message?: string
          html?: string
          subject?: string
          latest?: LatestAssignment | null
          assignment?: LatestAssignment
          sentAt?: string
        }
        if (!res.ok) {
          setMessage(data.message ?? 'Request failed.')
          return null
        }
        return data
      } finally {
        setBusy(null)
      }
    },
    [accessToken, driverEmail, driverName, driverPhone, note, row]
  )

  useEffect(() => {
    if (!row) {
      return
    }
    setDriverEmail(defaultDriverEmail)
    setDriverName('')
    setDriverPhone('')
    setNote('')
    setPreviewHtml(null)
    setSubject(null)
    setMessage(null)
    setLatest(null)
    void (async () => {
      const data = await post('list')
      if (data?.latest) {
        setLatest(data.latest)
        if (data.latest.driver_email) {
          setDriverEmail(data.latest.driver_email)
        }
        if (data.latest.driver_name) {
          setDriverName(String(data.latest.driver_name))
        }
        if (data.latest.driver_phone) {
          setDriverPhone(String(data.latest.driver_phone))
        }
      }
    })()
  }, [defaultDriverEmail, post, row])

  if (!row) {
    return null
  }

  const onPreview = async () => {
    const data = await post('preview')
    if (!data) {
      return
    }
    setPreviewHtml(typeof data.html === 'string' ? data.html : null)
    setSubject(typeof data.subject === 'string' ? data.subject : null)
    setMessage('Preview updated.')
  }

  const onSend = async () => {
    const data = await post('send')
    if (!data) {
      return
    }
    const assignment = data.assignment ?? {
      driver_email: driverEmail.trim(),
      driver_name: driverName.trim() || null,
      driver_phone: driverPhone.trim() || null,
      sent_at: data.sentAt
    }
    setLatest(assignment)
    onSent?.(assignment)
    setMessage(`Driver pass emailed to ${driverEmail.trim()}.`)
  }

  return (
    <div
      aria-labelledby="driver-assign-title"
      aria-modal="true"
      className="fixed inset-0 z-[85] flex items-end justify-center bg-forest-950/50 p-4 sm:items-center"
      role="dialog"
    >
      <button aria-label="Close" className="absolute inset-0 cursor-default" onClick={onClose} type="button" />
      <div className="relative z-[86] w-full max-w-2xl overflow-hidden rounded-[1.75rem] border border-forest-100 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-forest-100 bg-gradient-to-br from-fairway-50 to-white px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest-900 text-white">
              <Car aria-hidden className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-forest-950" id="driver-assign-title">
                Assign driver (email pass)
              </h2>
              <p className="mt-1 text-sm text-forest-700">
                {row.pickup_label} → {row.dropoff_label}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <TransferPaymentStatusBadge
                  deposit_percent={row.deposit_percent}
                  payment_status={row.payment_status}
                  size="sm"
                />
                {row.enquiry_reference_id ? (
                  <span className="font-mono text-xs font-semibold text-forest-800">{row.enquiry_reference_id}</span>
                ) : null}
              </div>
            </div>
          </div>
          <button
            aria-label="Close dialog"
            className="rounded-xl border border-forest-100 p-2 text-forest-700 hover:bg-forest-50"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">
          {latest?.sent_at ? (
            <p className="mb-4 rounded-xl border border-fairway-200 bg-fairway-50/80 px-3 py-2 text-sm text-forest-800">
              Driver: <strong>{latest.driver_name || latest.driver_email}</strong>
              {latest.driver_name ? ` (${latest.driver_email})` : ''} · emailed{' '}
              {new Date(latest.sent_at).toLocaleString()}
            </p>
          ) : null}

          <div className="space-y-3">
            <label className="block text-sm font-semibold text-forest-900">
              Driver email <span className="text-red-700">*</span>
              <input
                autoComplete="email"
                className="mt-1 block w-full rounded-xl border-2 border-forest-200 px-3 py-2 text-sm text-forest-900"
                onChange={(e) => setDriverEmail(e.target.value)}
                type="email"
                value={driverEmail}
              />
            </label>
            <label className="block text-sm font-semibold text-forest-900">
              Driver name (optional)
              <input
                className="mt-1 block w-full rounded-xl border-2 border-forest-200 px-3 py-2 text-sm text-forest-900"
                onChange={(e) => setDriverName(e.target.value)}
                type="text"
                value={driverName}
              />
            </label>
            <label className="block text-sm font-semibold text-forest-900">
              Driver mobile (for client contact once paid in full)
              <input
                autoComplete="tel"
                className="mt-1 block w-full rounded-xl border-2 border-forest-200 px-3 py-2 text-sm text-forest-900"
                inputMode="tel"
                onChange={(e) => setDriverPhone(e.target.value)}
                placeholder="+34 600 000 000"
                type="tel"
                value={driverPhone}
              />
              <span className="mt-1 block text-xs font-normal text-forest-600">
                Guests only see this after the booking is paid in full.
              </span>
            </label>
            <label className="block text-sm font-semibold text-forest-900">
              Note for driver (optional)
              <textarea
                className="mt-1 block w-full rounded-xl border-2 border-forest-200 px-3 py-2 text-sm text-forest-900"
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                value={note}
              />
            </label>
          </div>

          {subject ? <p className="mt-3 text-xs font-semibold text-ge-gray500">Subject: {subject}</p> : null}
          {previewHtml ? (
            <iframe
              className="mt-3 h-[min(52vh,420px)] w-full rounded-xl border border-forest-200 bg-white"
              sandbox=""
              srcDoc={previewHtml}
              title="Driver assignment email preview"
            />
          ) : null}
          {message ? <p className="mt-3 text-sm text-forest-700">{message}</p> : null}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-forest-100 bg-offwhite/90 px-5 py-4">
          <LuxuryButton disabled={Boolean(busy) || !driverEmail.trim()} onClick={() => void onPreview()} type="button" variant="outline">
            {busy === 'preview' ? 'Loading…' : 'Preview email'}
          </LuxuryButton>
          <LuxuryButton disabled={Boolean(busy) || !driverEmail.trim()} onClick={() => void onSend()} type="button" variant="primary">
            {busy === 'send' ? 'Sending…' : latest?.sent_at ? 'Resend / reassign' : 'Confirm send'}
          </LuxuryButton>
          <LuxuryButton className="ml-auto" onClick={onClose} type="button" variant="white">
            Close
          </LuxuryButton>
        </div>
      </div>
    </div>
  )
}