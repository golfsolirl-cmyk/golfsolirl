/**
 * Local-only signed-in client dashboard fixture for screenshots / visual QA.
 * Active only when `import.meta.env.DEV` and path `/dev/client-dashboard-fixture`.
 * Never used in production builds (Vite strips DEV gates; route is not registered).
 */
import type { Session, User } from '@supabase/supabase-js'
import type { Profile } from '../providers/auth-state'
import type { PortalDashboardBootstrapPayload } from '../lib/portal-dashboard-bootstrap'
import type { PriceOfferAcceptCardOffer } from '../lib/price-offer'
import type { ClientPortalSectionId } from '../components/client-sidebar'
import { writePortalBootstrapCache } from '../lib/portal-dashboard-bootstrap'

export const CLIENT_DASHBOARD_DEV_FIXTURE_PATH = '/dev/client-dashboard-fixture'
export const CLIENT_DASHBOARD_DEV_FIXTURE_USER_ID = '00000000-dev0-fixture-client-000000000001'
export const CLIENT_DASHBOARD_DEV_FIXTURE_TOKEN = 'dev-fixture-access-token'

const FIXTURE_EMAIL = 'fixture.customer@golfsolirl.test'
const FIXTURE_REF = 'GSOL-FIX-9X42'
const NOW = '2026-11-28T10:00:00.000Z'
const TRAVEL_START = '2026-12-12'

export function isClientDashboardDevFixtureActive(): boolean {
  if (!import.meta.env.DEV) return false
  if (typeof window === 'undefined') return false
  try {
    const path = window.location.pathname.replace(/\/+$/, '') || '/'
    return path === CLIENT_DASHBOARD_DEV_FIXTURE_PATH
  } catch {
    return false
  }
}

export function readClientDashboardDevFixtureSection(): ClientPortalSectionId | null {
  if (!isClientDashboardDevFixtureActive()) return null
  const raw = new URLSearchParams(window.location.search).get('gsol_section')?.trim()
  const allowed: readonly ClientPortalSectionId[] = [
    'home',
    'trip',
    'transfers',
    'payments',
    'messages',
    'contact',
    'documents',
    'pass',
    'perks'
  ]
  if (raw && (allowed as readonly string[]).includes(raw)) {
    return raw as ClientPortalSectionId
  }
  return 'home'
}

function fixtureUser(): User {
  return {
    id: CLIENT_DASHBOARD_DEV_FIXTURE_USER_ID,
    app_metadata: {},
    user_metadata: { full_name: 'Aoife Murphy', phone: '+353868515000' },
    aud: 'authenticated',
    created_at: NOW,
    email: FIXTURE_EMAIL,
    role: 'authenticated',
    updated_at: NOW
  } as User
}

export function createClientDashboardDevFixtureSession(): Session {
  const user = fixtureUser()
  return {
    access_token: CLIENT_DASHBOARD_DEV_FIXTURE_TOKEN,
    refresh_token: 'dev-fixture-refresh-token',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
    user
  }
}

export function createClientDashboardDevFixtureProfile(): Profile {
  return {
    id: CLIENT_DASHBOARD_DEV_FIXTURE_USER_ID,
    email: FIXTURE_EMAIL,
    full_name: 'Aoife Murphy',
    phone: '+353 86 851 5000',
    phone_e164: '+353868515000',
    role: 'client',
    account_reference_id: FIXTURE_REF,
    portal_proposals_enabled: true,
    portal_pdf_library_enabled: true,
    portal_club_concierge_enabled: false,
    portal_contact_completed_at: NOW,
    portal_enquiry_autofill_disabled: false,
    created_at: NOW,
    updated_at: NOW
  }
}

