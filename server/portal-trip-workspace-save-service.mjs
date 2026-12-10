import { createClient } from '@supabase/supabase-js'
import { profileOwnsEnquiryReference } from '../shared/commercial-field-lock.mjs'
import { pastDatetimeLocalErrorMessage } from '../shared/travel-date-bounds.mjs'

const isLikelyEnquiryReferenceId = (value) => /^GSI-[A-Z0-9-]+$/i.test(String(value ?? '').trim())

const assertTransferStopsNotPast = (stops) => {
  if (!Array.isArray(stops)) return
  for (const s of stops) {
    const pt = typeof s?.pickupAtLocal === 'string' ? s.pickupAtLocal.trim() : ''
    if (!pt) continue
    const msg = pastDatetimeLocalErrorMessage(pt)
    if (msg) {
      const err = new Error(msg)
      err.statusCode = 400
      err.code = 'PAST_TRAVEL_DATE'
      throw err
    }
  }
}

const defaultStages = () => ({ transfer: true, golf: true, hotel: false })

const normalizeTransferStops = (raw) => {
  const list = Array.isArray(raw) && raw.length > 0 ? raw : [{ kind: 'malaga_airport', ref: 'agp' }]
  return list
    .slice(0, 8)
    .map((s) => {
      if (!s || typeof s !== 'object') {
        return null
      }
      const kind = s.kind
      const ref = typeof s.ref === 'string' ? s.ref.trim() : ''
      if (!ref || (kind !== 'malaga_airport' && kind !== 'hotel' && kind !== 'golf_course')) {
        return null
      }
      const row = { kind, ref }
      const pt = typeof s.pickupAtLocal === 'string' ? s.pickupAtLocal.trim() : ''
      if (pt) {
        row.pickupAtLocal = pt
      }
      return row
    })
    .filter(Boolean)
}

const parseTripWorkspaceDraft = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    const err = new Error('Invalid trip workspace draft.')
    err.statusCode = 400
    throw err
  }

  const o = raw
  const referenceId = typeof o.referenceId === 'string' ? o.referenceId.trim() : ''
  const stagesRaw = o.stages && typeof o.stages === 'object' && !Array.isArray(o.stages) ? o.stages : {}
  const def = defaultStages()

  let partySize = 4
  if (typeof o.partySize === 'number' && Number.isFinite(o.partySize)) {
    partySize = Math.min(8, Math.max(1, Math.round(o.partySize)))
  }

  const courseIds = Array.isArray(o.courseIds) ? o.courseIds.filter((c) => typeof c === 'string') : []
  const hotelNotes = typeof o.hotelNotes === 'string' ? o.hotelNotes : ''
  const transferContactPhone = typeof o.transferContactPhone === 'string' ? o.transferContactPhone : ''
  const updatedAt = typeof o.updatedAt === 'string' && o.updatedAt.trim() ? o.updatedAt.trim() : new Date().toISOString()

  return {
    referenceId: isLikelyEnquiryReferenceId(referenceId) ? referenceId : 'GSI-PENDING',
    stages: {
      transfer: typeof stagesRaw.transfer === 'boolean' ? stagesRaw.transfer : def.transfer,
      golf: typeof stagesRaw.golf === 'boolean' ? stagesRaw.golf : def.golf,
      hotel: typeof stagesRaw.hotel === 'boolean' ? stagesRaw.hotel : def.hotel
    },
    partySize,
    courseIds,
    hotelNotes,
    transferStops: normalizeTransferStops(o.transferStops),
    transferContactPhone,
    updatedAt
  }
}

const mergePortalTripWorkspaceIntoConfig = (existingRaw, draft, enquiryReferenceId, notifyAdmin = false) => {
  const base =
    existingRaw && typeof existingRaw === 'object' && !Array.isArray(existingRaw)
      ? { ...existingRaw }
      : { version: 3, fields: {} }

  const ref = enquiryReferenceId.trim()
  if (ref && isLikelyEnquiryReferenceId(ref)) {
    base.enquiryReferenceId = ref
  }

  const submittedAt = draft.updatedAt || new Date().toISOString()
  base.portalTripWorkspace = {
    stages: { ...draft.stages },
    partySize: draft.partySize,
    courseIds: [...draft.courseIds],
    hotelNotes: draft.hotelNotes,
    transferStops: draft.transferStops.map((s) => {
      const row = { kind: s.kind, ref: s.ref }
      if (s.pickupAtLocal) {
        row.pickupAtLocal = s.pickupAtLocal
      }
      return row
    }),
    transferContactPhone: draft.transferContactPhone ?? '',
    updatedAt: submittedAt
  }
  if (notifyAdmin) {
    base.needsAdminReview = true
    base.clientBuildSubmittedAt = submittedAt
  }

  return base
}

