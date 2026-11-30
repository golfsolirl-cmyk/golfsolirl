/**
 * Enquiry confirmation (customer) and owner notification — lean TOW-style shell.
 * Customer variant uses the golf captain theme (hero, checklist, official contact).
 * Admin variant stays operational and skips customer chrome extras.
 */
import {
  extractItineraryDayRows,
  isItineraryBuilderPayload
} from '../shared/itinerary-builder-days.mjs'
import {
  buildLeanTransactionalEmailHtml,
  escapeHtml,
  finalizeGsolEmailHtml,
  getGsolSiteUrl,
  leanAnswerTableHtml,
  leanEmailButtonHtml
} from './email-layout.mjs'
import {
  buildCaptainChecklistHtml,
  buildCaptainContactBlockHtml,
  captainChecklistDefaultSteps,
  captainEmailHeroOpts,
  captainSubjects,
  htmlToEmailPlainText
} from './email-captain-theme.mjs'
import {
  pdfFieldLabel,
  pdfFieldValueDisplay,
  pdfVisibleFieldEntries
} from './website-form-field-labels-pdf.mjs'

const EMAIL_SKIP_FIELD_NORM = new Set([
  'page',
  'submittedfrom',
  'publicform',
  'termsaccepted',
  'termsacceptedat',
  'privacynoticeacknowledged',
  'gdprnoticeacknowledgedat',
  'formtypelabel',
  'topic',
  'interest',
  'servicestages',
  'serviceprimary',
  'portaltripworkspace',
  'accountanchorref',
  'sourcepage'
])

/**
 * Pull human trip answers from formPayload for email tables (skip blanks / internals).
 * @param {Record<string, unknown>} payload
 * @returns {[string, string][]}
 */
function formAnswerRowsForEmail(payload) {
  const formPayload =
    payload.formPayload && typeof payload.formPayload === 'object' ? payload.formPayload : null
  const fields =
    formPayload && formPayload.fields && typeof formPayload.fields === 'object'
      ? /** @type {Record<string, unknown>} */ (formPayload.fields)
      : null
  if (!fields) return []
  const out = []
  const seen = new Set()
  for (const [key, display] of pdfVisibleFieldEntries(fields)) {
    const label = pdfFieldLabel(key)
    const norm = label.toLowerCase().replace(/[^a-z0-9]+/g, '')
    if (EMAIL_SKIP_FIELD_NORM.has(norm)) continue
    if (seen.has(norm)) continue
    if (!display.trim() || display.trim() === '[object Object]') continue
    // Prefer formatted display (already dd/mm/yyyy from pdfFieldValueDisplay)
    const value = pdfFieldValueDisplay(key, display) || display
    if (!value.trim()) continue
    seen.add(norm)
    out.push([label, value])
  }
  return out
}

/**
 * @param {Record<string, unknown>} payload
 */
function itineraryDaysBodyHtml(payload) {
  const formPayload =
    payload.formPayload && typeof payload.formPayload === 'object' ? payload.formPayload : null
  if (!isItineraryBuilderPayload(formPayload)) return ''
  const fields =
    formPayload && formPayload.fields && typeof formPayload.fields === 'object'
      ? /** @type {Record<string, unknown>} */ (formPayload.fields)
      : null
  const dayRows = extractItineraryDayRows(fields)
  if (dayRows.length === 0) return ''

  const travelRaw = fields && typeof fields['Day-by-day travel'] === 'string' ? fields['Day-by-day travel'] : ''
  const travelLines = travelRaw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const travelHtml =
    travelLines.length > 0
      ? `<div style="margin:14px 0 0;">
      <p style="margin:0 0 8px;font-size:14px;font-weight:700;color:#0f4d38;">Day-by-day travel</p>
      <ul style="margin:0;padding:0 0 0 18px;color:#1a2e24;font-size:14px;line-height:1.55;">
        ${travelLines.map((line) => `<li style="margin:0 0 6px;">${escapeHtml(line)}</li>`).join('')}
      </ul>
      <p style="margin:8px 0 0;font-size:12px;color:#6b7c72;">Drive times are estimates only — not live traffic.</p>
    </div>`
      : ''

  return `
    <div style="margin:8px 0 4px;">
      <p style="margin:0 0 10px;font-size:15px;font-weight:700;color:#0f4d38;">Your week at a glance</p>
      ${leanAnswerTableHtml(dayRows)}
      ${travelHtml}
    </div>`
}

/**
 * Trim the long multi-line interest when day table is present.
 * @param {string} interest
 * @param {boolean} hasDays
 */
function interestForRows(interest, hasDays) {
  if (!hasDays) return interest
  const first = interest.split('\n').map((l) => l.trim()).filter(Boolean)[0] || interest
  return first.slice(0, 220)
}

/**
 * @param {Record<string, unknown>} payload
 * @param {'customer' | 'admin'} [variant]
 */
