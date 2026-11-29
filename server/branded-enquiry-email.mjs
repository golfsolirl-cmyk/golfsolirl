/**
 * Enquiry confirmation (customer) and owner notification — lean TOW-style shell.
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
  return `
    <div style="margin:8px 0 4px;">
      <p style="margin:0 0 10px;font-size:15px;font-weight:700;color:#0f4d38;">Your trip at a glance</p>
      ${leanAnswerTableHtml(dayRows)}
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
  const first = fullName.split(/\s+/)[0] || 'there'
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

  const rows = /** @type {[string, string][]} */ (
    [
      ['Full name', fullName],
      ['Email', email],
      ['Phone / WhatsApp', String(payload.phoneWhatsApp ?? '')],
      ['Best time to call', String(payload.bestTimeToCall ?? '')],
      ['Reference', enquiryId],
      ['Submitted', String(payload.enquiryDate ?? '')],
      ['Trip interest', interest]
    ].filter(([, v]) => String(v).trim())
  )

  if (isAdmin) {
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

  const payment = payload.payment && typeof payload.payment === 'object' ? payload.payment : null
  const html = buildLeanTransactionalEmailHtml({
    documentTitle: `Enquiry confirmation (${enquiryId})`,
    preheader: hasDays
      ? `We received your Costa del Sol itinerary (${enquiryId}).`
      : `We received your Costa del Sol trip details (${enquiryId}).`,
    kicker: hasDays ? `Itinerary received · ${enquiryId}` : `Enquiry received · ${enquiryId}`,
    title: `Thanks, ${first} — we've got your enquiry.`,
    lead: hasDays
      ? 'We will review your day-by-day plan, then reply from Ireland with clear next steps. Nothing is booked or charged yet.'
      : 'We will review your dates and group shape, then reply from Ireland with clear next steps. Nothing is booked or charged yet.',
    rows,
    bodyHtml: daysHtml || undefined,
    payment,
    cta: { href: portalCtaHref, label: 'Open your trip desk' },
    footerHtml: `You're getting this because you sent an enquiry to Golf Sol Ireland (ref ${escapeHtml(enquiryId)}). All payments handled in Ireland · WhatsApp via golfsolirl.com`
  })
  return finalizeGsolEmailHtml(html)
}