/**
 * @param {Record<string, unknown>} payload
 * @param {NodeJS.ProcessEnv} env
 * @param {{ authHeader?: string }} meta
 */
export const handlePortalTripWorkspaceSave = async (payload, env = process.env, meta = {}) => {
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
    const err = new Error('Server is not configured for profile saves.')
    err.statusCode = 500
    throw err
  }

  const draft = parseTripWorkspaceDraft(payload?.draft)
  assertTransferStopsNotPast(draft.transferStops)
  const notifyAdmin = payload?.notifyAdmin === true

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  })

  const { data: userData, error: userErr } = await admin.auth.getUser(token)
  if (userErr || !userData?.user?.id) {
    const err = new Error(userErr?.message ?? 'Invalid or expired session.')
    err.statusCode = 401
    throw err
  }

  const userId = userData.user.id
  const ref = draft.referenceId
  const loginEmail = typeof userData.user.email === 'string' ? userData.user.email.trim() : ''

  const { data: profile } = await admin
    .from('profiles')
    .select('email, account_reference_id')
    .eq('id', userId)
    .maybeSingle()
  const profileEmail = (typeof profile?.email === 'string' && profile.email.trim()) || loginEmail
  let enquiryEmail = ''
  if (isLikelyEnquiryReferenceId(ref) && !/^GSI-PENDING$/i.test(ref)) {
    const { data: enquiry } = await admin.from('enquiries').select('email').eq('reference_id', ref).maybeSingle()
    enquiryEmail = typeof enquiry?.email === 'string' ? enquiry.email : ''
  }
  const refOwned = profileOwnsEnquiryReference({
    referenceId: ref,
    profileEmail,
    accountReferenceId: profile?.account_reference_id,
    enquiryEmail
  })
  const referenceToStamp = refOwned ? ref : ''

  const { data: rows, error: listErr } = await admin
    .from('package_builds')
    .select('id, config')
    .eq('owner_id', userId)
    .eq('source', 'website_form')
    .order('created_at', { ascending: false })
    .limit(12)

  if (listErr) {
    const err = new Error(listErr.message)
    err.statusCode = 500
    throw err
  }

  const list = rows ?? []
  let target = null
  if (isLikelyEnquiryReferenceId(ref)) {
    target = list.find((row) => {
      const cfg = row.config
      return cfg && typeof cfg === 'object' && cfg.enquiryReferenceId === ref
    })
  }
  if (!target) {
    target = list[0] ?? null
  }

  const now = new Date().toISOString()

  if (target) {
    const merged = mergePortalTripWorkspaceIntoConfig(target.config, draft, referenceToStamp, notifyAdmin)
    const { error: updErr } = await admin
      .from('package_builds')
      .update({ config: merged, updated_at: now })
      .eq('id', target.id)
      .eq('owner_id', userId)

    if (updErr) {
      const err = new Error(updErr.message)
      err.statusCode = 500
      throw err
    }

    return { ok: true, packageBuildId: target.id }
  }

  const config = mergePortalTripWorkspaceIntoConfig(
    {
      version: 3,
      formKey: 'trip_service_cta',
      enquiryReferenceId: referenceToStamp,
      submittedAt: now,
      fields: {}
    },
    draft,
    referenceToStamp,
    notifyAdmin
  )

  const label = referenceToStamp ? `trip service cta · ${referenceToStamp}` : 'trip service cta · saved preferences'

  const { data: inserted, error: insErr } = await admin
    .from('package_builds')
    .insert({
      owner_id: userId,
      source: 'website_form',
      label,
      config,
      client_details: {},
      updated_at: now
    })
    .select('id')
    .single()

  if (insErr || !inserted?.id) {
    const err = new Error(insErr?.message ?? 'Could not save preferences.')
    err.statusCode = 500
    throw err
  }

  return { ok: true, packageBuildId: inserted.id }
}
