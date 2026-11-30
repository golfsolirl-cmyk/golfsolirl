/**
 * Branded emails for the universal price-offer lifecycle.
 */
import { emailFonts, escapeHtml, gs } from './branded-email-shell.mjs'
import { gsolEmailBrand } from './email-constants.mjs'
import {
  buildCaptainChecklistHtml,
  buildCaptainContactBlockHtml,
  captainEmailHeroOpts
} from './email-captain-theme.mjs'
import { buildGsolTransactionalEmail, getGsolSiteUrl } from './email-layout.mjs'
import { buildGsolCatalogEmail } from './gsol-transactional-catalog.mjs'
import { loadSitePaymentForEmail, paymentBlockFromSettings } from './load-site-payment-for-email.mjs'
import {
  PRICE_OFFER_KIND_LABELS,
  priceOfferCancelledDetail,
  priceOfferStatusLabel
} from '../shared/price-offer.mjs'

const fmtEur = (n) =>
  new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(n) || 0)

const firstNameOf = (fullName, email) => {
  const t = String(fullName || '').trim()
  if (t) return t.split(/\s+/)[0]
  const local = String(email || '').split('@')[0]?.trim()
  return local || 'there'
}

const kindLabel = (kind) => PRICE_OFFER_KIND_LABELS[String(kind || '')] || 'Quote'

const offerRows = (offer) => {
  const rows = [
    ['Item', String(offer.title || kindLabel(offer.kind))],
    ['Amount', fmtEur(offer.amount_eur)]
  ]
  if (String(offer.summary || '').trim()) rows.push(['Details', String(offer.summary).trim()])
  if (String(offer.payment_reference || '').trim()) {
    rows.push(['Reference', String(offer.payment_reference).trim()])
  }
  return rows
}

export const adminNotifyTo = (env) =>
  env.ADMIN_NOTIFY_EMAIL?.trim() ||
  env.ADMIN_EMAIL?.trim() ||
  gsolEmailBrand.email ||
  'info@golfsolirl.com'

export const buildPriceAcceptedCustomerEmail = (offer, profile) => {
  const first = firstNameOf(profile?.full_name, profile?.email)
  const amount = fmtEur(offer.accepted_amount_eur ?? offer.amount_eur)
  const subject = `${first}, you accepted the price`
  const html = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: `Accepted ${amount} — ${String(offer.title || '').slice(0, 60)}`,
    heroKicker: 'Golf Sol Ireland',
    heroTitle: `${first}, price accepted`,
    heroLead: `Thanks — you accepted ${amount} for ${escapeHtml(String(offer.title || kindLabel(offer.kind)))}. Settle by bank transfer when ready; payment details stay in your portal.`,
    rows: offerRows(offer),
    cta: { href: `${getGsolSiteUrl()}/dashboard#price-offers`, label: 'Open your portal' },
    bodyHtml: buildCaptainContactBlockHtml(),
    checklistHtml: buildCaptainChecklistHtml({
      title: "Captain's checklist",
      steps: [
        'Pay by bank transfer using the reference on your portal card.',
        'We will mark it paid when the transfer lands.',
        'Reply from the portal if you have a question.'
      ]
    }),
    ...captainEmailHeroOpts()
  })
  return { subject, html }
}

export const buildPriceAcceptedAdminEmail = (offer, profile) => {
  const name = String(profile?.full_name || profile?.email || 'Customer').trim()
  const amount = fmtEur(offer.accepted_amount_eur ?? offer.amount_eur)
  const subject = `Customer accepted price — ${name}`
  const html = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: `${name} accepted ${amount}.`,
    heroKicker: 'Operations',
    heroTitle: 'Price accepted',
    heroLead: `${escapeHtml(name)} accepted ${amount}. Mark as paid when the transfer lands.`,
    rows: [
      ['Guest', name],
      ['Email', String(profile?.email || '').trim() || '—'],
      ...offerRows(offer),
      ['Status', priceOfferStatusLabel('accepted')]
    ],
    cta: { href: `${getGsolSiteUrl()}/admin#admin-hub-price-offers`, label: 'Open admin' },
    includePastCustomersGallery: false
  })
  return { subject, html }
}

export const buildPriceQuestionAdminEmail = (offer, profile, message) => {
  const name = String(profile?.full_name || profile?.email || 'Customer').trim()
  const subject = `Price question — ${name}`
  const html = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: `${name} sent a question on a price.`,
    heroKicker: 'Operations',
    heroTitle: 'Question on a price',
    heroLead: `${escapeHtml(name)} replied on ${escapeHtml(String(offer.title || kindLabel(offer.kind)))}.`,
    rows: [
      ['Guest', name],
      ...offerRows(offer),
      ['Message', String(message || '').trim()]
    ],
    cta: { href: `${getGsolSiteUrl()}/admin#admin-hub-price-offers`, label: 'Open admin' },
    includePastCustomersGallery: false
  })
  return { subject, html }
}