export function createClientDashboardDevFixturePriceOffers(): PriceOfferAcceptCardOffer[] {
  return [
    {
      id: 'offer-priced-1',
      kind: 'desk_quote',
      title: 'Costa del Sol package — 4 nights / 3 rounds',
      summary: 'Airport transfers, hotel nights, and three rounds as priced by the desk.',
      amount_eur: 2140,
      status: 'priced',
      customer_accepted_at: null,
      paid_at: null,
      refunded_at: null,
      cancelled_at: null,
      receipt_number: null,
      refund_receipt_number: null,
      payment_reference: `${FIXTURE_REF}-PKG`,
      price_sent_at: '2026-11-27T14:00:00.000Z',
      accepted_amount_eur: null
    },
    {
      id: 'offer-refunded-1',
      kind: 'extra_transfer',
      title: 'Extra hotel → course run (cancelled trip add-on)',
      summary: 'This add-on was paid then refunded after plans changed.',
      amount_eur: 95,
      status: 'refunded',
      customer_accepted_at: '2026-11-20T11:00:00.000Z',
      paid_at: '2026-11-20T16:00:00.000Z',
      refunded_at: '2026-11-25T09:30:00.000Z',
      cancelled_at: null,
      receipt_number: 'RCPT-FIX-001',
      refund_receipt_number: 'REF-FIX-001',
      payment_reference: `${FIXTURE_REF}-XT`,
      price_sent_at: '2026-11-19T10:00:00.000Z',
      accepted_amount_eur: 95
    },
    {
      id: 'offer-cancelled-1',
      kind: 'transfer_booking',
      title: 'Málaga Airport → hotel (unpaid)',
      summary: 'Price accepted but payment window expired.',
      amount_eur: 180,
      status: 'cancelled_unpaid',
      customer_accepted_at: '2026-11-18T12:00:00.000Z',
      paid_at: null,
      refunded_at: null,
      cancelled_at: '2026-11-21T12:00:00.000Z',
      receipt_number: null,
      refund_receipt_number: null,
      payment_reference: `${FIXTURE_REF}-AGP`,
      price_sent_at: '2026-11-17T09:00:00.000Z',
      accepted_amount_eur: 180
    }
  ]
}

/** Booking payment states for contrast / layout QA (`?gsol_booking_state=`). */
export type ClientDashboardDevFixtureBookingState =
  | 'enquiry'
  | 'quoted'
  | 'deposit'
  | 'paid'
  | 'with_transfers'

export function readClientDashboardDevFixtureBookingState(): ClientDashboardDevFixtureBookingState {
  if (!isClientDashboardDevFixtureActive()) return 'quoted'
  const raw = new URLSearchParams(window.location.search).get('gsol_booking_state')?.trim()
  const allowed: readonly ClientDashboardDevFixtureBookingState[] = [
    'enquiry',
    'quoted',
    'deposit',
    'paid',
    'with_transfers'
  ]
  if (raw && (allowed as readonly string[]).includes(raw)) {
    return raw as ClientDashboardDevFixtureBookingState
  }
  return 'quoted'
}

