import type { Session } from '@supabase/supabase-js'
import { ChevronDown, MessageCircle, UserRound } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { FocusTrapDialog } from '../components/focus-trap-dialog'
import { type ClientPortalTransferHeroRow } from '../components/client-portal-identity-hero'
import { LockedContactValue } from '../components/locked-contact-value'
import { BankTransferPayCard, type BankTransferPayEnquiryHint } from '../components/bank-transfer-pay-card'
import { ClientPortalPaymentsDue } from '../components/client-portal-payments-due'
import { HowToPayModal, type HowToPayTarget } from '../components/how-to-pay-modal'
import { ClientTransferPassPanel } from '../components/client-transfer-pass-panel'
import { PortalPerksPanel } from '../components/portal-perks-panel'
import {
  ClientPortalShell,
  ClientPortalSection,
  type ClientPortalSectionId
} from '../components/client-portal-shell'
import { PortalTransferServiceCard, type PortalTransferServiceCardModel } from '../components/portal-transfer-service-card'
import { GSOL_BUSINESS } from '../lib/business-details'
import { clientTripDatesLineFromEnquiries } from '../lib/client-trip-dates-line'
import {
  fetchPortalDashboardBootstrap,
  markPortalPerf,
  measurePortalPerf,
  readPortalBootstrapCache,
  type PortalDashboardBootstrapPayload
} from '../lib/portal-dashboard-bootstrap'
import {
  PortalClientProposalsPdfViewer,
  type ProposalRowLite,
  type TransferPortalDocumentRow
} from '../components/portal-client-proposals-pdf-viewer'
import { PortalAddToYourTripStrip } from '../components/portal-add-to-your-trip-strip'
import { PortalTripBuilderRequests } from '../components/portal-trip-builder-requests'
import { ClientPortalSectionGuide } from '../components/client-portal-section-guide'
import { PortalInterestCategoryGlyph } from '../components/portal-interest-category-glyph'
import { PortalClientDataCard } from '../components/portal-client-data-card'
import { PortalTransferRequestsSection } from '../components/portal-transfer-requests-section'
import { PortalExtraTransferRequestPanel } from '../components/portal-extra-transfer-request-form'
import { PortalPriceOffersSection } from '../components/portal-price-offers-section'
import { PortalOverviewTripSummary } from '../components/portal-overview-trip-summary'
import { PortalOverviewPaymentStatus } from '../components/portal-overview-payment-status'
import { resolveExtraTransferBookingContext } from '../lib/extra-transfer-booking-context'
import { PortalTripPlannerSection } from '../components/portal-trip-planner-section'
import { PortalTransfersTab } from '../components/portal-transfers-tab'
import { PortalYourDriverCard } from '../components/portal-your-driver-card'
import { isTransferPaidInFull } from '../lib/portal-transfer-driver-contact'
import { PortalInvoicesPanel } from '../components/portal-invoices-panel'
import { IrelandPaymentsTrust } from '../components/ireland-payments-trust'
import { DashboardLayout } from '../components/dashboard-layout'
import {
  buildClientDataCardSections,
  buildClientSubmittedFormsSections,
  clientEnquiryDisplayFullName,
  clientGreetingFirstName,
  type ClientEnquiryRowLite
} from '../lib/client-data-card'
import { LuxuryButton } from '../components/ui/button'
import { COURSES } from '../data/coastal-golf-data'
import { fetchPackageBuildsClientList } from '../lib/fetch-package-builds'
import { persistPortalTripWorkspace, persistPortalTripWorkspaceViaApi } from '../lib/persist-portal-trip-workspace'
import { GOLFSOL_BRAND_LOGO } from '../lib/brand-logo-assets'
import { getSupabaseBrowserClient } from '../lib/supabase-client'
import type { TransferReceiptVatTreatment } from '../lib/transfer-vat-receipt-pdf'

type BrowserSupabase = NonNullable<ReturnType<typeof getSupabaseBrowserClient>>
import {
  clearTripWorkspaceDraft,
  emptyTripWorkspaceDraft,
  ensureTripWorkspaceDraftShape,
  illustrativeTripPriceRangeEur,
  isLikelyEnquiryReferenceId,
  loadTripWorkspaceDraft,
  normalizeTransferStops,
  saveTripWorkspaceDraft,
  type PortalTransferStop,
  type TripStageKey,
  type TripWorkspaceDraft
} from '../lib/trip-workspace-draft'
import { PortalTransferRouteBuilder } from '../components/portal-transfer-route-builder'
import { isAllowedAdminLoginEmail } from '../lib/admin-login-email'
import { useAuth, type Profile } from '../providers/auth-provider'
import { cx } from '../lib/utils'
import {
  isMissingPortalInterestTicketsError,
  PORTAL_INTEREST_LABELS,
  type PortalInterestCategory,
  type PortalInterestTicketMessageRow,
  type PortalInterestTicketRow
} from '../lib/portal-interest-tickets'
import {
  createClientDashboardDevFixtureBootstrap,
  isClientDashboardDevFixtureActive,
  readClientDashboardDevFixtureSection
} from '../dev/client-dashboard-dev-fixture'

interface ProposalRow {
  id: string
  proposal_id: string
  title: string | null
  status: string
  created_at: string
  payload: unknown | null
}

interface LinkedProposalMini {
  id: string
  proposal_id: string
  title: string | null
  payload: unknown
  created_at: string
}

interface PackageBuildRow {
  id: string
  label: string | null
  source: string
  config: unknown
  client_details: unknown
  created_at: string
  updated_at?: string
  linked_proposal_id?: string | null
  linked_proposal?: LinkedProposalMini | null
}

const inputClass =
  'w-full rounded-2xl border-2 border-orange-400 bg-white px-4 py-3.5 text-base leading-relaxed text-forest-900 placeholder:text-forest-600 outline-none transition-[border-color,box-shadow] focus:border-orange-500 focus:ring-2 focus:ring-orange-300/70'

/** Multi-line fields — room for 3+ lines of placeholder under site-readable font boost. */
const textareaClass = cx(inputClass, 'min-h-[9rem] resize-y overflow-auto py-4 leading-[1.55]')

const labelClass = 'mb-1.5 block text-sm font-semibold uppercase tracking-[0.12em] text-brand-600'

/** Full name for portal copy: profile row first, then auth user_metadata from signup/OAuth. */
const resolveClientDisplayFullName = (session: Session, profile: Profile | null): string => {
  const fromProfile = profile?.full_name?.trim()
  if (fromProfile) {
    return fromProfile
  }

  // One-time contact not saved: use DB only so cleared profiles (and stale JWT metadata) do not show old names.
  if (!profile?.portal_contact_completed_at) {
    return ''
  }

  const meta = session.user.user_metadata as Record<string, unknown> | undefined
  if (!meta) {
    return ''
  }

  const given = typeof meta.given_name === 'string' ? meta.given_name.trim() : ''
  const family = typeof meta.family_name === 'string' ? meta.family_name.trim() : ''
  if (given || family) {
    return [given, family].filter(Boolean).join(' ')
  }

  for (const key of ['full_name', 'name', 'display_name'] as const) {
    const v = meta[key]
    if (typeof v === 'string' && v.trim()) {
      return v.trim()
    }
  }

  return ''
}

/** Name for hero greeting — profile, then any visible enquiry (website forms), then auth metadata. */
const resolveClientGreetingFullName = (
  session: Session,
  profile: Profile | null,
  enquiries: readonly ClientEnquiryRowLite[]
): string => {
  const fromProfile = profile?.full_name?.trim()
  if (fromProfile) {
    return fromProfile
  }

  for (const row of enquiries) {
    const fromEnquiry = clientEnquiryDisplayFullName(row)
    if (fromEnquiry) {
      return fromEnquiry
    }
  }

  const meta = session.user.user_metadata as Record<string, unknown> | undefined
  if (meta) {
    const given = typeof meta.given_name === 'string' ? meta.given_name.trim() : ''
    const family = typeof meta.family_name === 'string' ? meta.family_name.trim() : ''
    if (given || family) {
      return [given, family].filter(Boolean).join(' ')
    }
    for (const key of ['full_name', 'name', 'display_name'] as const) {
      const v = meta[key]
      if (typeof v === 'string' && v.trim()) {
        return v.trim()
      }
    }
  }

  return ''
}

/** Phone for portal: profile first, then common OAuth / form metadata keys. */
const resolveClientPhone = (session: Session, profile: Profile | null): string => {
  const fromProfile = profile?.phone?.trim()
  if (fromProfile) {
    return fromProfile
  }

  if (!profile?.portal_contact_completed_at) {
    return ''
  }

  const meta = session.user.user_metadata as Record<string, unknown> | undefined
  if (!meta) {
    return ''
  }

  for (const key of ['phone', 'phone_number', 'phone_whatsapp'] as const) {
    const v = meta[key]
    if (typeof v === 'string' && v.trim()) {
      return v.trim()
    }
  }

  return ''
}

const tripStageOptionRows: readonly (readonly [TripStageKey, string, string, string])[] = [
  ['transfer', '1 · Transfers', 'Airport, hotel, and golf-day private transfers.', 'Include transfers'],
  ['golf', '2 · Golf courses', 'Choose the courses you want to play.', 'Include golf'],
  ['hotel', '3 · Accommodation', 'Tell us the hotel or villa style you want.', 'Include accommodation']
]

type ClientPortalTransferBookingRow = {
  id: string
  pickup_label: string
  dropoff_label: string
  pickup_lat?: number | null
  pickup_lng?: number | null
  dropoff_lat?: number | null
  dropoff_lng?: number | null
  status: string
  scheduled_at: string | null
  client_timing_note?: string | null
  inbound_flight_number?: string | null
  passengers?: number | null
  vehicle_label?: string | null
  golf_bags?: number | null
  luggage_bags?: number | null
  admin_price_eur?: number | null
  admin_price_vat_treatment?: string | null
  deposit_percent?: number | null
  payment_status?: string | null
  amount_received_eur?: number | null
  next_available_driver?: boolean | null
  booking_source?: string | null
  package_build_id?: string | null
  enquiry_reference_id?: string | null
  created_at?: string | null
  updated_at?: string | null
  cancel_reason?: string | null
  payment_attempt?: number | null
  driver_pass_token?: string | null
  /** Server-gated: only present when payment_status is paid in full. */
  driver_contact?: { name: string | null; phone: string | null } | null
}