export const buildPricePaidCustomerEmail = async (offer, profile, env) => {
  const first = firstNameOf(profile?.full_name, profile?.email)
  const amount = fmtEur(offer.accepted_amount_eur ?? offer.amount_eur)
  const ref = String(offer.payment_reference || '').trim() || 'GSOL'
  const date = new Intl.DateTimeFormat('en-IE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(new Date(offer.paid_at || Date.now()))
  const built = buildGsolCatalogEmail('payment-receipt', {
    amountLabel: amount,
    reference: ref,
    method: 'Bank transfer (Monzo)',
    date
  })
  if (built?.html) {
    return {
      subject: built.subject || `${first}, payment received — thank you`,
      html: built.html
    }
  }
  const subject = `${first}, payment received — thank you`
  const html = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: `We received ${amount}.`,
    heroKicker: 'Golf Sol Ireland',
    heroTitle: `${first}, thank you`,
    heroLead: `We marked ${amount} as paid for ${escapeHtml(String(offer.title || kindLabel(offer.kind)))}.`,
    rows: offerRows(offer).concat([['Paid on', date]]),
    cta: { href: `${getGsolSiteUrl()}/dashboard#price-offers`, label: 'Open your portal' },
    bodyHtml: buildCaptainContactBlockHtml(),
    ...captainEmailHeroOpts()
  })
  return { subject, html }
}

export const buildPaymentReminderCustomerEmail = async (offer, profile, env) => {
  const first = firstNameOf(profile?.full_name, profile?.email)
  const amount = fmtEur(offer.accepted_amount_eur ?? offer.amount_eur)
  const ref = String(offer.payment_reference || '').trim() || `GSOL-${String(offer.id).slice(0, 8).toUpperCase()}`
  const bank = await loadSitePaymentForEmail(env)
  const payment = paymentBlockFromSettings(bank, {
    paymentReference: ref,
    amountDueEur: Number(offer.accepted_amount_eur ?? offer.amount_eur) || 0
  })
  const item = String(offer.title || kindLabel(offer.kind))
  if (payment && String(payment.iban || payment.ibanDisplay || '').trim()) {
    const built = buildGsolCatalogEmail('payment-request', {
      amountNowLabel: amount,
      paymentRequestHeadline: 'Friendly reminder — amount still due',
      item,
      payUrl: `${getGsolSiteUrl()}/dashboard#price-offers`,
      payment
    })
    if (built?.html) {
      return {
        subject: built.subject || `${first}, payment reminder — ${amount}`,
        html: built.html
      }
    }
  }
  const subject = `${first}, payment reminder — ${amount}`
  const html = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: `Reminder: ${amount} is still due.`,
    heroKicker: 'Golf Sol Ireland',
    heroTitle: `${first}, a quick payment reminder`,
    heroLead: `You accepted ${amount} for ${escapeHtml(item)}. Please settle by bank transfer using reference ${escapeHtml(ref)}.`,
    rows: offerRows({ ...offer, payment_reference: ref }),
    ...(payment ? { payment } : {}),
    cta: { href: `${getGsolSiteUrl()}/dashboard#price-offers`, label: 'Open your portal' },
    bodyHtml: `<p style="margin:0 0 12px;font-family:${emailFonts.sans};font-size:15px;line-height:1.7;color:${gs.text};">This is a one-time reminder. If payment is not received, the item may be cancelled.</p>${buildCaptainContactBlockHtml()}`,
    ...captainEmailHeroOpts()
  })
  return { subject, html }
}

export const buildCancelledUnpaidCustomerEmail = (offer, profile) => {
  const first = firstNameOf(profile?.full_name, profile?.email)
  const amount = fmtEur(offer.accepted_amount_eur ?? offer.amount_eur)
  const subject = `${first}, this price is now Cancelled`
  const html = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: `Cancelled — ${priceOfferCancelledDetail.toLowerCase()}.`,
    heroKicker: 'Golf Sol Ireland',
    heroTitle: `${first}, Cancelled`,
    heroLead: `We cancelled ${escapeHtml(String(offer.title || kindLabel(offer.kind)))} (${amount}) because payment was not received in time. It is frozen in your portal.`,
    rows: offerRows(offer).concat([
      ['Status', 'Cancelled'],
      ['Reason', priceOfferCancelledDetail]
    ]),
    cta: { href: `${getGsolSiteUrl()}/dashboard#price-offers`, label: 'Open your portal' },
    bodyHtml: `<p style="margin:0;font-family:${emailFonts.sans};font-size:15px;line-height:1.7;color:${gs.text};">Message the desk if you still want this arranged — we can reopen it.</p>${buildCaptainContactBlockHtml()}`,
    ...captainEmailHeroOpts()
  })
  return { subject, html }
}

export const buildCancelledUnpaidAdminEmail = (offer, profile) => {
  const name = String(profile?.full_name || profile?.email || 'Customer').trim()
  const amount = fmtEur(offer.accepted_amount_eur ?? offer.amount_eur)
  const subject = `Cancelled (unpaid) — ${name}`
  const html = buildGsolTransactionalEmail({
    documentTitle: subject,
    preheader: `${name}: Cancelled — unpaid after 72 hours.`,
    heroKicker: 'Operations',
    heroTitle: 'Cancelled — unpaid',
    heroLead: `${escapeHtml(name)} did not pay ${amount} within 72 hours of accepting. The portal card is frozen as Cancelled.`,
    rows: [
      ['Guest', name],
      ...offerRows(offer),
      ['Status', 'Cancelled'],
      ['Detail', priceOfferCancelledDetail]
    ],
    cta: { href: `${getGsolSiteUrl()}/admin#admin-hub-price-offers`, label: 'Open admin' },
    includePastCustomersGallery: false
  })
  return { subject, html }
}