export function buildBrandedEnquiryEmailHtml(payload, variant = 'customer') {
  const isAdmin = variant === 'admin'
  const enquiryId = String(payload.enquiryId ?? '').trim()
  const fullName = String(payload.fullName ?? '').trim()
  const email = String(payload.email ?? '').trim()
  const first = fullName.split(/\s+/)[0] || 'Captain'
  const site = getGsolSiteUrl().replace(/\/+$/, '')
  const portalPrivateHref =
    !isAdmin && typeof payload.portalPrivateUrl === 'string' && payload.portalPrivateUrl.trim()
      ? payload.portalPrivateUrl.trim()
      : ''
  const portalLoginHref = `${site}/portal?next=${encodeURIComponent(`/dashboard?enquiry_ref=${enquiryId}`)}`
  const portalCtaHref = portalPrivateHref || portalLoginHref

  const daysHtml = itineraryDaysBodyHtml(payload)
  const hasDays = Boolean(daysHtml)
  const interest = interestForRows(String(payload.interest ?? ''), hasDays)

  const formRows = formAnswerRowsForEmail(payload)

  if (isAdmin) {
    const rows = /** @type {[string, string][]} */ (
      [
        ['Full name', fullName],
        ['Email', email],
        ['Phone / WhatsApp', String(payload.phoneWhatsApp ?? '')],
        ['Best time to call', String(payload.bestTimeToCall ?? '')],
        ['Reference', enquiryId],
        ['Submitted', String(payload.enquiryDate ?? '')],
        ['Trip interest', interest],
        ...formRows
      ].filter(([, v]) => String(v).trim())
    )
    const mailto = email
      ? `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Your Golf Sol Ireland enquiry (${enquiryId})`)}`
      : `${site}/admin`
    const html = buildLeanTransactionalEmailHtml({
      documentTitle: `New enquiry — ${fullName}`,
      preheader: `New enquiry ${enquiryId} from ${fullName}.`,
      kicker: hasDays ? `Itinerary Builder · ${enquiryId}` : `New enquiry · ${enquiryId}`,
      title: fullName || 'New website enquiry',
      lead: hasDays
        ? 'A guest built a day-by-day trip brief on golfsolirl.com. Reply to continue.'
        : 'A guest submitted a trip brief on golfsolirl.com. Reply to continue the conversation.',
      rows,
      bodyHtml: `${daysHtml}${leanEmailButtonHtml({ href: mailto, label: `Reply to ${first}` })}`,
      footerHtml: `Admin alert · ref ${escapeHtml(enquiryId)}. All payments handled in Ireland.`,
      includePastCustomersGallery: false
    })
    return finalizeGsolEmailHtml(html)
  }

  const rows = /** @type {[string, string][]} */ (
    [
      ["Captain's name", fullName],
      ['Email', email],
      ['Phone / WhatsApp', String(payload.phoneWhatsApp ?? '')],
      ['Best time to call', String(payload.bestTimeToCall ?? '')],
      ['Reference', enquiryId],
      ['Submitted', String(payload.enquiryDate ?? '')],
      ['Trip interest', interest],
      ...formRows
    ].filter(([, v]) => String(v).trim())
  )

  const payment = payload.payment && typeof payload.payment === 'object' ? payload.payment : null
  const hero = captainEmailHeroOpts()
  const html = buildLeanTransactionalEmailHtml({
    documentTitle: captainSubjects.enquiryConfirmation(enquiryId),
    preheader: hasDays
      ? `Captain, your day-by-day Costa week is on the tee sheet (${enquiryId}).`
      : `Captain, your Costa del Sol week is on the tee sheet (${enquiryId}).`,
    kicker: hasDays ? `Itinerary received · ${enquiryId}` : `Brief received · ${enquiryId}`,
    title: `Captain ${first}, your week is on the tee sheet`,
    lead: hasDays
      ? 'We have your day-by-day plan. The Irish desk will walk it, then come back with clear next steps. Nothing is booked or charged yet.'
      : 'We have your trip brief. The Irish desk will review the week you sketched, then come back with clear next steps. Nothing is booked or charged yet.',
    rows,
    bodyHtml: daysHtml || undefined,
    checklistHtml: buildCaptainChecklistHtml({
      steps: captainChecklistDefaultSteps(hasDays)
    }),
    contactHtml: buildCaptainContactBlockHtml(),
    payment,
    cta: { href: portalCtaHref, label: 'Open your trip desk' },
    footerHtml: `You're getting this because you sent a trip brief to Golf Sol Ireland (ref ${escapeHtml(enquiryId)}). All payments handled in Ireland.`,
    ...hero
  })
  return finalizeGsolEmailHtml(html)
}

/**
 * Plain-text alternative for the customer enquiry confirmation.
 * @param {Record<string, unknown>} payload
 */
export function buildBrandedEnquiryEmailPlainText(payload) {
  return htmlToEmailPlainText(buildBrandedEnquiryEmailHtml(payload, 'customer'))
}