export function createClientDashboardDevFixtureBootstrap(): PortalDashboardBootstrapPayload {
  const userId = CLIENT_DASHBOARD_DEV_FIXTURE_USER_ID
  const enquiryId = 'enq-dev-fixture-1'
  const ticketId = 'ticket-dev-fixture-transfers'
  const bookingState = readClientDashboardDevFixtureBookingState()

  const paymentByState: Record<
    ClientDashboardDevFixtureBookingState,
    { amount_due_eur: number | null; deposit_eur: number | null; amount_received_eur: number; payment_status: string }
  > = {
    enquiry: { amount_due_eur: null, deposit_eur: null, amount_received_eur: 0, payment_status: 'unpaid' },
    quoted: { amount_due_eur: 2140, deposit_eur: 642, amount_received_eur: 0, payment_status: 'unpaid' },
    deposit: { amount_due_eur: 2140, deposit_eur: 642, amount_received_eur: 642, payment_status: 'deposit' },
    paid: { amount_due_eur: 2140, deposit_eur: 642, amount_received_eur: 2140, payment_status: 'paid' },
    with_transfers: { amount_due_eur: 2140, deposit_eur: 642, amount_received_eur: 0, payment_status: 'unpaid' }
  }
  const pay = paymentByState[bookingState]

  return {
    fetchedAt: NOW,
    userId,
    profile: createClientDashboardDevFixtureProfile() as unknown as Record<string, unknown>,
    proposals: [],
    proposalsError: null,
    packageBuilds: [],
    documentAccess: { terms: true, welcome: true },
    enquiries: [
      {
        id: enquiryId,
        reference_id: FIXTURE_REF,
        created_at: '2026-11-15T16:20:00.000Z',
        email: FIXTURE_EMAIL,
        full_name: 'Aoife Murphy',
        amount_due_eur: pay.amount_due_eur,
        deposit_eur: pay.deposit_eur,
        amount_received_eur: pay.amount_received_eur,
        payment_reference: `${FIXTURE_REF}-PKG`,
        payment_status: pay.payment_status,
        form_payload: {
          form: 'itinerary_builder',
          fields: {
            _itineraryBuilder: 'yes',
            Topic: 'Itinerary Builder',
            Nights: '4',
            Rounds: '3',
            Courses: 'Los Naranjos Golf Club, La Cala Golf Resort, Real Club Las Brisas',
            'Hotel preference': 'Hotel Riu Costa del Sol',
            'Travel start date': TRAVEL_START,
            'Tee window': 'Morning',
            'Meet & Greet': 'Yes',
            'Airport–hotel transfer': 'Yes',
            'Course transfers': 'Yes',
            'Return to airport': 'Yes',
            'Rest days': 'No',
            'Day 1': 'Arrive Málaga · private transfer to hotel · settle in',
            'Day 2': 'Morning tee · Los Naranjos Golf Club · evening at the hotel',
            'Day 3': 'La Cala Golf Resort · afternoon free · dinner nearby',
            'Day 4': 'Real Club Las Brisas · evening at hotel',
            'Day 5': 'Private transfer to AGP · depart',
            'Flight number': 'EI 582',
            'Departure airport': 'Dublin (DUB)'
          }
        }
      }
    ],
    transferBookings: [
      {
        id: 'tb-cancelled-1',
        pickup_label: 'Málaga Airport (AGP)',
        dropoff_label: 'Hotel Riu Costa del Sol',
        pickup_lat: 36.6752,
        pickup_lng: -4.4991,
        dropoff_lat: 36.635572,
        dropoff_lng: -4.486727,
        status: 'cancelled',
        cancel_reason: 'unpaid_timeout',
        payment_status: 'unpaid',
        payment_attempt: 1,
        admin_price_eur: 180,
        deposit_percent: 30,
        enquiry_reference_id: FIXTURE_REF,
        scheduled_at: `${TRAVEL_START}T14:30:00.000Z`,
        approx_drive_minutes: 25,
        passengers: 4,
        vehicle_label: 'Mercedes V-Class',
        created_at: '2026-11-17T09:00:00.000Z',
        updated_at: '2026-11-21T12:00:00.000Z'
      },
      {
        id: 'tb-arrival-paid-1',
        pickup_label: 'Málaga Airport (AGP)',
        dropoff_label: 'Hotel Riu Costa del Sol',
        pickup_lat: 36.6752,
        pickup_lng: -4.4991,
        dropoff_lat: 36.635572,
        dropoff_lng: -4.486727,
        status: 'allocated',
        cancel_reason: null,
        payment_status: 'paid',
        payment_attempt: 1,
        admin_price_eur: 195,
        deposit_percent: 30,
        enquiry_reference_id: FIXTURE_REF,
        scheduled_at: `${TRAVEL_START}T15:45:00.000Z`,
        inbound_flight_number: 'EI 582',
        client_timing_note: '',
        approx_drive_minutes: 25,
        passengers: 4,
        vehicle_label: 'Mercedes V-Class',
        golf_bags: 4,
        driver_pass_token: 'a1b2c3d4e5f60718293a4b5c6d7e8f901122334455667788',
        // Server would only attach this when paid in full + assigned.
        driver_contact: { name: 'Carlos Ruiz', phone: '+34600111222' },
        created_at: '2026-11-20T09:00:00.000Z',
        updated_at: '2026-11-26T09:00:00.000Z'
      },
      {
        id: 'tb-priced-unpaid-1',
        pickup_label: 'Hotel Riu Costa del Sol',
        dropoff_label: 'Los Naranjos Golf Club',
        pickup_lat: 36.635572,
        pickup_lng: -4.486727,
        dropoff_lat: 36.5098,
        dropoff_lng: -4.9803,
        status: 'pending',
        cancel_reason: null,
        payment_status: 'unpaid',
        payment_attempt: 1,
        admin_price_eur: 75,
        deposit_percent: 100,
        enquiry_reference_id: FIXTURE_REF,
        scheduled_at: '2026-12-13T07:30:00.000Z',
        inbound_flight_number: '',
        approx_drive_minutes: 42,
        passengers: 4,
        vehicle_label: 'Private minibus',
        driver_contact: null,
        created_at: '2026-11-22T09:00:00.000Z',
        updated_at: '2026-11-22T09:00:00.000Z'
      },
      {
        id: 'tb-confirmed-deposit-1',
        pickup_label: 'Hotel Riu Costa del Sol',
        dropoff_label: 'La Cala Golf Resort',
        pickup_lat: 36.635572,
        pickup_lng: -4.486727,
        dropoff_lat: 36.5038,
        dropoff_lng: -4.7134,
        status: 'driver_accepted',
        cancel_reason: null,
        payment_status: 'deposit',
        payment_attempt: 1,
        admin_price_eur: 82,
        deposit_percent: 30,
        enquiry_reference_id: FIXTURE_REF,
        scheduled_at: '2026-12-14T08:00:00.000Z',
        inbound_flight_number: '',
        approx_drive_minutes: 38,
        passengers: 4,
        vehicle_label: 'Mercedes V-Class',
        // Deposit + assigned — contact must stay hidden until paid in full.
        driver_contact: null,
        driver_pass_token: 'b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aa',
        created_at: '2026-11-23T09:00:00.000Z',
        updated_at: '2026-11-27T09:00:00.000Z'
      },
      {
        id: 'tb-return-agp-1',
        pickup_label: 'Hotel Riu Costa del Sol',
        dropoff_label: 'Málaga Airport (AGP)',
        pickup_lat: 36.635572,
        pickup_lng: -4.486727,
        dropoff_lat: 36.6752,
        dropoff_lng: -4.4991,
        status: 'pending',
        cancel_reason: null,
        payment_status: 'unpaid',
        payment_attempt: 1,
        admin_price_eur: null,
        deposit_percent: null,
        enquiry_reference_id: FIXTURE_REF,
        scheduled_at: '2026-12-16T10:00:00.000Z',
        approx_drive_minutes: 25,
        passengers: 4,
        vehicle_label: null,
        driver_contact: null,
        created_at: '2026-11-22T09:05:00.000Z',
        updated_at: '2026-11-22T09:05:00.000Z'
      }
    ],
    transferPortalDocuments: [
      {
        id: 'tpd-vat-quote-1',
        transfer_booking_id: 'tb-arrival-paid-1',
        document_kind: 'vat_quote',
        title: 'Transfer quote & VAT summary',
        storage_path: 'fixture:/pdf-samples/3-transfer-portal-paper-trail/transfer-vat-quote.pdf',
        created_at: '2026-08-12T14:00:00.000Z',
        source_label: 'Arrival transfer'
      },
      {
        id: 'tpd-form-snap-1',
        transfer_booking_id: 'tb-arrival-paid-1',
        document_kind: 'form_submission',
        title: 'Your original request (snapshot)',
        storage_path: 'fixture:/pdf-samples/3-transfer-portal-paper-trail/original-request-snapshot.pdf',
        created_at: '2026-08-12T14:00:00.000Z',
        source_label: 'Arrival transfer'
      },
      {
        id: 'tpd-terms-1',
        transfer_booking_id: 'tb-arrival-paid-1',
        document_kind: 'terms_summary',
        title: 'Terms & conditions (summary)',
        storage_path: 'fixture:/pdf-samples/3-transfer-portal-paper-trail/terms-summary.pdf',
        created_at: '2026-08-12T14:00:00.000Z',
        source_label: 'Arrival transfer'
      },
      {
        id: 'tpd-deposit-1',
        transfer_booking_id: 'tb-confirmed-deposit-1',
        document_kind: 'deposit_receipt',
        title: 'Deposit invoice',
        storage_path: 'fixture:/pdf-samples/3-transfer-portal-paper-trail/deposit-receipt.pdf',
        created_at: '2026-11-27T10:00:00.000Z',
        source_label: 'Hotel → La Cala'
      },
      {
        id: 'tpd-paid-1',
        transfer_booking_id: 'tb-arrival-paid-1',
        document_kind: 'payment_confirmation',
        title: 'Paid in full invoice',
        storage_path: 'fixture:/pdf-samples/3-transfer-portal-paper-trail/paid-in-full-confirmation.pdf',
        created_at: '2026-11-26T11:00:00.000Z',
        source_label: 'Arrival transfer'
      }
    ],
    interestTickets: [
      {
        id: ticketId,
        owner_id: userId,
        category: 'transfers',
        status: 'open',
        created_at: '2026-11-24T11:15:00.000Z',
        updated_at: '2026-11-24T15:40:00.000Z',
        client_last_read_at: null,
        admin_quote_eur: null
      },
      {
        id: 'ticket-dev-fixture-golf',
        owner_id: userId,
        category: 'golf_courses',
        status: 'open',
        created_at: '2026-11-25T09:00:00.000Z',
        updated_at: '2026-11-25T09:00:00.000Z',
        client_last_read_at: '2026-11-25T09:00:00.000Z',
        admin_quote_eur: null
      }
    ],
    interestTicketsError: null,
    interestTicketLatestAdminAt: {
      [ticketId]: '2026-11-24T15:40:00.000Z'
    }
  }
}

/** Seed sessionStorage so the dashboard can paint fixture content immediately. */
export function seedClientDashboardDevFixtureCache(): void {
  if (!isClientDashboardDevFixtureActive()) return
  writePortalBootstrapCache(createClientDashboardDevFixtureBootstrap())
  try {
    // Suppress the marketing “preferred first name” prompt during local fixture QA.
    window.localStorage.setItem('gsol-preferred-first-name-v1', 'Aoife')
    window.localStorage.setItem(
      'gsol-preferred-first-name-skip-v1',
      JSON.stringify({ skippedAt: new Date().toISOString() })
    )
  } catch {
    /* private mode */
  }
}
