import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { buildEnquiryItinerarySection, type ClientEnquiryRowLite } from '../lib/client-data-card'
import { formatDateTimeDdMmYy } from '../lib/date-format-ie'
import { LuxuryButton } from './ui/button'
import { cx } from '../lib/utils'
import type { HowToPayTarget } from './how-to-pay-modal'

export type PortalInvoiceEnquiryJoin = {
  id: string
  reference_id: string
  form_payload: unknown
  full_name: string | null
  created_at: string
}

export interface PortalInvoiceRow {
  id: string
  enquiry_id: string | null
  enquiry_reference_id: string
  amount_cents: number
  currency: string
  status: string
  invoice_number: string
  stripe_checkout_url: string | null
  created_at: string
  paid_at: string | null
  enquiries?: PortalInvoiceEnquiryJoin | PortalInvoiceEnquiryJoin[] | null
}

const isMissingInvoicesTable = (msg: string) => {
  const m = msg.toLowerCase()
  return m.includes('portal_invoices') && (m.includes('does not exist') || m.includes('schema cache'))
}

const formatEurFromCents = (cents: number) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(cents / 100)

const normalizeEnquiryJoin = (raw: PortalInvoiceRow['enquiries']): PortalInvoiceEnquiryJoin | null => {
  if (!raw) {
    return null
  }
  if (Array.isArray(raw)) {
    return raw[0] ?? null
  }
  return raw
}