export function ClientDashboardPage() {
  const { session, profile, isLoading, refreshProfile } = useAuth()
  const contactSyncAttempted = useRef(false)
  const [devFixtureActive] = useState(() =>
    import.meta.env.DEV ? isClientDashboardDevFixtureActive() : false
  )
  const [proposals, setProposals] = useState<ProposalRow[]>([])
  const [packageBuilds, setPackageBuilds] = useState<PackageBuildRow[]>([])
  const [proposalsError, setProposalsError] = useState<string | null>(null)
  const [softRefreshing, setSoftRefreshing] = useState(false)
  const [activeClientSection, setActiveClientSection] = useState<ClientPortalSectionId>(
    () => (import.meta.env.DEV ? readClientDashboardDevFixtureSection() : null) ?? 'home'
  )
  const [teamMessagingOpen, setTeamMessagingOpen] = useState(
    () =>
      import.meta.env.DEV &&
      isClientDashboardDevFixtureActive() &&
      readClientDashboardDevFixtureSection() === 'messages'
  )
  const [documentAccess, setDocumentAccess] = useState<{ terms: boolean; welcome: boolean }>({
    terms: false,
    welcome: false
  })
  const [tripDraft, setTripDraft] = useState<TripWorkspaceDraft | null>(null)
  const [transferBuilderOpen, setTransferBuilderOpen] = useState(false)
  const [tripBuildMessage, setTripBuildMessage] = useState<string | null>(null)
  const [tripBuildBusy, setTripBuildBusy] = useState(false)
  const [enquiries, setEnquiries] = useState<ClientEnquiryRowLite[]>([])
  const [transferBookingsPortal, setTransferBookingsPortal] = useState<ClientPortalTransferBookingRow[]>([])
  const [onboardingName, setOnboardingName] = useState('')
  const [onboardingPhone, setOnboardingPhone] = useState('')
  const [onboardingStatus, setOnboardingStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const [onboardingMessage, setOnboardingMessage] = useState<string | null>(null)
  const [interestTickets, setInterestTickets] = useState<PortalInterestTicketRow[]>([])
  const [interestTicketsError, setInterestTicketsError] = useState<string | null>(null)
  const [interestModalCategory, setInterestModalCategory] = useState<PortalInterestCategory | null>(null)
  const [interestDraftBody, setInterestDraftBody] = useState('')
  const [interestSubmitBusy, setInterestSubmitBusy] = useState(false)
  const [interestSubmitError, setInterestSubmitError] = useState<string | null>(null)
  const [interestThreadTicketId, setInterestThreadTicketId] = useState<string | null>(null)
  const [interestThreadMessages, setInterestThreadMessages] = useState<PortalInterestTicketMessageRow[]>([])
  const [interestThreadLoading, setInterestThreadLoading] = useState(false)
  const [interestFollowUp, setInterestFollowUp] = useState('')
  const [interestFollowUpBusy, setInterestFollowUpBusy] = useState(false)
  const [interestFollowUpError, setInterestFollowUpError] = useState<string | null>(null)
  const [interestTicketLatestAdminAt, setInterestTicketLatestAdminAt] = useState<Record<string, string>>({})
  const [invoiceUrlBanner, setInvoiceUrlBanner] = useState<string | null>(null)
  /** Set from `?transfer_paid=1&transfer_booking_id=` after a successful payment return */
  const [stripePaidTransferBookingId, setStripePaidTransferBookingId] = useState<string | null>(null)
  const [transferServiceCardBookingId, setTransferServiceCardBookingId] = useState<string | null>(null)
  const [invoicePanelRefresh, setInvoicePanelRefresh] = useState(0)
  const [invoiceHighlightId, setInvoiceHighlightId] = useState<string | null>(null)
  const [transferPortalDocuments, setTransferPortalDocuments] = useState<TransferPortalDocumentRow[]>([])
  const [howToPayTarget, setHowToPayTarget] = useState<HowToPayTarget | null>(null)
  const portalContentMarkedRef = useRef(false)

  const markFirstPortalContent = useCallback(() => {
    if (portalContentMarkedRef.current) {
      return
    }
    portalContentMarkedRef.current = true
    markPortalPerf('portal-dashboard-content')
  }, [])

  const resetTripShellAndModals = useCallback(() => {
    clearTripWorkspaceDraft()
    setTripDraft(null)
    setTransferBuilderOpen(false)
    setTeamMessagingOpen(false)
    setInterestModalCategory(null)
    setInterestDraftBody('')
    setInterestSubmitError(null)
    setInterestThreadTicketId(null)
    setInterestFollowUp('')
    setInterestFollowUpError(null)
  }, [])

  const applyBootstrapPayload = useCallback(
    (payload: PortalDashboardBootstrapPayload) => {
      setDocumentAccess(payload.documentAccess)
      setTransferPortalDocuments((payload.transferPortalDocuments ?? []) as TransferPortalDocumentRow[])
      setEnquiries((payload.enquiries ?? []) as unknown as ClientEnquiryRowLite[])

      const dedupTb = new Map<string, ClientPortalTransferBookingRow>()
      for (const r of (payload.transferBookings ?? []) as ClientPortalTransferBookingRow[]) {
        dedupTb.set(r.id, r)
      }
      setTransferBookingsPortal([...dedupTb.values()])

      if (payload.proposalsError) {
        setProposalsError(payload.proposalsError)
        setProposals([])
      } else {
        setProposalsError(null)
        setProposals((payload.proposals ?? []) as unknown as ProposalRow[])
      }

      const rawBuilds = (payload.packageBuilds ?? []) as unknown as PackageBuildRow[]
      setPackageBuilds(rawBuilds)
      if (rawBuilds.length === 0) {
        resetTripShellAndModals()
      }

      const interestErr = payload.interestTicketsError
      if (interestErr && isMissingPortalInterestTicketsError({ message: interestErr })) {
        setInterestTickets([])
        setInterestTicketsError(null)
        setInterestTicketLatestAdminAt({})
      } else if (interestErr) {
        setInterestTickets([])
        setInterestTicketsError(interestErr)
        setInterestTicketLatestAdminAt({})
      } else {
        setInterestTicketsError(null)
        setInterestTickets((payload.interestTickets ?? []) as unknown as PortalInterestTicketRow[])
        setInterestTicketLatestAdminAt({ ...payload.interestTicketLatestAdminAt })
      }

      markFirstPortalContent()
    },
    [markFirstPortalContent, resetTripShellAndModals]
  )

  const refreshInterestAdminTimes = useCallback(async (supabase: BrowserSupabase, rows: PortalInterestTicketRow[]) => {
    const ids = rows.map((t) => t.id)
    if (ids.length === 0) {
      setInterestTicketLatestAdminAt({})
      return
    }

    const { data: adminMsgs, error: adminErr } = await supabase
      .from('portal_interest_ticket_messages')
      .select('ticket_id, created_at')
      .in('ticket_id', ids)
      .eq('author_kind', 'admin')

    if (adminErr || !adminMsgs) {
      setInterestTicketLatestAdminAt({})
      return
    }

    const latest: Record<string, string> = {}
    for (const m of adminMsgs as { ticket_id: string; created_at: string }[]) {
      const prev = latest[m.ticket_id]
      if (!prev || new Date(m.created_at) > new Date(prev)) {
        latest[m.ticket_id] = m.created_at
      }
    }
    setInterestTicketLatestAdminAt(latest)
  }, [])

  const loadDataFallback = useCallback(async () => {
    if (!session?.user) {
      return
    }

    const supabase = getSupabaseBrowserClient()
    if (!supabase) {
      setProposalsError('Supabase is not configured.')
      return
    }

    const [propRes, buildRes, docRes, enqRes, transferDocRes, deskDocRes] = await Promise.all([
      supabase.from('proposals').select('id, proposal_id, title, status, created_at, payload').order('created_at', { ascending: false }),
      fetchPackageBuildsClientList(supabase, 40),
      supabase.from('client_document_access').select('document_kind').eq('owner_id', session.user.id),
      supabase
        .from('enquiries')
        .select(
          'id, reference_id, created_at, form_payload, email, full_name, amount_due_eur, deposit_eur, amount_received_eur, payment_reference, payment_status'
        )
        .order('created_at', { ascending: false })
        .limit(80),
      supabase
        .from('portal_client_transfer_documents')
        .select('id, transfer_booking_id, document_kind, title, storage_path, created_at')
        .eq('owner_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(80),
      supabase
        .from('portal_client_documents')
        .select('id, title, document_kind, storage_path, source_label, created_at')
        .eq('owner_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(80)
    ])

    if (docRes.error) {
      setDocumentAccess({ terms: false, welcome: false })
    } else {
      const kinds = new Set((docRes.data ?? []).map((r) => r.document_kind))
      setDocumentAccess({ terms: kinds.has('terms'), welcome: kinds.has('welcome') })
    }

    const transferRows = transferDocRes.error
      ? []
      : ((transferDocRes.data ?? []) as TransferPortalDocumentRow[])
    const deskRows = deskDocRes.error
      ? []
      : ((deskDocRes.data ?? []) as Array<{
          id: string
          title: string
          document_kind: string
          storage_path: string
          source_label: string | null
          created_at: string
        }>).map(
          (r): TransferPortalDocumentRow => ({
            id: r.id,
            transfer_booking_id: null,
            document_kind: (['admin_sent', 'letter', 'quote', 'receipt', 'other'].includes(r.document_kind)
              ? r.document_kind
              : 'admin_sent') as TransferPortalDocumentRow['document_kind'],
            title: r.title,
            storage_path: r.storage_path,
            created_at: r.created_at,
            source_label: r.source_label
          })
        )
    setTransferPortalDocuments([...deskRows, ...transferRows])

    if (enqRes.error) {
      setEnquiries([])
    } else {
      setEnquiries((enqRes.data ?? []) as ClientEnquiryRowLite[])
    }

    const enquiryRows = (enqRes.data ?? []) as ClientEnquiryRowLite[]
    const orTransfer: string[] = [`client_user_id.eq.${session.user.id}`]
    const loginEmail = session.user.email?.trim()
    if (loginEmail) {
      orTransfer.push(`client_email.eq.${loginEmail}`)
    }
    const accountRefForTb = profile?.account_reference_id?.trim()
    if (accountRefForTb) {
      orTransfer.push(`enquiry_reference_id.eq.${accountRefForTb}`)
    }
    for (const row of enquiryRows) {
      const rid = typeof row.reference_id === 'string' ? row.reference_id.trim() : ''
      if (rid) {
        orTransfer.push(`enquiry_reference_id.eq.${rid}`)
      }
    }
    const transferSelect =
      'id, pickup_label, dropoff_label, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, status, scheduled_at, client_timing_note, inbound_flight_number, admin_price_eur, admin_price_vat_treatment, deposit_percent, payment_status, amount_received_eur, next_available_driver, booking_source, package_build_id, enquiry_reference_id, created_at, updated_at, cancel_reason, payment_attempt, driver_pass_token'
    let tbRes = await supabase.from('transfer_bookings').select(transferSelect).or(orTransfer.join(',')).order('created_at', { ascending: false }).limit(80)
    if (
      tbRes.error &&
      /amount_received_eur|cancel_reason|payment_attempt|driver_pass_token|inbound_flight|pickup_lat|client_timing/i.test(
        tbRes.error.message
      )
    ) {
      tbRes = (await supabase
        .from('transfer_bookings')
        .select(
          'id, pickup_label, dropoff_label, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, status, scheduled_at, admin_price_eur, admin_price_vat_treatment, deposit_percent, payment_status, next_available_driver, booking_source, package_build_id, enquiry_reference_id, created_at, updated_at'
        )
        .or(orTransfer.join(','))
        .order('created_at', { ascending: false })
        .limit(80)) as typeof tbRes
    }
    if (!tbRes.error && tbRes.data) {
      const dedupTb = new Map<string, ClientPortalTransferBookingRow>()
      for (const r of tbRes.data as ClientPortalTransferBookingRow[]) {
        dedupTb.set(r.id, r)
      }
      // Soft refresh uses RLS selects (no assignment table). Keep gated driver_contact from bootstrap.
      setTransferBookingsPortal((prev) => {
        const prevById = new Map(prev.map((p) => [p.id, p]))
        return [...dedupTb.values()].map((row) => {
          const prior = prevById.get(row.id)
          if (!prior?.driver_contact) return row
          if (!isTransferPaidInFull(row.payment_status)) {
            return { ...row, driver_contact: null }
          }
          return { ...row, driver_contact: prior.driver_contact }
        })
      })
    } else {
      setTransferBookingsPortal([])
    }

    if (propRes.error) {
      setProposalsError(propRes.error.message)
      setProposals([])
    } else {
      setProposalsError(null)
      setProposals((propRes.data ?? []) as ProposalRow[])
    }

    if (buildRes.error) {
      setPackageBuilds([])
      resetTripShellAndModals()
    } else {
      const rawBuilds = (buildRes.data ?? []) as PackageBuildRow[]
      const linkedIds = [
        ...new Set(
          rawBuilds
            .map((b) => b.linked_proposal_id)
            .filter((x): x is string => typeof x === 'string' && x.length > 0)
        )
      ]

      let proposalById: Record<string, LinkedProposalMini> = {}

      if (linkedIds.length > 0) {
        const pr = await supabase.from('proposals').select('id, proposal_id, title, payload, created_at').in('id', linkedIds)
        if (!pr.error && pr.data) {
          proposalById = Object.fromEntries(
            pr.data.map((p) => {
              const row = p as LinkedProposalMini
              return [row.id, row]
            })
          )
        }
      }

      setPackageBuilds(
        rawBuilds.map((b) => ({
          ...b,
          linked_proposal: b.linked_proposal_id ? proposalById[b.linked_proposal_id] ?? null : null
        }))
      )
      if (rawBuilds.length === 0) {
        resetTripShellAndModals()
      }
    }

    const { data: interestData, error: interestError } = await supabase
      .from('portal_interest_tickets')
      .select('*')
      .eq('owner_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(40)

    if (interestError) {
      if (isMissingPortalInterestTicketsError(interestError)) {
        setInterestTickets([])
        setInterestTicketsError(null)
        setInterestTicketLatestAdminAt({})
      } else {
        setInterestTickets([])
        setInterestTicketsError(interestError.message)
        setInterestTicketLatestAdminAt({})
      }
    } else {
      const rows = (interestData ?? []) as PortalInterestTicketRow[]
      setInterestTicketsError(null)
      setInterestTickets(rows)
      await refreshInterestAdminTimes(supabase, rows)
    }

    markFirstPortalContent()
  }, [
    session?.user?.id,
    session?.user?.email,
    profile?.account_reference_id,
    resetTripShellAndModals,
    markFirstPortalContent,
    refreshInterestAdminTimes
  ])

  const loadData = useCallback(async () => {
    if (!session?.user?.id) {
      return
    }

    if (devFixtureActive) {
      applyBootstrapPayload(createClientDashboardDevFixtureBootstrap())
      setSoftRefreshing(false)
      return
    }

    const userId = session.user.id
    const cached = readPortalBootstrapCache(userId)
    const hadCache = Boolean(cached)
    if (cached) {
      applyBootstrapPayload(cached)
    }

    const accessToken = session.access_token
    if (!accessToken) {
      if (!hadCache) {
        await loadDataFallback()
      }
      return
    }

    if (hadCache) {
      setSoftRefreshing(true)
    }

    try {
      const payload = await fetchPortalDashboardBootstrap(accessToken)
      applyBootstrapPayload(payload)
    } catch {
      await loadDataFallback()
    } finally {
      setSoftRefreshing(false)
    }
  }, [devFixtureActive, session?.user?.id, session?.access_token, applyBootstrapPayload, loadDataFallback])

  const interestTicketsFetchSeq = useRef(0)

  const refreshInterestTickets = useCallback(async () => {
    const seq = ++interestTicketsFetchSeq.current
    const userId = session?.user?.id
    if (!userId) {
      setInterestTickets([])
      setInterestTicketsError(null)
      setInterestTicketLatestAdminAt({})
      return
    }

    const supabase = getSupabaseBrowserClient()
    if (!supabase) {
      return
    }

    const { data, error } = await supabase
      .from('portal_interest_tickets')
      .select('*')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false })
      .limit(40)

    if (seq !== interestTicketsFetchSeq.current) {
      return
    }

    if (error) {
      if (isMissingPortalInterestTicketsError(error)) {
        setInterestTickets([])
        setInterestTicketsError(null)
      } else {
        setInterestTickets([])
        setInterestTicketsError(error.message)
      }
      setInterestTicketLatestAdminAt({})
      return
    }

    const rows = (data ?? []) as PortalInterestTicketRow[]
    setInterestTicketsError(null)
    setInterestTickets(rows)

    if (seq !== interestTicketsFetchSeq.current) {
      return
    }

    await refreshInterestAdminTimes(supabase, rows)
  }, [session?.user?.id, refreshInterestAdminTimes])

  const refetchPortal = useCallback(() => {
    void loadData()
    void refreshProfile()
    void refreshInterestTickets()
    setInvoicePanelRefresh((n) => n + 1)
  }, [loadData, refreshProfile, refreshInterestTickets])

  useEffect(() => {
    const openMessages = () => setActiveClientSection('messages')
    window.addEventListener('gsol-portal-open-messages', openMessages)
    return () => window.removeEventListener('gsol-portal-open-messages', openMessages)
  }, [])

  useEffect(() => {
    if (isLoading || !session?.user?.id) {
      return undefined
    }
    const supabase = getSupabaseBrowserClient()
    if (!supabase) {
      return undefined
    }

    const uid = session.user.id
    const emailRaw = session.user.email?.trim()
    const emailLower = emailRaw ? emailRaw.toLowerCase() : ''
    let channel = supabase
      .channel(`client-portal-live-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` }, refetchPortal)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'portal_client_updates', filter: `owner_id=eq.${uid}` },
        refetchPortal
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'package_builds', filter: `owner_id=eq.${uid}` }, refetchPortal)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'portal_invoices', filter: `profile_id=eq.${uid}` }, refetchPortal)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'proposals', filter: `owner_id=eq.${uid}` }, refetchPortal)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transfer_bookings', filter: `client_user_id=eq.${uid}` },
        refetchPortal
      )
    if (emailLower) {
      channel = channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transfer_bookings',
          filter: `client_email=eq.${emailLower}`
        },
        refetchPortal
      )
    }
    channel = channel
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'client_document_access', filter: `owner_id=eq.${uid}` },
        refetchPortal
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'portal_client_transfer_documents', filter: `owner_id=eq.${uid}` },
        refetchPortal
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'portal_client_documents', filter: `owner_id=eq.${uid}` },
        refetchPortal
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'portal_interest_tickets', filter: `owner_id=eq.${uid}` },
        refetchPortal
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(
            '[client-dashboard] Realtime unavailable; use tab focus/refresh after admin clears portal. If this persists, apply migration 20260505240000_realtime_client_portal_dashboard.sql.'
          )
        }
      })

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [isLoading, session?.user?.id, session?.user?.email, refetchPortal])

  useEffect(() => {
    if (isLoading || !session?.user?.id) {
      return undefined
    }
    let t: number | undefined
    const schedule = () => {
      if (document.visibilityState !== 'visible') {
        return
      }
      if (t) {
        window.clearTimeout(t)
      }
      t = window.setTimeout(() => {
        refetchPortal()
      }, 400)
    }
    document.addEventListener('visibilitychange', schedule)
    window.addEventListener('focus', schedule)
    return () => {
      document.removeEventListener('visibilitychange', schedule)
      window.removeEventListener('focus', schedule)
      if (t) {
        window.clearTimeout(t)
      }
    }
  }, [isLoading, session?.user?.id, refetchPortal])

  useEffect(() => {
    if (devFixtureActive) {
      return
    }
    if (isLoading) {
      return
    }
    if (session?.user) {
      return
    }

    let cancelled = false
    const verify = async () => {
      const supabase = getSupabaseBrowserClient()
      const a = await supabase?.auth.getSession()
      if (cancelled) {
        return
      }
      if (a?.data?.session?.user) {
        return
      }
      /* After payment return, storage can resolve a beat after isLoading flips */
      await new Promise((r) => setTimeout(r, 500))
      if (cancelled) {
        return
      }
      const b = await supabase?.auth.getSession()
      if (b?.data?.session?.user) {
        return
      }
      window.location.replace('/portal')
    }
    void verify()
    return () => {
      cancelled = true
    }
  }, [devFixtureActive, isLoading, session?.user?.id])

  /** Operator magic links should land on admin — bounce off the client desk unless ?as=client. */
  useEffect(() => {
    if (devFixtureActive) {
      return
    }
    if (isLoading || !session?.user) {
      return
    }
    if (profile === null) {
      return
    }
    const asClient = new URLSearchParams(window.location.search).get('as')?.trim().toLowerCase() === 'client'
    if (asClient) {
      return
    }
    const email = profile.email ?? session.user.email ?? ''
    if (profile.role === 'admin' && isAllowedAdminLoginEmail(email)) {
      window.location.replace('/admin')
    }
  }, [devFixtureActive, isLoading, session?.user?.id, session?.user?.email, profile])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const transferCheckoutSyncAttempted = useRef<string | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined
    }

    let cancelled = false
    let t1 = 0
    let t2 = 0
    let t3 = 0

    const run = async () => {
      const spWait = new URLSearchParams(window.location.search)
      if (
        spWait.get('checkout_session_id')?.trim() &&
        (spWait.get('transfer_paid') === '1' || spWait.get('invoice_paid') === '1') &&
        (isLoading || !session?.access_token)
      ) {
        return
      }

      const sp0 = new URLSearchParams(window.location.search)
      const invoicePaidFlag = sp0.get('invoice_paid') === '1'
      const transferPaidFlag = sp0.get('transfer_paid') === '1'
      const checkoutSessionId = sp0.get('checkout_session_id')?.trim()

      if (
        checkoutSessionId &&
        transferCheckoutSyncAttempted.current !== checkoutSessionId &&
        (invoicePaidFlag || transferPaidFlag)
      ) {
        let accessToken = session?.access_token ?? ''
        if (!accessToken) {
          const supabaseAuth = getSupabaseBrowserClient()
          const sess = await supabaseAuth?.auth.getSession()
          accessToken = sess?.data.session?.access_token ?? ''
        }
        if (accessToken) {
          transferCheckoutSyncAttempted.current = checkoutSessionId
          let syncOk = false
          let syncMessage: string | null = null

          for (let attempt = 0; attempt < 6 && !cancelled; attempt++) {
            if (attempt > 0) {
              await new Promise((r) => window.setTimeout(r, 700 + attempt * 500))
            }
            try {
              const res = await fetch('/api/transfer-checkout-sync', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${accessToken}`
                },
                body: JSON.stringify({ checkoutSessionId })
              })
              const data = (await res.json().catch(() => ({}))) as {
                ok?: boolean
                updated?: boolean
                message?: string
                bookingId?: string
                invoiceId?: string
                kind?: string
              }
              if (!res.ok) {
                syncMessage = data.message ?? res.statusText
                if (res.status === 401) {
                  transferCheckoutSyncAttempted.current = null
                  break
                }
                continue
              }
              if (data.ok === false) {
                syncMessage = data.message ?? 'Payment is still processing — refresh in a moment.'
                continue
              }
              await loadData()
              setInvoicePanelRefresh((n) => n + 1)
              syncOk = Boolean(data.updated)

              if (!syncOk && data.kind === 'portal_invoice' && typeof data.invoiceId === 'string') {
                const sbCheck = getSupabaseBrowserClient()
                const { data: invRow } = await (sbCheck
                  ?.from('portal_invoices')
                  .select('status')
                  .eq('id', data.invoiceId)
                  .maybeSingle() ?? Promise.resolve({ data: null }))
                syncOk = String(invRow?.status ?? '').toLowerCase() === 'paid'
              }

              const bidCheck =
                sp0.get('transfer_booking_id')?.trim() || (typeof data.bookingId === 'string' ? data.bookingId.trim() : '')
              if (!syncOk && bidCheck) {
                const sbCheck = getSupabaseBrowserClient()
                const { data: tbRow } = await (sbCheck
                  ?.from('transfer_bookings')
                  .select('payment_status')
                  .eq('id', bidCheck)
                  .maybeSingle() ?? Promise.resolve({ data: null }))
                const st = String(tbRow?.payment_status ?? 'unpaid').toLowerCase()
                syncOk = st === 'deposit' || st === 'paid'
              }

              if (syncOk) {
                if (data.kind === 'portal_invoice' && typeof data.invoiceId === 'string') {
                  setInvoiceHighlightId(data.invoiceId)
                  if (typeof data.bookingId === 'string' && data.bookingId.trim()) {
                    setStripePaidTransferBookingId(data.bookingId.trim())
                    setActiveClientSection('trip')
                  }
                } else if (typeof data.bookingId === 'string' && data.bookingId.trim()) {
                  setStripePaidTransferBookingId(data.bookingId.trim())
                  const sbCheck = getSupabaseBrowserClient()
                  const { data: tbRow } = await (sbCheck
                    ?.from('transfer_bookings')
                    .select('payment_status')
                    .eq('id', data.bookingId.trim())
                    .maybeSingle() ?? Promise.resolve({ data: null }))
                  const st = String(tbRow?.payment_status ?? 'unpaid').toLowerCase()
                  setActiveClientSection(st === 'paid' ? 'pass' : 'payments')
                }
                syncMessage = null
                break
              }
              syncMessage =
                'Payment received — syncing your dashboard. If the badge still says Due, refresh in a few seconds.'
            } catch {
              syncMessage = 'Could not confirm payment with the server. Refresh the page or contact Golf Sol Ireland.'
            }
          }

          if (!cancelled && syncMessage && !syncOk) {
            setInvoiceUrlBanner(syncMessage)
            transferCheckoutSyncAttempted.current = null
          }
        }
      }

      if (cancelled) {
        return
      }

      const sp = new URLSearchParams(window.location.search)
      const parts: string[] = []
      let stripeSuccessPoll = false
      let stripUrl = false
      if (sp.get('invoice_paid') === '1') {
        stripUrl = true
        parts.push('Payment received — thank you. Your trip invoice should show Paid shortly.')
        sp.delete('invoice_paid')
        sp.delete('checkout_session_id')
        setInvoicePanelRefresh((n) => n + 1)
        stripeSuccessPoll = true
        void loadData().then(() => {
          setActiveClientSection('trip')
        })
      } else if (sp.get('invoice_cancel') === '1') {
        stripUrl = true
        parts.push('Payment was cancelled. Open How to pay on your invoice whenever you are ready.')
        sp.delete('invoice_cancel')
      }
      if (sp.get('transfer_paid') === '1') {
        stripUrl = true
        const bid = sp.get('transfer_booking_id')?.trim()
        const payKind = sp.get('transfer_payment_kind')?.trim().toLowerCase()
        if (bid) {
          setStripePaidTransferBookingId(bid)
        }
        if (payKind === 'deposit') {
          setActiveClientSection('payments')
        } else if (payKind === 'balance' || payKind === 'full') {
          setActiveClientSection('trip')
        } else {
          setActiveClientSection('payments')
        }
        sp.delete('transfer_paid')
        sp.delete('transfer_booking_id')
        sp.delete('transfer_payment_kind')
        sp.delete('checkout_session_id')
        stripeSuccessPoll = true
        void loadData().then(async () => {
          if (!bid || payKind) {
            return
          }
          const sb = getSupabaseBrowserClient()
          const { data: tbRow } = await (sb
            ?.from('transfer_bookings')
            .select('payment_status')
            .eq('id', bid)
            .maybeSingle() ?? Promise.resolve({ data: null }))
          const st = String(tbRow?.payment_status ?? 'unpaid').toLowerCase()
          setActiveClientSection(st === 'paid' ? 'pass' : 'payments')
        })
      } else if (sp.get('transfer_pay_cancel') === '1') {
        stripUrl = true
        parts.push('Payment was cancelled. Open How to pay on your transfer when you are ready.')
        sp.delete('transfer_pay_cancel')
        sp.delete('transfer_booking_id')
        sp.delete('checkout_session_id')
      }
      if (parts.length) {
        setInvoiceUrlBanner(parts.join(' '))
      }
      if (stripUrl || parts.length) {
        const qs = sp.toString()
        window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`)
      }
      if (!stripeSuccessPoll || cancelled) {
        return
      }
      t1 = window.setTimeout(() => void loadData(), 1200)
      t2 = window.setTimeout(() => void loadData(), 3200)
      t3 = window.setTimeout(() => {
        void loadData()
        setInvoicePanelRefresh((n) => n + 1)
      }, 6200)
    }

    void run()

    return () => {
      cancelled = true
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      window.clearTimeout(t3)
    }
  }, [loadData, session?.access_token, isLoading])

  useEffect(() => {
    if (!transferServiceCardBookingId) {
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTransferServiceCardBookingId(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [transferServiceCardBookingId])

  useEffect(() => {
    if (session?.user) {
      void refreshProfile()
    }
  }, [session?.user?.id, refreshProfile])

  useEffect(() => {
    contactSyncAttempted.current = false
    portalContentMarkedRef.current = false
  }, [session?.user?.id])

  useEffect(() => {
    if (devFixtureActive) {
      return
    }
    if (isLoading) {
      return
    }
    if (!session) {
      window.location.replace('/portal')
    }
  }, [devFixtureActive, isLoading, session])

  useEffect(() => {
    if (devFixtureActive) {
      return
    }
    if (isLoading || !session?.access_token) {
      return
    }
    if (profile?.portal_contact_completed_at) {
      return
    }
    if (contactSyncAttempted.current) {
      return
    }

    const displayName = resolveClientDisplayFullName(session, profile).trim()
    const displayPhone = resolveClientPhone(session, profile).trim()
    const enquiryName = resolveClientGreetingFullName(session, profile, enquiries).trim()
    if ((displayName || enquiryName) && displayPhone) {
      return
    }

    contactSyncAttempted.current = true
    let cancelled = false

    void (async () => {
      try {
        const res = await fetch('/api/sync-portal-profile', {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}` }
        })
        if (cancelled || !res.ok) {
          return
        }
        const body = (await res.json()) as { updated?: boolean }
        if (body.updated) {
          await refreshProfile()
        }
      } catch {
        /* offline or API unavailable */
      }
    })()

    return () => {
      cancelled = true
    }
  }, [
    isLoading,
    session?.user?.id,
    session?.access_token,
    profile?.full_name,
    profile?.phone,
    profile?.portal_contact_completed_at,
    enquiries,
    refreshProfile
  ])

  useEffect(() => {
    if (!session || !profile) {
      return
    }
    if (profile.portal_contact_completed_at) {
      return
    }
    setOnboardingName(resolveClientDisplayFullName(session, profile))
    setOnboardingPhone(resolveClientPhone(session, profile))
  }, [session?.user?.id, profile?.portal_contact_completed_at, profile?.full_name, profile?.phone])

  useEffect(() => {
    void refreshInterestTickets()
  }, [refreshInterestTickets])

  const hasUnreadInterestReplies = useMemo(() => {
    for (const t of interestTickets) {
      const latest = interestTicketLatestAdminAt[t.id]
      if (!latest) {
        continue
      }
      const readAt = t.client_last_read_at ? new Date(t.client_last_read_at).getTime() : 0
      if (new Date(latest).getTime() > readAt) {
        return true
      }
    }
    return false
  }, [interestTickets, interestTicketLatestAdminAt])

  const enquiryRowForSignedInEmail = useMemo(() => {
    const mail = session?.user?.email?.trim().toLowerCase()
    if (!mail) {
      return null
    }
    return enquiries.find((e) => (e.email ?? '').trim().toLowerCase() === mail) ?? null
  }, [enquiries, session?.user?.email])

  const accountRefForUi = useMemo(
    () =>
      (profile?.account_reference_id?.trim() ?? '') ||
      (enquiryRowForSignedInEmail?.reference_id?.trim() ?? ''),
    [profile?.account_reference_id, enquiryRowForSignedInEmail]
  )

  const bankTransferEnquiryHint = useMemo((): BankTransferPayEnquiryHint | null => {
    const row = enquiryRowForSignedInEmail ?? enquiries[0] ?? null
    if (!row) {
      return null
    }
    const amountDue = row.amount_due_eur != null ? Number(row.amount_due_eur) : null
    const received = row.amount_received_eur != null ? Number(row.amount_received_eur) : 0
    const reference = (row.payment_reference?.trim() || row.reference_id?.trim()) ?? null
    if (!reference && (amountDue == null || amountDue <= 0)) {
      return null
    }
    const outstanding =
      amountDue != null && amountDue > 0 ? Math.max(0, Math.round((amountDue - received) * 100) / 100) : null
    return {
      paymentReference: reference,
      amountDueEur: amountDue,
      outstandingEur: outstanding
    }
  }, [enquiryRowForSignedInEmail, enquiries])

  useEffect(() => {
    if (!interestThreadTicketId || !session?.user) {
      setInterestThreadMessages([])
      return
    }

    let cancelled = false
    const supabase = getSupabaseBrowserClient()
    if (!supabase) {
      return
    }

    setInterestThreadLoading(true)

    void (async () => {
      const { data, error } = await supabase
        .from('portal_interest_ticket_messages')
        .select('*')
        .eq('ticket_id', interestThreadTicketId)
        .order('created_at', { ascending: true })

      if (cancelled) {
        return
      }

      setInterestThreadLoading(false)

      if (error) {
        setInterestThreadMessages([])
        return
      }

      setInterestThreadMessages((data ?? []) as PortalInterestTicketMessageRow[])
    })()

    return () => {
      cancelled = true
    }
  }, [interestThreadTicketId, session?.user?.id])

  useEffect(() => {
    if (!interestThreadTicketId || interestThreadLoading || !session?.user?.id) {
      return
    }

    let cancelled = false
    const supabase = getSupabaseBrowserClient()
    if (!supabase) {
      return
    }

    const ownerId = session.user.id
    const ticketId = interestThreadTicketId

    void (async () => {
      const nowIso = new Date().toISOString()
      const { error } = await supabase
        .from('portal_interest_tickets')
        .update({ client_last_read_at: nowIso, updated_at: nowIso })
        .eq('id', ticketId)
        .eq('owner_id', ownerId)
      if (cancelled || error) {
        return
      }
      setInterestTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, client_last_read_at: nowIso } : t))
      )
    })()

    return () => {
      cancelled = true
    }
  }, [interestThreadTicketId, interestThreadLoading, session?.user?.id])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }
    if (window.location.hash === '#portal-interest') {
      window.requestAnimationFrame(() => {
        document.getElementById('portal-interest')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
      return
    }
    if (window.location.hash === '#request-transfer') {
      setActiveClientSection('home')
      window.requestAnimationFrame(() => {
        document.getElementById('request-transfer')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }, [])

  useEffect(() => {
    if (isLoading || !session) {
      return
    }

    try {
      const params = new URLSearchParams(window.location.search)
      const fromUrl = params.get('enquiry_ref')?.trim() ?? ''
      if (fromUrl && isLikelyEnquiryReferenceId(fromUrl)) {
        const existing = loadTripWorkspaceDraft()
        const merged: TripWorkspaceDraft = ensureTripWorkspaceDraftShape(
          existing?.referenceId === fromUrl
            ? { ...existing, updatedAt: new Date().toISOString() }
            : emptyTripWorkspaceDraft(fromUrl)
        )
        saveTripWorkspaceDraft(merged)
        setTripDraft(merged)
        if (session?.access_token) {
          void (async () => {
            const direct = await persistPortalTripWorkspace(session, merged)
            if (!direct.ok) {
              await persistPortalTripWorkspaceViaApi(session.access_token, merged)
            }
          })()
        }
        window.history.replaceState({}, document.title, '/dashboard')
        return
      }
    } catch {
      /* ignore */
    }

    const loaded = loadTripWorkspaceDraft()
    const nextDraft = loaded ? ensureTripWorkspaceDraftShape(loaded) : null
    setTripDraft((prev) => {
      const prevJson = prev ? JSON.stringify(prev) : ''
      const nextJson = nextDraft ? JSON.stringify(nextDraft) : ''
      if (prevJson === nextJson) {
        return prev
      }
      return nextDraft
    })
  }, [isLoading, session, session?.user?.id])

  const loadTransferPortalPdfBlob = useCallback(async (row: TransferPortalDocumentRow) => {
    const path = String(row.storage_path || '').trim()
    // Dev fixture / local sample PDFs — avoid Supabase signed URLs that 4xx without storage objects.
    if (path.startsWith('fixture:/') || path.startsWith('/pdf-samples/')) {
      const url = path.startsWith('fixture:/') ? path.slice('fixture:'.length) : path
      const res = await fetch(url)
      if (!res.ok) {
        throw new Error(`Could not load sample PDF (${res.status}). Check ${url}.`)
      }
      const buf = await res.arrayBuffer()
      if (buf.byteLength < 64) {
        throw new Error('Document file was empty or incomplete.')
      }
      return new Blob([buf], { type: 'application/pdf' })
    }

    const supabase = getSupabaseBrowserClient()
    if (!supabase) {
      throw new Error('Supabase is not configured.')
    }
    const { data, error } = await supabase.storage.from('client-portal-pdfs').createSignedUrl(path, 3600)
    if (error || !data?.signedUrl) {
      throw new Error(error?.message ?? 'Could not open document — signed URL missing.')
    }
    const res = await fetch(data.signedUrl)
    if (!res.ok) {
      throw new Error(`Could not download PDF (${res.status}). The file may have been removed — ask Golf Sol Ireland to re-send it.`)
    }
    const buf = await res.arrayBuffer()
    if (buf.byteLength < 64) {
      throw new Error('Downloaded document was empty. Ask Golf Sol Ireland to re-publish this PDF.')
    }
    const head = new Uint8Array(buf.slice(0, 5))
    const isPdf = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46
    if (!isPdf) {
      throw new Error('File is not a valid PDF. Ask Golf Sol Ireland to re-publish this document.')
    }
    return new Blob([buf], { type: 'application/pdf' })
  }, [])

  const loadProposalPdfBlob = useCallback(async (row: ProposalRowLite) => {
    if (!row.payload || typeof row.payload !== 'object') {
      throw new Error('This proposal has no saved PDF data. Ask Golf Sol Ireland to re-send from the admin proposal tool.')
    }

    const accessToken = session?.access_token
    if (!accessToken) {
      throw new Error('Sign in again to download this proposal PDF.')
    }

    const res = await fetch('/api/proposal-pdf', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify(row.payload)
    })

    if (!res.ok) {
      const errText = await res.text()
      let msg = 'Could not generate PDF.'
      try {
        const j = JSON.parse(errText) as { message?: string }
        if (j.message) {
          msg = j.message
        }
      } catch {
        if (errText.trim()) {
          msg = errText
        }
      }

      throw new Error(msg)
    }

    const buf = await res.arrayBuffer()
    return new Blob([buf], { type: 'application/pdf' })
  }, [session?.access_token])

  const flushTripDraftToProfile = useCallback(
    (shaped: TripWorkspaceDraft, notifyAdmin = false) => {
      if (!session?.access_token) {
        return Promise.resolve({ ok: false as const, error: 'Sign in required.' })
      }
      return (async () => {
        const opts = { notifyAdmin }
        const direct = await persistPortalTripWorkspace(session, shaped, opts)
        if (direct.ok) {
          return direct
        }
        return persistPortalTripWorkspaceViaApi(session.access_token, shaped, opts)
      })()
    },
    [session]
  )

  const persistTripDraft = (next: TripWorkspaceDraft) => {
    const shaped = ensureTripWorkspaceDraftShape(next)
    saveTripWorkspaceDraft(shaped)
    setTripDraft(shaped)
    void flushTripDraftToProfile(shaped, false)
  }

  const handleSendTripBuildForPricing = async () => {
    if (!tripDraft || !session?.access_token) {
      setTripBuildMessage('Sign in again to send your trip build.')
      return
    }
    if (!tripDraft.stages.transfer && !tripDraft.stages.golf && !tripDraft.stages.hotel) {
      setTripBuildMessage('Turn on at least one stage: transfers, golf, or accommodation.')
      return
    }
    setTripBuildBusy(true)
    setTripBuildMessage(null)
    const shaped = ensureTripWorkspaceDraftShape({
      ...tripDraft,
      updatedAt: new Date().toISOString()
    })
    saveTripWorkspaceDraft(shaped)
    setTripDraft(shaped)
    const result = await flushTripDraftToProfile(shaped, true)
    setTripBuildBusy(false)
    if (!result.ok) {
      setTripBuildMessage(result.error || 'Could not send your trip build.')
      return
    }
    setTripBuildMessage(
      'Sent — Golf Sol Ireland has your trip build. We’ll add a price on your dashboard shortly.'
    )
  }

  const handleTripStageToggle = (key: TripStageKey) => () => {
    if (!tripDraft) {
      return
    }
    const nextOn = !tripDraft.stages[key]
    if (key === 'transfer' && !nextOn) {
      setTransferBuilderOpen(false)
    }
    persistTripDraft({
      ...tripDraft,
      stages: { ...tripDraft.stages, [key]: nextOn }
    })
  }

  const handleOpenTransferBuilder = () => {
    if (!tripDraft || !session) {
      return
    }
    let next = tripDraft
    if (!tripDraft.stages.transfer) {
      next = {
        ...tripDraft,
        stages: { ...tripDraft.stages, transfer: true },
        updatedAt: new Date().toISOString()
      }
    }
    const hint = resolveClientPhone(session, profile).trim()
    if (!(next.transferContactPhone ?? '').trim() && hint) {
      next = { ...next, transferContactPhone: hint }
    }
    persistTripDraft({ ...next, updatedAt: new Date().toISOString() })
    setTransferBuilderOpen(true)
  }

  const handleTransferStopsChange = (next: PortalTransferStop[]) => {
    if (!tripDraft) {
      return
    }
    persistTripDraft({
      ...tripDraft,
      transferStops: normalizeTransferStops(next),
      updatedAt: new Date().toISOString()
    })
  }

  const handleTransferContactChange = (value: string) => {
    if (!tripDraft) {
      return
    }
    persistTripDraft({ ...tripDraft, transferContactPhone: value, updatedAt: new Date().toISOString() })
  }

  const handleTripPartyChange = (event: ChangeEvent<HTMLSelectElement>) => {
    if (!tripDraft) {
      return
    }
    persistTripDraft({ ...tripDraft, partySize: Number(event.target.value) })
  }

  const handleTripCoursesChange = (event: ChangeEvent<HTMLSelectElement>) => {
    if (!tripDraft) {
      return
    }
    const selected = Array.from(event.target.selectedOptions).map((o) => o.value)
    persistTripDraft({ ...tripDraft, courseIds: selected })
  }

  const handleTripHotelNotes = (event: ChangeEvent<HTMLTextAreaElement>) => {
    if (!tripDraft) {
      return
    }
    persistTripDraft({ ...tripDraft, hotelNotes: event.target.value })
  }

  const handleClearTripWorkspace = () => {
    clearTripWorkspaceDraft()
    setTransferBuilderOpen(false)
    setTripDraft(null)
  }

  const handlePortalOnboardingSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!session?.access_token) {
      return
    }

    setOnboardingStatus('saving')
    setOnboardingMessage(null)

    try {
      const res = await fetch('/api/portal-contact-setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          fullName: onboardingName.trim(),
          phone: onboardingPhone.trim()
        })
      })
      const json = (await res.json().catch(() => ({}))) as { message?: string; accountReferenceId?: string }

      if (!res.ok) {
        throw new Error(json.message ?? 'Could not save contact details.')
      }

      setOnboardingStatus('idle')
      await refreshProfile()
    } catch (err) {
      setOnboardingStatus('error')
      setOnboardingMessage(err instanceof Error ? err.message : 'Could not save contact details.')
    }
  }

  const handleConfirmImportedContact = async () => {
    if (!session?.access_token) {
      return
    }

    const fullName = profile?.full_name?.trim() ?? ''
    const phone = profile?.phone?.trim() ?? ''
    if (!fullName || !phone) {
      return
    }

    setOnboardingStatus('saving')
    setOnboardingMessage(null)

    try {
      const res = await fetch('/api/portal-contact-setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ fullName, phone })
      })
      const json = (await res.json().catch(() => ({}))) as { message?: string }

      if (!res.ok) {
        throw new Error(json.message ?? 'Could not confirm contact details.')
      }

      setOnboardingStatus('idle')
      await refreshProfile()
    } catch (err) {
      setOnboardingStatus('error')
      setOnboardingMessage(err instanceof Error ? err.message : 'Could not confirm contact details.')
    }
  }

  const openTeamMessagingAndScroll = () => {
    setActiveClientSection('messages')
    setTeamMessagingOpen(true)
    window.requestAnimationFrame(() => {
      document.getElementById('portal-interest')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  }

  const openInterestModal = (category: PortalInterestCategory, options?: { readonly stayOnTrip?: boolean }) => {
    if (!options?.stayOnTrip) {
      setActiveClientSection('messages')
      setTeamMessagingOpen(true)
    } else {
      setActiveClientSection('trip')
    }
    setInterestModalCategory(category)
    setInterestDraftBody('')
    setInterestSubmitError(null)
  }

  const closeInterestModal = () => {
    setInterestModalCategory(null)
    setInterestDraftBody('')
    setInterestSubmitError(null)
  }

  const submitInterestTicket = async () => {
    if (!interestModalCategory || !session?.user?.id) {
      return
    }

    const supabase = getSupabaseBrowserClient()
    if (!supabase) {
      setInterestSubmitError('Supabase is not configured.')
      return
    }

    setInterestSubmitBusy(true)
    setInterestSubmitError(null)

    try {
      const body = interestDraftBody.trim() || 'Interested — please follow up.'
      const { data: ticketRow, error: ticketErr } = await supabase
        .from('portal_interest_tickets')
        .insert({
          owner_id: session.user.id,
          category: interestModalCategory,
          status: 'open'
        })
        .select('id')
        .single()

      if (ticketErr || !ticketRow?.id) {
        throw new Error(ticketErr?.message ?? 'Could not open ticket.')
      }

      const { error: msgErr } = await supabase.from('portal_interest_ticket_messages').insert({
        ticket_id: ticketRow.id,
        author_kind: 'client',
        body
      })

      if (msgErr) {
        throw new Error(msgErr.message)
      }

      const { data: list } = await supabase
        .from('portal_interest_tickets')
        .select('*')
        .eq('owner_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(40)

      const nextRows = (list ?? []) as PortalInterestTicketRow[]
      setInterestTickets(nextRows)
      await refreshInterestAdminTimes(supabase, nextRows)
      closeInterestModal()
    } catch (err) {
      setInterestSubmitError(err instanceof Error ? err.message : 'Could not send.')
    } finally {
      setInterestSubmitBusy(false)
    }
  }

  const closeInterestThread = () => {
    setInterestThreadTicketId(null)
    setInterestFollowUp('')
    setInterestFollowUpError(null)
  }

  const selectedInterestThread = interestThreadTicketId
    ? interestTickets.find((t) => t.id === interestThreadTicketId) ?? null
    : null

  const submitInterestFollowUp = async () => {
    if (!interestThreadTicketId || !session?.user?.id) {
      return
    }

    const text = interestFollowUp.trim()
    if (!text) {
      setInterestFollowUpError('Enter a message.')
      return
    }

    const supabase = getSupabaseBrowserClient()
    if (!supabase) {
      setInterestFollowUpError('Supabase is not configured.')
      return
    }

    setInterestFollowUpBusy(true)
    setInterestFollowUpError(null)

    try {
      const { error } = await supabase.from('portal_interest_ticket_messages').insert({
        ticket_id: interestThreadTicketId,
        author_kind: 'client',
        body: text
      })

      if (error) {
        throw new Error(error.message)
      }

      setInterestFollowUp('')

      const { data: msgs } = await supabase
        .from('portal_interest_ticket_messages')
        .select('*')
        .eq('ticket_id', interestThreadTicketId)
        .order('created_at', { ascending: true })

      setInterestThreadMessages((msgs ?? []) as PortalInterestTicketMessageRow[])

      const { data: list } = await supabase
        .from('portal_interest_tickets')
        .select('*')
        .eq('owner_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(40)

      const nextRows = (list ?? []) as PortalInterestTicketRow[]
      setInterestTickets(nextRows)
      await refreshInterestAdminTimes(supabase, nextRows)
    } catch (err) {
      setInterestFollowUpError(err instanceof Error ? err.message : 'Could not send.')
    } finally {
      setInterestFollowUpBusy(false)
    }
  }

  const accountCardSections = useMemo(
    () =>
      buildClientDataCardSections({
        profile,
        userEmail: session?.user?.email ?? null,
        enquiries: [],
        packageBuilds: [],
        transferBookings: [],
        includeTransferSection: false
      }).filter((s) => s.id === 'account'),
    [profile, session?.user?.email]
  )

  const submittedFormsSections = useMemo(
    () => buildClientSubmittedFormsSections(enquiries, packageBuilds),
    [enquiries, packageBuilds]
  )

  const dashboardPaymentBanner = useMemo(():
    | { kind: 'transfer_paid'; headline: string; detail: string }
    | { kind: 'plain'; text: string }
    | null => {
    if (stripePaidTransferBookingId) {
      const row = transferBookingsPortal.find((r) => r.id === stripePaidTransferBookingId)
      const st = (row?.payment_status ?? 'unpaid').toLowerCase()
      if (st === 'deposit') {
        return {
          kind: 'transfer_paid',
          headline: 'Deposit received — thank you.',
          detail: row
            ? `${row.pickup_label} → ${row.dropoff_label}: your deposit is on file. Pay the remaining balance from “Your transfers” before the due time shown on that row.`
            : 'Your deposit should appear on this transfer in a few seconds. Use Pay balance when you are ready to settle the remainder.'
        }
      }
      const headline = 'Payment received — thank you.'
      const detail = row
        ? `${row.pickup_label} → ${row.dropoff_label} is now Paid in full below. Download Paid invoice for your VAT receipt PDF.`
        : 'Your transfer line should show Paid in a few seconds. Use Paid invoice for your VAT receipt.'
      return { kind: 'transfer_paid', headline, detail }
    }
    if (invoiceUrlBanner?.trim()) {
      return { kind: 'plain', text: invoiceUrlBanner.trim() }
    }
    return null
  }, [stripePaidTransferBookingId, transferBookingsPortal, invoiceUrlBanner])

  const transferServiceCardModel = useMemo((): PortalTransferServiceCardModel | null => {
    if (!transferServiceCardBookingId) {
      return null
    }
    const r = transferBookingsPortal.find((x) => x.id === transferServiceCardBookingId)
    if (!r) {
      return null
    }
    return {
      enquiryReferenceId: r.enquiry_reference_id ?? null,
      createdAt: r.created_at ?? null,
      pickupLabel: r.pickup_label,
      dropoffLabel: r.dropoff_label,
      status: r.status,
      scheduledAt: r.scheduled_at,
      bookingSource: r.booking_source ?? null,
      packageBuildId: r.package_build_id ?? null,
      paymentStatus: r.payment_status ?? null,
      depositPercent: r.deposit_percent ?? null,
      adminPriceEur: r.admin_price_eur ?? null,
      nextAvailableDriver: r.next_available_driver === true
    }
  }, [transferServiceCardBookingId, transferBookingsPortal])

  const tripBuilderTransfers = useMemo(
    () =>
      transferBookingsPortal.map((t) => ({
        id: t.id,
        pickup_label: t.pickup_label,
        dropoff_label: t.dropoff_label,
        admin_price_eur: t.admin_price_eur ?? null,
        deposit_percent: t.deposit_percent ?? null,
        payment_status: t.payment_status ?? null,
        next_available_driver: t.next_available_driver ?? null,
        scheduled_at: t.scheduled_at
      })),
    [transferBookingsPortal]
  )

  const clientTripDatesLine = clientTripDatesLineFromEnquiries(enquiries)

  const openHowToPay = useCallback((target: HowToPayTarget) => {
    setHowToPayTarget(target)
  }, [])

  if (!session) {
    return (
      <DashboardLayout
        clientBookingRef={accountRefForUi.trim() ? accountRefForUi : null}
        clientFirstName=""
        clientTripDatesLine={clientTripDatesLine}
        kicker="Your trip desk"
        subtitle="Your trip is the home page. Pay, message us, or show your pass from the menu."
        title="Your dashboard"
        variant="client"
      >
        {isLoading ? (
          <p className="text-sm text-forest-700" role="status">
            Loading your dashboard…
          </p>
        ) : null}
      </DashboardLayout>
    )
  }

  const portalSupabase = getSupabaseBrowserClient()
  const tripInvoicesPanel =
    portalSupabase && session.user.id ? (
      <PortalInvoicesPanel
        accountReferenceLabel={accountRefForUi.trim() ? accountRefForUi : null}
        highlightInvoiceId={invoiceHighlightId}
        onHowToPay={openHowToPay}
        refreshTrigger={invoicePanelRefresh}
        supabase={portalSupabase}
        userId={session.user.id}
      />
    ) : null

  const clientDisplayFullName = resolveClientDisplayFullName(session, profile)
  const clientDisplayPhone = resolveClientPhone(session, profile)
  const accountRef = profile?.account_reference_id?.trim() ?? ''
  const contactOnboardingDone = Boolean(profile?.portal_contact_completed_at)
  const hasImportedContactDetails =
    Boolean(profile?.full_name?.trim()) && Boolean(profile?.phone?.trim())
  const needsManualContactForm = !contactOnboardingDone && !hasImportedContactDetails
  const needsConfirmImportedContact = !contactOnboardingDone && hasImportedContactDetails

  const greetingFullName = resolveClientGreetingFullName(session, profile, enquiries)
  const greetingFirst = clientGreetingFirstName(greetingFullName)
  const dashboardTitle = greetingFirst ? `Hello, ${greetingFirst}` : 'Your dashboard'
  const showProposalsPortal =
    profile?.portal_proposals_enabled === true ||
    profile?.portal_pdf_library_enabled === true ||
    transferPortalDocuments.length > 0
  const showFormalProposalsList = profile?.portal_proposals_enabled === true
  const showPdfLibraryOnDashboard =
    profile?.portal_pdf_library_enabled === true && (documentAccess.terms || documentAccess.welcome)

  const tripIllustrative =
    tripDraft && (tripDraft.stages.transfer || tripDraft.stages.golf || tripDraft.stages.hotel)
      ? illustrativeTripPriceRangeEur(tripDraft)
      : null

  const unreadMessagesCue =
    hasUnreadInterestReplies ? (
      <button
        className="w-full rounded-2xl border border-emerald-300/80 bg-fairway-50/95 px-4 py-3.5 text-left shadow-sm transition hover:border-fairway-400"
        onClick={() => openTeamMessagingAndScroll()}
        type="button"
      >
        <span className="flex items-center gap-3">
          <MessageCircle className="h-5 w-5 shrink-0 text-emerald-800" aria-hidden />
          <span>
            <span className="block text-xs font-bold uppercase tracking-[0.14em] text-brand-700">New reply</span>
            <span className="block text-sm font-semibold text-forest-950">We replied in your interest messages — open Requests</span>
          </span>
        </span>
      </button>
    ) : null

  const vatTreatmentFromHero = (t: ClientPortalTransferHeroRow): TransferReceiptVatTreatment =>
    t.admin_price_vat_treatment === 'services'
      ? 'services'
      : t.admin_price_vat_treatment === 'tourism'
        ? 'tourism'
        : null

  const handleTransferQuotePdf = async (t: ClientPortalTransferHeroRow) => {
    const dashboardPayUrl =
      typeof window !== 'undefined' && window.location?.origin
        ? `${window.location.origin.replace(/\/+$/, '')}/dashboard`
        : 'https://golfsolirl.com/dashboard'
    try {
      const { downloadTransferQuotePdf } = await import('../lib/transfer-vat-receipt-pdf')
      await downloadTransferQuotePdf({
        transfer: {
          id: t.id,
          pickup_label: t.pickup_label,
          dropoff_label: t.dropoff_label,
          status: t.status,
          scheduled_at: t.scheduled_at,
          admin_price_eur: t.admin_price_eur,
          admin_price_vat_treatment: vatTreatmentFromHero(t),
          payment_status: t.payment_status,
          booking_source: t.booking_source
        },
        customerName: clientDisplayFullName,
        accountRef: accountRef || null,
        customerEmail: session.user.email ?? null,
        dashboardPayUrl
      })
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Could not create quote PDF.')
    }
  }

  const handleTransferPaidInvoicePdf = async (t: ClientPortalTransferHeroRow) => {
    try {
      const pay = String(t.payment_status ?? '').toLowerCase()
      if (pay === 'paid' || pay === 'deposit') {
        const { portalDocumentPath } = await import('../lib/portal-document-routes')
        window.location.assign(portalDocumentPath('receipt', t.id))
        return
      }
      const matches = transferPortalDocuments.filter(
        (doc) =>
          doc.transfer_booking_id === t.id &&
          (doc.document_kind === 'deposit_receipt' || doc.document_kind === 'payment_confirmation')
      )
      const stored = matches.find((doc) => doc.document_kind === 'payment_confirmation') ?? matches[0]
      if (stored) {
        const blob = await loadTransferPortalPdfBlob(stored)
        const url = URL.createObjectURL(blob)
        window.open(url, '_blank', 'noopener,noreferrer')
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
        return
      }
      const { downloadTransferPaidInvoicePdf } = await import('../lib/transfer-vat-receipt-pdf')
      const row = transferBookingsPortal.find((r) => r.id === t.id)
      const paymentRecordedHint =
        row?.updated_at
          ? `Systems updated ${new Date(row.updated_at).toLocaleString('en-IE', { dateStyle: 'medium', timeStyle: 'short' })}`
          : null
      await downloadTransferPaidInvoicePdf({
        transfer: {
          id: t.id,
          pickup_label: t.pickup_label,
          dropoff_label: t.dropoff_label,
          status: t.status,
          scheduled_at: t.scheduled_at,
          admin_price_eur: t.admin_price_eur,
          admin_price_vat_treatment: vatTreatmentFromHero(t),
          payment_status: t.payment_status,
          booking_source: t.booking_source
        },
        customerName: clientDisplayFullName,
        accountRef: accountRef || null,
        customerEmail: session.user.email ?? null,
        paymentRecordedHint
      })
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Could not create paid invoice PDF.')
    }
  }

  return (
    <DashboardLayout
      clientBookingRef={accountRefForUi.trim() ? accountRefForUi : null}
      clientFirstName={greetingFirst}
      clientTripDatesLine={clientTripDatesLine}
      kicker="Your trip desk"
      subtitle="Your trip desk"
      title={dashboardTitle}
      variant="client"
    >
      {softRefreshing ? (
        <p className="mb-4 text-center text-xs font-semibold uppercase tracking-[0.12em] text-forest-600" role="status">
          Updating your trip desk…
        </p>
      ) : null}

      <ClientPortalShell
        activeSection={activeClientSection}
        onSectionChange={setActiveClientSection}
        unreadMessages={hasUnreadInterestReplies}
      >
        <div className={dashboardPaymentBanner ? 'mb-8 space-y-3' : 'mb-8'}>
          {dashboardPaymentBanner ? (
                <div
                  className="flex flex-col gap-3 rounded-2xl border border-emerald-300/80 bg-fairway-50/95 px-4 py-3.5 text-forest-950 shadow-sm sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                  role="status"
                >
                  <div className="min-w-0 flex-1">
                    {dashboardPaymentBanner.kind === 'transfer_paid' ? (
                      <>
                        <p className="font-display text-base font-semibold tracking-tight text-forest-950 md:text-lg">
                          {dashboardPaymentBanner.headline}
                        </p>
                        <p className="mt-2 text-base leading-relaxed text-emerald-900/95 md:text-lg">{dashboardPaymentBanner.detail}</p>
                      </>
                    ) : (
                      <p className="text-base leading-relaxed text-forest-950 md:text-lg">{dashboardPaymentBanner.text}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
                    {dashboardPaymentBanner.kind === 'transfer_paid' && stripePaidTransferBookingId ? (
                      <LuxuryButton
                        className="!px-4 !py-2 !text-xs"
                        onClick={() => setTransferServiceCardBookingId(stripePaidTransferBookingId)}
                        type="button"
                        variant="secondary"
                      >
                        View transfer card
                      </LuxuryButton>
                    ) : null}
                    <button
                      className="text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800 underline decoration-fairway-600/60"
                      onClick={() => {
                        setInvoiceUrlBanner(null)
                        setStripePaidTransferBookingId(null)
                      }}
                      type="button"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ) : null}
        </div>

        <ClientPortalSectionGuide activeSection={activeClientSection} />

        <ClientPortalSection activeSection={activeClientSection} section="home">
          <div className="space-y-6">
            <PortalPriceOffersSection variant="next-step" />
            <PortalOverviewTripSummary
              enquiries={enquiries}
              onOpenPlanner={() => setActiveClientSection('trip')}
            />
            <PortalOverviewPaymentStatus
              onOpenPayments={() => setActiveClientSection('payments')}
              transfers={transferBookingsPortal}
            />
            {(() => {
              const upcoming = transferBookingsPortal
                .filter(
                  (t) =>
                    String(t.status ?? '').toLowerCase() !== 'cancelled' &&
                    isTransferPaidInFull(t.payment_status) &&
                    t.driver_contact &&
                    (t.driver_contact.name || t.driver_contact.phone)
                )
                .slice()
                .sort((a, b) => {
                  const ta = a.scheduled_at ? new Date(a.scheduled_at).getTime() : Number.POSITIVE_INFINITY
                  const tb = b.scheduled_at ? new Date(b.scheduled_at).getTime() : Number.POSITIVE_INFINITY
                  return ta - tb
                })[0]
              if (!upcoming) return null
              return (
                <PortalYourDriverCard
                  bookingRef={upcoming.enquiry_reference_id}
                  compact
                  contact={upcoming.driver_contact ?? null}
                  flightNumber={upcoming.inbound_flight_number}
                  guestFirstName={greetingFirst}
                  paidInFull
                  route={`${upcoming.pickup_label} → ${upcoming.dropoff_label}`}
                />
              )
            })()}
            {unreadMessagesCue}
          </div>
        </ClientPortalSection>

        <ClientPortalSection activeSection={activeClientSection} section="transfers">
          <PortalTransfersTab bookings={transferBookingsPortal} guestFirstName={greetingFirst} />
        </ClientPortalSection>

        <ClientPortalSection activeSection={activeClientSection} section="pass" showWhen={['trip', 'pass', 'perks']}>
          <ClientTransferPassPanel
            guestName={greetingFullName || greetingFirst || 'Guest'}
            onSelectUnpaid={() => setActiveClientSection('payments')}
            transfers={transferBookingsPortal}
          />
        </ClientPortalSection>

        <ClientPortalSection activeSection={activeClientSection} section="perks" showWhen={['trip', 'pass', 'perks']}>
          <PortalPerksPanel clubConciergeEnabled={profile?.portal_club_concierge_enabled === true} />
        </ClientPortalSection>

        <ClientPortalSection activeSection={activeClientSection} section="payments">
          <div className="space-y-8">
            <BankTransferPayCard audience="client" enquiryHint={bankTransferEnquiryHint} />
            <PortalPriceOffersSection />
            <ClientPortalPaymentsDue
              accessToken={session?.access_token ?? null}
              historyAnchorId="client-all-payments"
              onDownloadTransferReceipt={handleTransferPaidInvoicePdf}
              onHowToPay={openHowToPay}
              onRebooked={(bookingId) => {
                setTransferBookingsPortal((rows) =>
                  rows.map((row) =>
                    row.id === bookingId
                      ? { ...row, status: 'pending', payment_status: 'unpaid', payment_attempt: 2, cancel_reason: null }
                      : row
                  )
                )
              }}
              onViewInvoice={(invoiceId) => {
                void import('../lib/portal-document-routes').then(({ portalDocumentPath }) => {
                  window.location.assign(portalDocumentPath('invoice', invoiceId))
                })
              }}
              showPaymentHistory
              supabase={portalSupabase}
              transfers={transferBookingsPortal}
              userId={session.user.id}
            />
            {tripInvoicesPanel ?? (
              <section className="rounded-2xl border border-forest-100 bg-white p-6 shadow-sm md:p-8">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">Pay</p>
                <h2 className="font-display mt-2 text-2xl font-semibold text-forest-950">Invoices &amp; receipts</h2>
                <p className="mt-2 max-w-2xl text-base text-forest-700">
                  Trip invoices appear here when we send them. Transfer payments are in the section above — pay by Monzo bank transfer.
                </p>
              </section>
            )}
            <IrelandPaymentsTrust tone="muted" />
          </div>
        </ClientPortalSection>

        <ClientPortalSection activeSection={activeClientSection} section="trip" showWhen={['trip', 'pass', 'perks']}>
      <div className="space-y-8">
        <PortalTripPlannerSection
          enquiries={enquiries}
          firstName={greetingFirst || null}
          transfers={transferBookingsPortal}
        />
        <PortalAddToYourTripStrip onSelect={openInterestModal} variant="page" />
        {accountCardSections.length > 0 ? <PortalClientDataCard sections={accountCardSections} /> : null}
        <details className="rounded-2xl border border-forest-100 bg-white px-5 py-4 shadow-soft">
          <summary className="cursor-pointer list-none font-display text-lg font-semibold text-forest-950">
            Forms you sent us
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-forest-700">
            Website quotes and requests from this login.
          </p>
          <div className="mt-4">
            <PortalClientDataCard sections={submittedFormsSections} />
          </div>
        </details>
        <PortalTransferRequestsSection
          bookings={transferBookingsPortal}
          enquiries={enquiries}
          interestTickets={interestTickets}
          packageBuilds={packageBuilds}
        />
        <PortalTripBuilderRequests
          onAdd={(category) => openInterestModal(category, { stayOnTrip: true })}
          onOpenThread={(ticketId) => {
            setInterestThreadTicketId(ticketId)
            setInterestFollowUp('')
            setInterestFollowUpError(null)
          }}
          onTicketsChange={(next) => setInterestTickets([...next])}
          tickets={interestTickets}
          transfers={tripBuilderTransfers}
        />

      {tripDraft ? (
        <details className="rounded-[2rem] border border-fairway-200/90 bg-gradient-to-br from-offwhite via-white to-[#f4faf6] p-6 shadow-soft open:pb-9 md:p-9">
          <summary className="cursor-pointer list-none">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">Optional detailed planner</p>
            <h2 className="font-display mt-2 text-2xl font-semibold text-forest-950 sm:text-3xl">
              Build a full route &amp; package draft
            </h2>
            <p className="mt-2 max-w-2xl text-base text-forest-600">
              Booking <span className="font-mono font-semibold text-forest-900">{tripDraft.referenceId}</span> — open this if you
              want a detailed transfer route, course list, and hotel notes in one send.
            </p>
          </summary>
          <div className="mt-6 border-t border-forest-100 pt-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">Trip builder</p>
              <h2 className="font-display mt-2 text-3xl font-semibold text-forest-950 sm:text-4xl">
                Build your trip in 3 stages
              </h2>
              <p className="mt-2 max-w-2xl text-base text-forest-600 md:text-lg">
                Booking <span className="font-mono font-semibold text-forest-900">{tripDraft.referenceId}</span> — choose
                transfers, golf, and/or stay, fill in the details, then send for a price. We reply with totals on this
                dashboard.
              </p>
            </div>
            <LuxuryButton className="shrink-0" onClick={handleClearTripWorkspace} type="button" variant="outlineOnLight">
              Clear
            </LuxuryButton>
          </div>

          <ol className="mt-6 grid gap-3 sm:grid-cols-3">
            {tripStageOptionRows.map(([key, title, hint]) => (
              <li
                className={cx(
                  'rounded-2xl border px-4 py-3',
                  tripDraft.stages[key]
                    ? 'border-fairway-300 bg-fairway-50/80'
                    : 'border-forest-100 bg-white'
                )}
                key={key}
              >
                <p className="text-sm font-semibold text-forest-950">{title}</p>
                <p className="mt-1 text-xs leading-snug text-forest-600">{hint}</p>
                <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.12em] text-fairway-800">
                  {tripDraft.stages[key] ? 'Included' : 'Off'}
                </p>
              </li>
            ))}
          </ol>

          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,400px)] lg:items-start">
            <div className="space-y-5">
              <p className="text-sm font-semibold uppercase tracking-[0.12em] text-forest-700">Choose stages</p>
              <div className="flex flex-col gap-3">
                {tripStageOptionRows.map(([key, title, hint, includeLabel]) =>
                  key === 'transfer' ? (
                    <div
                      className={cx(
                        'flex gap-3 rounded-2xl border px-4 py-3 shadow-sm transition-colors',
                        transferBuilderOpen && tripDraft.stages.transfer
                          ? 'border-fairway-400 bg-fairway-50/70'
                          : 'border-forest-100 bg-white hover:border-fairway-300'
                      )}
                      key={key}
                    >
                      <input
                        aria-label={includeLabel}
                        checked={tripDraft.stages.transfer}
                        className="mt-1 h-4 w-4 shrink-0 rounded border-forest-300 text-fairway-600 focus:ring-fairway-400"
                        onChange={handleTripStageToggle('transfer')}
                        onClick={(e) => e.stopPropagation()}
                        type="checkbox"
                      />
                      <button
                        className="min-w-0 flex-1 rounded-xl text-left outline-none ring-fairway-400 focus-visible:ring-2"
                        onClick={handleOpenTransferBuilder}
                        type="button"
                      >
                        <span className="block text-base font-semibold text-forest-950">{title}</span>
                        <span className="mt-0.5 block text-sm text-forest-600">{hint}</span>
                        <span className="mt-1.5 block text-sm font-semibold text-fairway-800">
                          Open transfer planner →
                        </span>
                      </button>
                    </div>
                  ) : (
                    <label
                      className="flex cursor-pointer gap-3 rounded-2xl border border-forest-100 bg-white px-4 py-3 shadow-sm transition-colors hover:border-fairway-300"
                      key={key}
                    >
                      <input
                        aria-label={includeLabel}
                        checked={tripDraft.stages[key]}
                        className="mt-1 h-4 w-4 rounded border-forest-300 text-fairway-600 focus:ring-fairway-400"
                        onChange={handleTripStageToggle(key)}
                        type="checkbox"
                      />
                      <span>
                        <span className="block text-base font-semibold text-forest-950">{title}</span>
                        <span className="mt-0.5 block text-sm text-forest-600">{hint}</span>
                      </span>
                    </label>
                  )
                )}
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-brand-600" htmlFor="trip-party">
                  Guests (1–8)
                </label>
                <select
                  className={cx(inputClass, 'max-w-[200px]')}
                  id="trip-party"
                  onChange={handleTripPartyChange}
                  value={tripDraft.partySize}
                >
                  {Array.from({ length: 8 }, (_, index) => index + 1).map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'guest' : 'guests'}
                    </option>
                  ))}
                </select>
              </div>

              {tripDraft.stages.golf ? (
                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-brand-600" htmlFor="trip-courses">
                    Preferred golf courses
                  </label>
                  <select
                    className="h-48 w-full rounded-2xl border-2 border-forest-200 bg-white px-3 py-2 text-sm text-forest-900 outline-none focus:border-fairway-500 focus:ring-2 focus:ring-fairway-200/60"
                    id="trip-courses"
                    multiple
                    onChange={handleTripCoursesChange}
                    value={[...tripDraft.courseIds]}
                  >
                    {COURSES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} — {c.region}
                      </option>
                    ))}
                  </select>
                  <p className="mt-2 text-xs text-ge-gray500">Hold Ctrl / ⌘ to select several.</p>
                  <LuxuryButton className="mt-2" href="/golf-map" variant="outlineOnLight">
                    Open course map
                  </LuxuryButton>
                </div>
              ) : null}

              {tripDraft.stages.hotel ? (
                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-brand-600" htmlFor="trip-hotel">
                    Accommodation notes
                  </label>
                  <textarea
                    className={cx(inputClass, 'min-h-[100px]')}
                    id="trip-hotel"
                    onChange={handleTripHotelNotes}
                    placeholder="e.g. 4★ near the courses, twin rooms, B&B, walking distance to old town…"
                    value={tripDraft.hotelNotes}
                  />
                </div>
              ) : null}
            </div>

            <div className="lg:sticky lg:top-36">
              {tripDraft.stages.transfer && transferBuilderOpen ? (
                <PortalTransferRouteBuilder
                  contactPhone={tripDraft.transferContactPhone ?? ''}
                  onClose={() => setTransferBuilderOpen(false)}
                  onContactPhoneChange={handleTransferContactChange}
                  onStopsChange={handleTransferStopsChange}
                  partySize={tripDraft.partySize}
                  stops={normalizeTransferStops(tripDraft.transferStops)}
                />
              ) : tripDraft.stages.transfer ? (
                <div className="rounded-2xl border border-dashed border-forest-200 bg-white p-5 text-center shadow-sm">
                  <p className="text-sm text-forest-700">
                    Plan pick-up (Málaga Airport or hotel) and stops for courses and hotels.
                  </p>
                  <LuxuryButton className="mt-4" onClick={() => setTransferBuilderOpen(true)} type="button" variant="outlineOnLight">
                    Open transfer planner
                  </LuxuryButton>
                </div>
              ) : (
                <p className="rounded-2xl border border-forest-100/80 bg-offwhite/60 p-4 text-sm text-forest-600 lg:max-w-none">
                  Turn on <strong className="font-medium text-forest-800">1 · Transfers</strong> to plan your route here.
                </p>
              )}
            </div>
          </div>

          {tripIllustrative ? (
            <div className="mt-8 rounded-2xl border border-forest-200 bg-white px-5 py-4 text-sm text-forest-800">
              <p className="font-semibold text-forest-950">Rough guide only (not your final price)</p>
              <p className="mt-1 text-forest-700">
                From roughly{' '}
                <span className="font-semibold text-forest-900">
                  {new Intl.NumberFormat(undefined, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(tripIllustrative.low)}
                </span>{' '}
                to{' '}
                <span className="font-semibold text-forest-900">
                  {new Intl.NumberFormat(undefined, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(tripIllustrative.high)}
                </span>
                . We’ll confirm exact pricing after you send this build.
              </p>
            </div>
          ) : null}

          {tripBuildMessage ? (
            <p
              className="mt-6 rounded-2xl border border-fairway-200 bg-fairway-50/70 px-4 py-3 text-sm text-forest-800"
              role="status"
            >
              {tripBuildMessage}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-3">
            <LuxuryButton
              disabled={tripBuildBusy}
              onClick={() => void handleSendTripBuildForPricing()}
              type="button"
              variant="primary"
            >
              {tripBuildBusy ? 'Sending…' : 'Save & send for pricing'}
            </LuxuryButton>
            <LuxuryButton
              disabled={tripBuildBusy}
              onClick={() => tripDraft && persistTripDraft({ ...tripDraft, updatedAt: new Date().toISOString() })}
              type="button"
              variant="outlineOnLight"
            >
              Save draft only
            </LuxuryButton>
          </div>
          </div>
        </details>
      ) : null}
      </div>
        </ClientPortalSection>

        <ClientPortalSection activeSection={activeClientSection} section="contact" showWhen={['messages', 'contact']}>
      <div className="space-y-8">
      <section className="rounded-[2rem] border border-forest-100 bg-white p-6 shadow-soft md:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">Golf Sol Ireland</p>
        <h2 className="font-display mt-2 text-2xl font-semibold text-forest-950 md:text-3xl">Contact our trip desk</h2>
        <p className="mt-2 max-w-2xl text-base text-forest-700">
          Call, WhatsApp, or email — we are on Ireland time and reply as soon as we can.
        </p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          <li className="rounded-2xl border border-forest-100 bg-offwhite/80 px-4 py-4">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Phone (Ireland)</p>
            <a className="mt-2 block text-lg font-semibold text-forest-950 underline decoration-fairway-500/50" href={`tel:${GSOL_BUSINESS.irishPhoneTel}`}>
              {GSOL_BUSINESS.irishPhoneDisplay}
            </a>
          </li>
          <li className="rounded-2xl border border-forest-100 bg-offwhite/80 px-4 py-4">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-700">WhatsApp</p>
            <a
              className="mt-2 block text-lg font-semibold text-forest-950 underline decoration-fairway-500/50"
              href={GSOL_BUSINESS.whatsappHref}
              rel="noopener noreferrer"
              target="_blank"
            >
              {GSOL_BUSINESS.whatsappDisplay}
            </a>
          </li>
          <li className="rounded-2xl border border-forest-100 bg-offwhite/80 px-4 py-4">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand-700">Email</p>
            <a className="mt-2 block text-lg font-semibold text-forest-950 underline decoration-fairway-500/50" href={`mailto:${GSOL_BUSINESS.email}`}>
              {GSOL_BUSINESS.email}
            </a>
          </li>
        </ul>
      </section>
      <section className="relative rounded-[2rem] border border-forest-100 bg-white p-6 shadow-soft md:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">Your details</p>
        <h2 className="font-display mt-2 text-3xl font-semibold text-forest-950 md:text-4xl">How we reach you</h2>

        {needsManualContactForm ? (
          <>
            <p className="mt-2 max-w-2xl text-base text-forest-600 md:text-lg">
              Add your name and phone once so we can reach you about pickups. Email stays as your login.
              {accountRef ? <> Your account number is below — only name and phone can be edited here.</> : null}
            </p>
            <form className="mt-6 max-w-xl space-y-4" noValidate onSubmit={(e) => void handlePortalOnboardingSubmit(e)}>
              <div>
                <label className={labelClass} htmlFor="portal-onboarding-name">
                  Name
                </label>
                <input
                  autoComplete="name"
                  className={inputClass}
                  id="portal-onboarding-name"
                  onChange={(e) => setOnboardingName(e.target.value)}
                  required
                  value={onboardingName}
                />
              </div>
              <div>
                <p className={labelClass} id="portal-onboarding-email">
                  Email
                </p>
                <LockedContactValue
                  kind="email"
                  tone="onLight"
                  value={profile?.email ?? session.user.email ?? ''}
                />
                <p className="mt-2 text-xs text-forest-600">Your login email stays locked. It cannot be edited here.</p>
              </div>
              <div>
                <label className={labelClass} htmlFor="portal-onboarding-phone">
                  Phone
                </label>
                <input
                  autoComplete="tel"
                  className={inputClass}
                  id="portal-onboarding-phone"
                  onChange={(e) => setOnboardingPhone(e.target.value)}
                  required
                  type="tel"
                  value={onboardingPhone}
                />
              </div>
              <div>
                <p className={labelClass}>Account number</p>
                {accountRef ? (
                  <>
                    <p className="mt-1 font-mono text-base font-semibold text-forest-950">{accountRef}</p>
                    <p className="mt-2 max-w-xl text-xs text-forest-600">
                      Same number as in “Your account” above. It cannot be changed here.
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-forest-700">
                    Assigned automatically when you save (e.g. GSI-…). Only name and phone can be edited.
                  </p>
                )}
              </div>
              {onboardingMessage ? (
                <p className="text-sm text-red-800" role="alert">
                  {onboardingMessage}
                </p>
              ) : null}
              <LuxuryButton disabled={onboardingStatus === 'saving'} type="submit" variant="primary">
                {onboardingStatus === 'saving' ? 'Saving…' : 'Save contact details'}
              </LuxuryButton>
            </form>
          </>
        ) : needsConfirmImportedContact ? (
          <>
            <p className="mt-2 max-w-2xl text-base text-forest-600 md:text-lg">
              We filled these from your website form. Confirm they’re right
              {accountRef ? ' — then you can message us.' : ', and we’ll assign your account number so you can message us.'}
              {accountRef ? <> Your account number is below (same as at the top of the page).</> : null}
            </p>
            <dl className="mt-5 grid gap-4 text-sm text-forest-800 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-semibold uppercase tracking-[0.12em] text-ge-gray500">Name</dt>
                <dd className="mt-1 font-medium text-forest-950">{profile?.full_name?.trim() || '—'}</dd>
              </div>
              <div>
                <dt className="text-sm font-semibold uppercase tracking-[0.12em] text-ge-gray500">Email</dt>
                <dd>
                  <LockedContactValue kind="email" tone="onLight" value={profile?.email ?? session.user.email ?? ''} />
                </dd>
              </div>
              <div>
                <dt className="text-sm font-semibold uppercase tracking-[0.12em] text-ge-gray500">Phone</dt>
                <dd>
                  <LockedContactValue kind="phone" tone="onLight" value={profile?.phone?.trim() || ''} />
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm font-semibold uppercase tracking-[0.12em] text-ge-gray500">Account number</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-forest-950">
                  {accountRef || 'Assigned when you confirm'}
                </dd>
                {accountRef ? (
                  <p className="mt-2 max-w-xl text-xs text-forest-600">
                    Same as “Your account” above — not editable here.
                  </p>
                ) : (
                  <p className="mt-2 max-w-xl text-xs text-forest-600">Assigned when you confirm (e.g. GSI-…).</p>
                )}
              </div>
            </dl>
            {onboardingMessage ? (
              <p className="mt-4 text-sm text-red-800" role="alert">
                {onboardingMessage}
              </p>
            ) : null}
            <div className="mt-6">
              <LuxuryButton
                disabled={onboardingStatus === 'saving'}
                onClick={() => void handleConfirmImportedContact()}
                type="button"
                variant="primary"
              >
                {onboardingStatus === 'saving' ? 'Saving…' : 'Confirm on my account'}
              </LuxuryButton>
            </div>
          </>
        ) : (
          <dl className="mt-5 grid gap-4 text-sm text-forest-800 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-semibold uppercase tracking-[0.12em] text-ge-gray500">Name</dt>
              <dd className="mt-1 font-medium text-forest-950">{clientDisplayFullName || '—'}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold uppercase tracking-[0.12em] text-ge-gray500">Email</dt>
              <dd>
                <LockedContactValue kind="email" tone="onLight" value={profile?.email ?? session.user.email ?? ''} />
              </dd>
            </div>
            <div>
              <dt className="text-sm font-semibold uppercase tracking-[0.12em] text-ge-gray500">Phone</dt>
              <dd>
                {clientDisplayPhone ? (
                  <LockedContactValue kind="phone" tone="onLight" value={clientDisplayPhone} />
                ) : (
                  <span className="mt-1 block font-medium text-forest-950">—</span>
                )}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm font-semibold uppercase tracking-[0.12em] text-ge-gray500">Account number</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-forest-950">{accountRef || '— pending'}</dd>
              {!accountRef ? (
                <p className="mt-2 max-w-xl text-xs text-forest-600">
                  We’ll add your account number once your trip is on file.
                </p>
              ) : null}
            </div>
          </dl>
        )}
      </section>
      </div>
        </ClientPortalSection>

        <ClientPortalSection activeSection={activeClientSection} section="messages" showWhen={['messages', 'contact']}>
      <div className="space-y-8">
        <PortalExtraTransferRequestPanel
          accessToken={session.access_token}
          context={resolveExtraTransferBookingContext(enquiries, profile?.account_reference_id)}
          firstName={greetingFirst}
        />
      <section className="relative rounded-[2rem] border border-forest-100 bg-white p-6 shadow-soft md:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">Messages</p>
              <h2 className="font-display mt-2 text-xl font-semibold text-forest-950 md:text-2xl">Ask Golf Sol Ireland</h2>
              <p className="mt-1 max-w-2xl text-sm text-forest-600">
                Message us about transfers, golf courses, or hotels — we reply in the same thread.
              </p>
            </div>
            <button
              aria-expanded={teamMessagingOpen}
              className={cx(
                'group relative inline-flex shrink-0 items-center gap-2.5 overflow-hidden rounded-full border border-fairway-600/40',
                'ge-on-dark bg-gradient-to-r from-forest-950 via-[#0c3d2c] to-forest-950 px-6 py-3.5 text-sm font-semibold text-white',
                'shadow-[0_10px_36px_rgba(16,185,129,0.28)] ring-1 ring-white/15 transition duration-300',
                'hover:-translate-y-0.5 hover:border-brand-400/50 hover:shadow-[0_14px_44px_rgba(16,185,129,0.38)]',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white'
              )}
              onClick={() => setTeamMessagingOpen((o) => !o)}
              type="button"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,transparent_0%,rgba(255,255,255,0.12)_45%,transparent_90%)] opacity-0 transition group-hover:translate-x-full group-hover:opacity-100 group-hover:duration-700"
              />
              <MessageCircle className="relative h-4 w-4 shrink-0 text-white" strokeWidth={2.25} aria-hidden />
              <span className="relative">{teamMessagingOpen ? 'Hide messages' : 'Write a message'}</span>
              <ChevronDown
                aria-hidden
                className={cx(
                  'relative h-4 w-4 shrink-0 text-emerald-100/90 transition-transform duration-300',
                  teamMessagingOpen ? 'rotate-180' : 'rotate-0'
                )}
              />
            </button>
          </div>
          {teamMessagingOpen ? (
            <div className="mt-6 scroll-mt-28 border-t border-forest-100 pt-6" id="portal-interest" tabIndex={-1}>
              <div className="mt-4 flex flex-wrap gap-3">
                <LuxuryButton onClick={() => openInterestModal('transfers')} type="button" variant="secondary">
                  <PortalInterestCategoryGlyph category="transfers" size="sm" />
                  Transfers
                </LuxuryButton>
                <LuxuryButton onClick={() => openInterestModal('golf_courses')} type="button" variant="secondary">
                  <PortalInterestCategoryGlyph category="golf_courses" size="sm" />
                  Golf courses
                </LuxuryButton>
                <LuxuryButton onClick={() => openInterestModal('hotels')} type="button" variant="secondary">
                  <PortalInterestCategoryGlyph category="hotels" size="sm" />
                  Hotels
                </LuxuryButton>
              </div>
              {interestTicketsError ? (
                <p className="mt-3 text-sm text-brand-900" role="alert">
                  {interestTicketsError}
                </p>
              ) : null}
              {interestTickets.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {interestTickets.map((t) => (
                    <li key={t.id}>
                      <button
                        className="flex w-full items-start gap-3 rounded-xl border border-forest-100 bg-offwhite/80 px-4 py-3 text-left text-sm text-forest-800 transition-colors hover:border-fairway-300 hover:bg-white"
                        onClick={() => {
                          setInterestThreadTicketId(t.id)
                          setInterestFollowUp('')
                          setInterestFollowUpError(null)
                        }}
                        type="button"
                      >
                        <PortalInterestCategoryGlyph category={t.category} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="font-semibold text-forest-950">{PORTAL_INTEREST_LABELS[t.category]}</span>
                          <span className="ml-2 text-xs text-ge-gray500">
                            {t.status} ·{' '}
                            {new Date(t.created_at).toLocaleString(undefined, {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                          <span className="mt-1 block text-xs text-fairway-700">Open conversation</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-forest-600">No messages yet — use the buttons above to start one.</p>
              )}
            </div>
          ) : null}
        </section>
      </div>
        </ClientPortalSection>

        {interestThreadTicketId && selectedInterestThread ? (
          <FocusTrapDialog
            active
            className="fixed inset-0 z-[var(--z-modal,90)] flex items-end justify-center bg-[rgba(4,20,12,0.62)] p-0 pt-[calc(var(--ge-fixed-header-h,6rem)+0.5rem)] sm:items-center sm:p-4 sm:pt-4"
            labelledBy="interest-thread-title"
            onClose={closeInterestThread}
          >
            <div className="gsol-modal-panel relative max-h-full w-full max-w-lg overflow-y-auto rounded-t-[1.5rem] border border-forest-200 bg-[#ffffff] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl sm:max-h-[min(92dvh,640px)] sm:rounded-[1.5rem] sm:pb-8 md:p-8">
              <button
                className="absolute right-4 top-4 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide text-forest-600 transition-colors hover:bg-forest-100 hover:text-forest-900"
                onClick={closeInterestThread}
                type="button"
              >
                Close
              </button>
              <div className="flex items-start gap-3 pr-16">
                <PortalInterestCategoryGlyph category={selectedInterestThread.category} size="md" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-lg font-semibold text-forest-950 md:text-xl" id="interest-thread-title">
                    {PORTAL_INTEREST_LABELS[selectedInterestThread.category]}
                  </h3>
                  <p className="mt-1 text-xs text-ge-gray500">
                    {selectedInterestThread.status} ·{' '}
                    {new Date(selectedInterestThread.created_at).toLocaleString(undefined, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                </div>
              </div>
              {interestThreadLoading ? (
                <p className="mt-4 text-sm text-forest-600">Loading messages…</p>
              ) : (
                <>
                  <div className="mt-5 flex items-center gap-2 border-b border-forest-100 pb-2">
                    <PortalInterestCategoryGlyph category={selectedInterestThread.category} size="sm" />
                    <span className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-forest-600">
                      Linked request messages
                    </span>
                  </div>
                  <ul className="mt-3 max-h-56 space-y-3 overflow-y-auto text-sm">
                    {interestThreadMessages.map((m) => (
                      <li
                        className={`rounded-xl border px-3 py-2 ${
                          m.author_kind === 'admin' ? 'border-fairway-200 bg-fairway-50/60' : 'border-forest-100 bg-offwhite/90'
                        }`}
                        key={m.id}
                      >
                        {m.author_kind === 'admin' ? (
                          <div className="flex min-h-[1.5rem] items-center">
                            <img
                              alt="Golf Sol Ireland"
                              className="h-6 w-auto max-w-[7rem] object-contain object-left"
                              src={GOLFSOL_BRAND_LOGO.svg}
                            />
                          </div>
                        ) : (
                          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-forest-600">
                            <UserRound aria-hidden className="h-3.5 w-3.5 shrink-0 text-ge-gray500" />
                            You
                          </p>
                        )}
                        <p className="mt-1 whitespace-pre-wrap text-forest-900">{m.body}</p>
                      </li>
                    ))}
                  </ul>
                  <label className={`${labelClass} mt-5`} htmlFor="interest-follow-up">
                    Your reply
                  </label>
                  <textarea
                    className={cx(textareaClass, 'mt-1')}
                    id="interest-follow-up"
                    onChange={(e) => {
                      setInterestFollowUp(e.target.value)
                      setInterestFollowUpError(null)
                    }}
                    placeholder="Add a follow-up message…"
                    value={interestFollowUp}
                  />
                  {interestFollowUpError ? (
                    <p className="mt-2 text-sm text-red-800" role="alert">
                      {interestFollowUpError}
                    </p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap gap-3">
                    <LuxuryButton
                      disabled={interestFollowUpBusy}
                      onClick={() => void submitInterestFollowUp()}
                      type="button"
                      variant="primary"
                    >
                      {interestFollowUpBusy ? 'Sending…' : 'Send message'}
                    </LuxuryButton>
                    <LuxuryButton disabled={interestFollowUpBusy} onClick={closeInterestThread} type="button" variant="outlineOnLight">
                      Done
                    </LuxuryButton>
                  </div>
                </>
              )}
            </div>
          </FocusTrapDialog>
        ) : null}

        {transferServiceCardModel ? (
          <FocusTrapDialog
            active
            className="fixed inset-0 z-[var(--z-modal,90)] flex items-end justify-center bg-[rgba(4,20,12,0.62)] p-0 pt-[calc(var(--ge-fixed-header-h,6rem)+0.5rem)] sm:items-center sm:p-4 sm:pt-4"
            labelledBy="transfer-service-card-title"
            onClose={() => setTransferServiceCardBookingId(null)}
          >
            <div
              className="gsol-modal-panel relative max-h-full w-full max-w-lg overflow-y-auto rounded-t-[1.5rem] border border-forest-200 bg-[#ffffff] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl sm:max-h-[min(92dvh,720px)] sm:rounded-[1.5rem] sm:pb-8 md:p-8"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="absolute right-4 top-4 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide text-forest-600 transition-colors hover:bg-forest-100 hover:text-forest-900"
                onClick={() => setTransferServiceCardBookingId(null)}
                type="button"
              >
                Close
              </button>
              <h2 className="sr-only" id="transfer-service-card-title">
                Transfer details
              </h2>
              <PortalTransferServiceCard transfer={transferServiceCardModel} />
            </div>
          </FocusTrapDialog>
        ) : null}

        {interestModalCategory ? (
          <FocusTrapDialog
            active
            className="fixed inset-0 z-[var(--z-modal,90)] flex items-end justify-center bg-[rgba(4,20,12,0.62)] p-0 pt-[calc(var(--ge-fixed-header-h,6rem)+0.5rem)] sm:items-center sm:p-4 sm:pt-4"
            labelledBy="interest-ticket-title"
            onClose={closeInterestModal}
          >
            <div className="gsol-modal-panel relative max-h-full w-full max-w-lg overflow-y-auto rounded-t-[1.5rem] border border-forest-200 bg-[#ffffff] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl sm:max-h-[min(92dvh,640px)] sm:rounded-[1.5rem] sm:pb-8 md:p-8">
              <button
                className="absolute right-4 top-4 z-10 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide text-forest-600 transition-colors hover:bg-forest-100 hover:text-forest-900"
                onClick={closeInterestModal}
                type="button"
              >
                Close
              </button>
              <h3 className="font-display pr-16 text-lg font-semibold text-forest-950 md:text-xl" id="interest-ticket-title">
                {PORTAL_INTEREST_LABELS[interestModalCategory]}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-forest-600">
                Optional note — dates, party size, or anything we should know. We reply under Messages.
              </p>
              <label className={`${labelClass} mt-5`} htmlFor="interest-ticket-body">
                Message
              </label>
              <textarea
                className={cx(textareaClass, 'mt-1')}
                id="interest-ticket-body"
                onChange={(e) => setInterestDraftBody(e.target.value)}
                placeholder="Dates, party size, or anything we should know…"
                rows={5}
                value={interestDraftBody}
              />
              {interestSubmitError ? (
                <p className="mt-2 text-sm text-red-800" role="alert">
                  {interestSubmitError}
                </p>
              ) : null}
              <div className="mt-5 flex flex-wrap gap-3">
                <LuxuryButton disabled={interestSubmitBusy} onClick={() => void submitInterestTicket()} type="button" variant="primary">
                  {interestSubmitBusy ? 'Sending…' : 'Send to Golf Sol Ireland'}
                </LuxuryButton>
                <LuxuryButton disabled={interestSubmitBusy} onClick={closeInterestModal} type="button" variant="outlineOnLight">
                  Cancel
                </LuxuryButton>
              </div>
            </div>
          </FocusTrapDialog>
        ) : null}

        <ClientPortalSection activeSection={activeClientSection} section="documents">
        <div className="min-w-0 max-w-full space-y-8 overflow-x-hidden">
          <section className="rounded-[1.75rem] border border-forest-100 bg-white px-5 py-6 shadow-soft sm:px-7 sm:py-7">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-600">Documents</p>
            <h2 className="font-display mt-2 text-2xl font-semibold text-forest-950 sm:text-3xl">
              Quotes &amp; letters from us
            </h2>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-forest-600 md:text-lg">
              Every PDF Golf Sol Ireland sends you — quotes, letters, terms, and receipts — opens here. Tap a file on the
              left, then read, download, or print.
            </p>
            <ol className="mt-5 grid gap-3 sm:grid-cols-3">
              <li className="rounded-2xl border border-forest-100 bg-offwhite/80 px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-700">1</p>
                <p className="mt-1 text-sm font-semibold text-forest-950">Pick a file</p>
                <p className="mt-0.5 text-sm text-forest-600">From the list below</p>
              </li>
              <li className="rounded-2xl border border-forest-100 bg-offwhite/80 px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-700">2</p>
                <p className="mt-1 text-sm font-semibold text-forest-950">Read the preview</p>
                <p className="mt-0.5 text-sm text-forest-600">Opens on the right</p>
              </li>
              <li className="rounded-2xl border border-forest-100 bg-offwhite/80 px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-brand-700">3</p>
                <p className="mt-1 text-sm font-semibold text-forest-950">Download or print</p>
                <p className="mt-0.5 text-sm text-forest-600">Keep a copy for your trip</p>
              </li>
            </ol>
          </section>

          {showProposalsPortal ? (
            <section>
              <PortalClientProposalsPdfViewer
                documentAccess={documentAccess}
                loadProposalPdf={loadProposalPdfBlob}
                loadTransferPortalPdf={loadTransferPortalPdfBlob}
                profilePortalPdfEnabled={profile?.portal_pdf_library_enabled === true}
                proposals={proposals}
                proposalsError={proposalsError}
                showFormalProposalsList={showFormalProposalsList}
                showPdfLibraryOnDashboard={showPdfLibraryOnDashboard}
                transferPortalDocuments={transferPortalDocuments}
              />

            {!showFormalProposalsList &&
            profile?.portal_proposals_enabled !== true &&
            profile?.portal_pdf_library_enabled === true &&
            transferPortalDocuments.length === 0 ? (
                <div className="rounded-[2rem] border border-forest-100 bg-offwhite/90 px-6 py-8 text-sm text-forest-700 md:px-10">
                  <p className="font-semibold text-forest-900">Waiting for files</p>
                  <p className="mt-2 max-w-2xl">
                    When we email you a quote or letter PDF, it will appear in the list above automatically.
                  </p>
                </div>
              ) : null}
            </section>
          ) : (
            <section className="relative overflow-hidden rounded-[2rem] border border-forest-100/90 bg-gradient-to-br from-offwhite via-white to-[#eef6f0] px-6 py-9 text-sm text-forest-700 shadow-soft md:px-10 md:py-10">
              <div className="relative">
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-600">Nothing here yet</p>
                <h3 className="font-display mt-3 text-xl font-semibold tracking-tight text-forest-950 md:text-2xl">
                  Your document folder is empty
                </h3>
                <p className="mt-3 max-w-2xl leading-relaxed">
                  When Golf Sol Ireland emails you a quote, letter, or receipt PDF, it will show up here so you can open it
                  again anytime — no need to dig through your inbox.
                </p>
              </div>
            </section>
          )}
        </div>
        </ClientPortalSection>
      </ClientPortalShell>
      <HowToPayModal
        onClose={() => setHowToPayTarget(null)}
        open={Boolean(howToPayTarget)}
        target={howToPayTarget}
      />
    </DashboardLayout>
  )
}
