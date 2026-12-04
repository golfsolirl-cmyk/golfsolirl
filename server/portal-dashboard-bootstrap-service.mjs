import { createClient } from '@supabase/supabase-js'
import { postgrestEq } from '../shared/postgrest-filter.mjs'

/**
 * Single parallel fetch of everything the client trip desk needs on first paint.
 * Auth: Bearer JWT. Data: service role scoped to the signed-in user (email / account ref / user id).
 *
 * @param {NodeJS.ProcessEnv} env
 * @param {{ authHeader?: string }} meta
 */
export const handlePortalDashboardBootstrap = async (env = process.env, meta = {}) => {
  const raw = typeof meta.authHeader === 'string' ? meta.authHeader.trim() : ''
  const token = raw.toLowerCase().startsWith('bearer ') ? raw.slice(7).trim() : ''

  if (!token) {
    const err = new Error('Sign in required.')
    err.statusCode = 401
    throw err
  }

  const url = env.SUPABASE_URL?.trim()
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !serviceKey) {
    const err = new Error('Server is not configured for the trip desk.')
    err.statusCode = 500
    throw err
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  })

  const { data: userData, error: userErr } = await admin.auth.getUser(token)
  if (userErr || !userData?.user?.id) {
    const err = new Error(userErr?.message ?? 'Invalid or expired session.')
    err.statusCode = 401
    throw err
  }

  const user = userData.user
  const userId = user.id
  const loginEmail = typeof user.email === 'string' ? user.email.trim() : ''

  const { data: profile, error: profileErr } = await admin.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (profileErr) {
    const err = new Error(profileErr.message)
    err.statusCode = 500
    throw err
  }

  const profileEmailRaw = typeof profile?.email === 'string' ? profile.email.trim() : ''
  // profiles.email is not a capability. A mismatched value must not widen the service-role read.
  const profileEmail =
    loginEmail && profileEmailRaw.toLowerCase() === loginEmail.toLowerCase() ? profileEmailRaw : loginEmail
  const accountRef =
    typeof profile?.account_reference_id === 'string' ? profile.account_reference_id.trim() : ''

  const enquiryOr = []
  if (profileEmail) {
    enquiryOr.push(postgrestEq('email', profileEmail))
    const lower = profileEmail.toLowerCase()
    if (lower !== profileEmail) {
      enquiryOr.push(postgrestEq('email', lower))
    }
  }
  if (accountRef) {
    enquiryOr.push(postgrestEq('reference_id', accountRef))
  }

  const enquiryPromise =
    enquiryOr.length > 0
      ? admin
          .from('enquiries')
          .select(
            'id, reference_id, created_at, form_payload, email, full_name, amount_due_eur, deposit_eur, amount_received_eur, payment_reference, payment_status'
          )
          .or(enquiryOr.join(','))
          .order('created_at', { ascending: false })
          .limit(80)
      : Promise.resolve({ data: [], error: null })

  const [propRes, buildRes, docRes, enqRes, transferDocRes, deskDocRes, interestRes] = await Promise.all([
    admin
      .from('proposals')
      .select('id, proposal_id, title, status, created_at, payload')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false })
      .limit(40),
    admin
      .from('package_builds')
      .select('id, label, source, config, client_details, created_at, updated_at, linked_proposal_id')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false })
      .limit(40),
    admin.from('client_document_access').select('document_kind').eq('owner_id', userId),
    enquiryPromise,
    admin
      .from('portal_client_transfer_documents')
      .select('id, transfer_booking_id, document_kind, title, storage_path, created_at')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false })
      .limit(80),
    admin
      .from('portal_client_documents')
      .select('id, title, document_kind, storage_path, source_label, created_at')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false })
      .limit(80),
    admin
      .from('portal_interest_tickets')
      .select('*')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false })
      .limit(40)
  ])

  const enquiries = enqRes.error ? [] : enqRes.data ?? []

  const orTransfer = [postgrestEq('client_user_id', userId)]
  if (loginEmail) {
    orTransfer.push(postgrestEq('client_email', loginEmail))
    const lowerLogin = loginEmail.toLowerCase()
    if (lowerLogin !== loginEmail) {
      orTransfer.push(postgrestEq('client_email', lowerLogin))
    }
  }
  if (accountRef) {
    orTransfer.push(postgrestEq('enquiry_reference_id', accountRef))
  }
  for (const row of enquiries) {
    const rid = typeof row.reference_id === 'string' ? row.reference_id.trim() : ''
    if (rid) orTransfer.push(postgrestEq('enquiry_reference_id', rid))
  }

  const transferSelect =
    'id, pickup_label, dropoff_label, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, status, scheduled_at, client_timing_note, inbound_flight_number, admin_price_eur, admin_price_vat_treatment, deposit_percent, payment_status, amount_received_eur, next_available_driver, booking_source, package_build_id, enquiry_reference_id, created_at, updated_at, cancel_reason, payment_attempt, driver_pass_token'

  let tbRes = await admin
    .from('transfer_bookings')
    .select(transferSelect)
    .or(orTransfer.join(','))
    .order('created_at', { ascending: false })
    .limit(80)

  if (
    tbRes.error &&
    /amount_received_eur|cancel_reason|payment_attempt|driver_pass_token|inbound_flight|pickup_lat|client_timing/i.test(
      tbRes.error.message ?? ''
    )
  ) {
    tbRes = await admin
      .from('transfer_bookings')
      .select(
        'id, pickup_label, dropoff_label, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, status, scheduled_at, admin_price_eur, admin_price_vat_treatment, deposit_percent, payment_status, next_available_driver, booking_source, package_build_id, enquiry_reference_id, created_at, updated_at'
      )
      .or(orTransfer.join(','))
      .order('created_at', { ascending: false })
      .limit(80)
  }

  const transferBookingsRaw = []
  if (!tbRes.error && tbRes.data) {
    const dedup = new Map()
    for (const row of tbRes.data) {
      dedup.set(row.id, row)
    }
    transferBookingsRaw.push(...dedup.values())
  }

  const { attachClientDriverContacts } = await import('./portal-transfer-driver-contact.mjs')
  const transferBookings = await attachClientDriverContacts(admin, transferBookingsRaw)

  const kinds = new Set((docRes.data ?? []).map((r) => r.document_kind))
  const documentAccess = { terms: kinds.has('terms'), welcome: kinds.has('welcome') }

  const transferRows = transferDocRes.error ? [] : transferDocRes.data ?? []
  const deskRows = deskDocRes.error
    ? []
    : (deskDocRes.data ?? []).map((r) => ({
        id: r.id,
        transfer_booking_id: null,
        document_kind: ['admin_sent', 'letter', 'quote', 'receipt', 'other'].includes(r.document_kind)
          ? r.document_kind
          : 'admin_sent',
        title: r.title,
        storage_path: r.storage_path,
        created_at: r.created_at,
        source_label: r.source_label
      }))

  let packageBuilds = []
  if (!buildRes.error) {
    packageBuilds = buildRes.data ?? []
  } else if (/client_details/i.test(buildRes.error.message ?? '')) {
    const legacy = await admin
      .from('package_builds')
      .select('id, label, source, config, created_at, updated_at, linked_proposal_id')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false })
      .limit(40)
    packageBuilds = (legacy.data ?? []).map((row) => ({ ...row, client_details: {} }))
  }

  const linkedIds = [
    ...new Set(
      packageBuilds
        .map((b) => b.linked_proposal_id)
        .filter((x) => typeof x === 'string' && x.length > 0)
    )
  ]
  let proposalById = {}
  if (linkedIds.length > 0) {
    const pr = await admin.from('proposals').select('id, proposal_id, title, payload, created_at').in('id', linkedIds)
    if (!pr.error && pr.data) {
      proposalById = Object.fromEntries(pr.data.map((p) => [p.id, p]))
    }
  }
  packageBuilds = packageBuilds.map((b) => ({
    ...b,
    linked_proposal: b.linked_proposal_id ? proposalById[b.linked_proposal_id] ?? null : null
  }))

  const interestTickets = interestRes.error ? [] : interestRes.data ?? []
  const interestTicketLatestAdminAt = {}
  if (interestTickets.length > 0) {
    const ids = interestTickets.map((t) => t.id)
    const { data: adminMsgs } = await admin
      .from('portal_interest_ticket_messages')
      .select('ticket_id, created_at')
      .in('ticket_id', ids)
      .eq('author_kind', 'admin')
    if (adminMsgs) {
      for (const m of adminMsgs) {
        const prev = interestTicketLatestAdminAt[m.ticket_id]
        if (!prev || new Date(m.created_at) > new Date(prev)) {
          interestTicketLatestAdminAt[m.ticket_id] = m.created_at
        }
      }
    }
  }

  return {
    fetchedAt: new Date().toISOString(),
    userId,
    profile: profile ?? null,
    proposals: propRes.error ? [] : propRes.data ?? [],
    proposalsError: propRes.error?.message ?? null,
    packageBuilds,
    documentAccess,
    enquiries,
    transferBookings,
    transferPortalDocuments: [...deskRows, ...transferRows],
    interestTickets,
    interestTicketsError: interestRes.error?.message ?? null,
    interestTicketLatestAdminAt
  }
}