export function PortalInvoicesPanel(props: {
  readonly supabase: SupabaseClient
  readonly userId: string
  readonly accountReferenceLabel: string | null
  readonly refreshTrigger: number
  /** Scroll target + select this invoice after payment or “View invoice”. */
  readonly highlightInvoiceId?: string | null
  readonly onHowToPay?: (target: HowToPayTarget) => void
}) {
  const [rows, setRows] = useState<PortalInvoiceRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const initialListLoad = useRef(true)

  const load = useCallback(async () => {
    if (initialListLoad.current) {
      setLoading(true)
    }
    setError(null)
    const { data, error: qErr } = await props.supabase
      .from('portal_invoices')
      .select(
        'id, enquiry_id, enquiry_reference_id, amount_cents, currency, status, invoice_number, stripe_checkout_url, created_at, paid_at, enquiries(id, reference_id, form_payload, full_name, created_at)'
      )
      .eq('profile_id', props.userId)
      .order('created_at', { ascending: false })

    if (qErr) {
      if (isMissingInvoicesTable(qErr.message)) {
        setRows([])
        setError(null)
      } else {
        setRows([])
        setError(qErr.message)
      }
      initialListLoad.current = false
      setLoading(false)
      return
    }

    const list = (data ?? []) as unknown as PortalInvoiceRow[]
    setRows(list)
    setSelectedId((prev) => {
      if (prev && list.some((r) => r.id === prev)) {
        return prev
      }
      return list[0]?.id ?? null
    })
    initialListLoad.current = false
    setLoading(false)
  }, [props.supabase, props.userId])

  useEffect(() => {
    void load()
  }, [load, props.refreshTrigger])

  useEffect(() => {
    if (props.highlightInvoiceId && rows.some((r) => r.id === props.highlightInvoiceId)) {
      setSelectedId(props.highlightInvoiceId)
    }
  }, [props.highlightInvoiceId, rows])

  useEffect(() => {
    const channel = props.supabase
      .channel(`portal-invoices-panel-${props.userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'portal_invoices', filter: `profile_id=eq.${props.userId}` },
        () => {
          void load()
        }
      )
      .subscribe()
    return () => {
      void props.supabase.removeChannel(channel)
    }
  }, [props.supabase, props.userId, load])

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        void load()
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [load])

  const selected = rows.find((r) => r.id === selectedId) ?? null

  const joinedEnquiry = selected ? normalizeEnquiryJoin(selected.enquiries) : null

  const enquiryLite: ClientEnquiryRowLite | null = selected
    ? joinedEnquiry?.id
      ? {
          id: joinedEnquiry.id,
          reference_id: joinedEnquiry.reference_id,
          created_at: joinedEnquiry.created_at,
          form_payload: joinedEnquiry.form_payload
        }
      : {
          id: selected.enquiry_id ?? selected.id,
          reference_id: selected.enquiry_reference_id,
          created_at: selected.created_at,
          form_payload: null
        }
    : null

  const itinerarySection = enquiryLite ? buildEnquiryItinerarySection(enquiryLite) : null

  if (loading && rows.length === 0) {
    return <p className="text-base font-medium text-forest-600 md:text-lg">Loading trip invoices…</p>
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-chrome-200/90 bg-chrome-50/90 px-5 py-4 text-base text-brand-950 shadow-soft md:text-lg">
        <p className="font-medium">Could not load invoices.</p>
        <p className="mt-2 text-brand-900/85">{error}</p>
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-forest-200 bg-offwhite px-6 py-8 text-center shadow-sm md:px-10">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">Trip invoices</p>
        <p className="mt-2 text-base text-forest-700">
          No priced trip invoice yet. When our team sends one, it will appear here with Monzo bank-transfer details.
          Transfer payments stay in the <strong className="font-medium">What’s due</strong> section above.
        </p>
      </section>
    )
  }

  return (
    <section
      className="scroll-mt-28 rounded-[2rem] border border-fairway-200/80 bg-gradient-to-br from-white via-offwhite/40 to-fairway-50/30 p-6 shadow-soft md:p-8"
      id="client-trip-invoices"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-600 sm:text-base">Trip invoices</p>
          <h2 className="font-display mt-2 text-3xl font-semibold text-forest-950 sm:text-[2rem]">Your itinerary &amp; payment</h2>
          <p className="mt-2 max-w-2xl text-base text-forest-600 md:text-lg">
            Each row below is a priced response from Golf Sol. Open one to see what you submitted and your invoice-style summary.
            Pay by Monzo bank transfer when status shows due.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {rows.map((row) => (
          <button
            className={cx(
              'rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors',
              row.id === selectedId
                ? 'border-fairway-600 bg-fairway-700 text-white shadow-sm'
                : 'border-forest-200 bg-white text-forest-800 hover:border-fairway-400'
            )}
            key={row.id}
            onClick={() => setSelectedId(row.id)}
            type="button"
          >
            {row.invoice_number}
            <span className="ml-2 font-mono normal-case tracking-normal text-xs opacity-90 sm:text-sm">
              {row.status.toLowerCase() === 'paid' ? '· Paid' : '· Due'}
            </span>
          </button>
        ))}
      </div>

      {selected ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-forest-100 bg-white p-5 shadow-inner md:p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-600 sm:text-base">Card 1 — Your submission</p>
            <h3 className="font-display mt-2 text-xl font-semibold text-forest-950 sm:text-2xl">
              {itinerarySection?.title ?? `Enquiry ${selected.enquiry_reference_id}`}
            </h3>
            {itinerarySection?.subtitle ? <p className="mt-1 text-sm text-ge-gray500 sm:text-base">{itinerarySection.subtitle}</p> : null}
            {itinerarySection && itinerarySection.rows.length > 0 ? (
              <dl className="mt-4 grid gap-3 sm:grid-cols-1">
                {itinerarySection.rows.map((r) => (
                  <div className="rounded-xl border border-forest-100 bg-offwhite/60 px-3 py-2.5" key={r.label}>
                    <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-600 sm:text-sm">{r.label}</dt>
                    <dd className="mt-1 whitespace-pre-wrap break-words text-base font-medium text-forest-900 sm:text-lg">{r.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-4 text-base text-forest-600 md:text-lg">
                We linked this invoice to reference <span className="font-mono">{selected.enquiry_reference_id}</span>
                {joinedEnquiry?.full_name ? (
                  <>
                    {' '}
                    ({joinedEnquiry.full_name})
                  </>
                ) : null}
                . Detailed form answers are not on file for this row; check your confirmation email or message the team.
              </p>
            )}
          </div>

          <div className="ge-on-dark rounded-2xl border border-forest-900/15 bg-forest-950 p-5 text-white shadow-lg md:p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-white sm:text-base">Card 2 — Invoice summary</p>
            <h3 className="font-display mt-2 text-xl font-semibold text-white sm:text-2xl">{selected.invoice_number}</h3>
            <p className="mt-3 text-base text-white/80 md:text-lg">
              Account reference:{' '}
              <span className="font-mono font-semibold text-white">
                {props.accountReferenceLabel?.trim() || '— assign in portal / ask admin'}
              </span>
            </p>
            <p className="mt-2 text-base text-white/80 md:text-lg">
              Trip reference: <span className="font-mono text-white">{selected.enquiry_reference_id}</span>
            </p>
            <p className="mt-4 font-display text-3xl font-bold text-white">{formatEurFromCents(selected.amount_cents)}</p>
            <p className="mt-1 text-sm uppercase tracking-[0.14em] text-emerald-100/90">
              {selected.status.toLowerCase() === 'paid' ? 'Paid — thank you' : 'Payment due'}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <LuxuryButton
                className="!w-full sm:!w-auto"
                onClick={() => {
                  void import('../lib/portal-document-routes').then(({ portalDocumentPath }) => {
                    window.location.assign(portalDocumentPath('invoice', selected.id))
                  })
                }}
                type="button"
                variant="outlineOnLight"
              >
                View invoice
              </LuxuryButton>
              {selected.enquiry_id ? (
                <LuxuryButton
                  className="!w-full sm:!w-auto"
                  onClick={() => {
                    void import('../lib/portal-document-routes').then(({ portalDocumentPath }) => {
                      window.location.assign(portalDocumentPath('itinerary', selected.enquiry_id!))
                    })
                  }}
                  type="button"
                  variant="outlineOnLight"
                >
                  Itinerary pass
                </LuxuryButton>
              ) : null}
              {selected.status.toLowerCase() !== 'paid' ? (
                <LuxuryButton
                  className="!w-full sm:!w-auto"
                  onClick={() =>
                    props.onHowToPay?.({
                      kind: 'invoice',
                      id: selected.id,
                      title: `Trip invoice ${selected.invoice_number}`,
                      amountEur: selected.amount_cents / 100,
                      paymentReference: selected.enquiry_reference_id,
                      amountLabel: 'Invoice total'
                    })
                  }
                  type="button"
                  variant="primary"
                >
                  How to pay
                </LuxuryButton>
              ) : (
                <p className="text-base text-emerald-200/90 md:text-lg">
                  Paid
                  {selected.paid_at ? ` on ${formatDateTimeDdMmYy(selected.paid_at)}` : ''}. Keep the PDF from your email for records.
                </p>
              )}
            </div>
            <p className="mt-6 text-xs leading-relaxed text-white/80 sm:text-sm">
              A matching PDF was attached to your email. Totals are inclusive of the amount we quoted for this trip row.
              Pay by Monzo bank transfer using your GSI reference.
            </p>
          </div>
        </div>
      ) : null}
    </section>
  )
}
