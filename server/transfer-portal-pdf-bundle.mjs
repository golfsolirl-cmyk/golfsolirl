/**
 * Branded transfer PDFs for the client portal (pdf-lib + same assets/palette as formal proposals / sample branded PDF).
 */
import { PDFDocument, rgb } from 'pdf-lib'
import { pdfEmailTheme } from './pdf-email-brand.mjs'
import { sanitizeStandardFontText } from '../shared/pdf-winansi-sanitize.mjs'
import { getGsolSiteUrl } from './site-url.mjs'
import {
  balanceDueAfterDepositEur,
  depositAmountEur,
  isTransferFullUpfront,
  normalizedDepositPercent
} from './transfer-payment-amounts.mjs'
import {
  UNIFIED_PDF_LAYOUT,
  appendUnifiedHowToPay,
  drawUnifiedDocumentFooter,
  drawUnifiedDocumentHeader,
  drawUnifiedGoldRule,
  drawUnifiedKeyValueTable,
  embedUnifiedLogo,
  estimateUnifiedKeyValueTableHeight,
  loadUnifiedPdfFonts
} from './gsol-unified-pdf-template.mjs'
import { loadSitePaymentForEmail } from './load-site-payment-for-email.mjs'

const W = UNIFIED_PDF_LAYOUT.pageWidth
const H = UNIFIED_PDF_LAYOUT.pageHeight
const m = UNIFIED_PDF_LAYOUT.margin
const FOOTER_SAFE = UNIFIED_PDF_LAYOUT.footerReserve + 28

const IRISH_VAT_STANDARD = 0.23
const IRISH_VAT_TOURISM = 0.135

const round2 = (n) => Math.round(n * 100) / 100

const vatFromGross = (gross, treatment) => {
  const rate = treatment === 'services' ? IRISH_VAT_STANDARD : IRISH_VAT_TOURISM
  const g = round2(gross)
  const net = round2(g / (1 + rate))
  const vat = round2(g - net)
  return { rate, gross: g, net, vat }
}

/** ASCII currency for WinAnsi / Helvetica (avoid "?" for the euro glyph). */
const formatEur = (n) => {
  const num = new Intl.NumberFormat('en-IE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(n) || 0)
  return `EUR ${num}`
}

const wrapLines = (text, font, size, maxW) => {
  const paragraphs = sanitizeStandardFontText(String(text ?? '')).split('\n')
  const out = []
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      out.push('')
      continue
    }
    let line = words[0]
    for (let i = 1; i < words.length; i += 1) {
      const next = `${line} ${words[i]}`
      if (font.widthOfTextAtSize(next, size) <= maxW) {
        line = next
      } else {
        out.push(line)
        line = words[i]
      }
    }
    out.push(line)
  }
  return out
}

const humanizeFieldKey = (key) =>
  String(key ?? '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())

const loadPdfShell = async (doc) => ({
  ...(await loadUnifiedPdfFonts(doc)),
  ...(await embedUnifiedLogo(doc))
})

/** Always use the Y returned by the header — hardcoded offsets overlap the document title. */
const drawHeaderBand = (page, shell, title, subtitle = '') =>
  drawUnifiedDocumentHeader(page, shell, {
    title: sanitizeStandardFontText(title),
    ...(subtitle ? { subtitle: sanitizeStandardFontText(subtitle) } : {})
  })

const drawFooterLine = (page, shell, text, pageInfo = null) => {
  drawUnifiedDocumentFooter(page, 52, shell, text ? [text] : [], pageInfo)
}

/**
 * @param {{ booking: Record<string, unknown>, packageBuild: Record<string, unknown> | null, profileName: string, profileEmail: string }} ctx
 */
export const createTransferFormSubmissionPdf = async (ctx) => {
  const { buildGsolPortalDocumentPdf } = await import('./gsol-portal-document-pdf.mjs')
  const { paymentBlockFromSettings } = await import('./load-site-payment-for-email.mjs')
  const bank = await loadSitePaymentForEmail(process.env)
  const b = ctx.booking
  const rows = []

  rows.push({ label: 'Route', value: `${String(b.pickup_label ?? '')} → ${String(b.dropoff_label ?? '')}` })
  if (b.scheduled_at) {
    rows.push({
      label: 'Scheduled',
      value: new Date(String(b.scheduled_at)).toLocaleString('en-IE', { dateStyle: 'medium', timeStyle: 'short' })
    })
  }
  if (String(b.client_timing_note ?? '').trim()) {
    rows.push({ label: 'Timing note', value: String(b.client_timing_note).trim() })
  }
  if (String(b.enquiry_reference_id ?? '').trim()) {
    rows.push({ label: 'Enquiry reference', value: String(b.enquiry_reference_id).trim() })
  }
  rows.push({ label: 'Guest name', value: String(b.client_display_name ?? '').trim() || '—' })
  rows.push({ label: 'Phone', value: String(b.client_phone ?? '').trim() || '—' })
  rows.push({ label: 'Source', value: String(b.booking_source ?? '') })

  const pkg = ctx.packageBuild
  const cfg = pkg && typeof pkg.config === 'object' && pkg.config !== null ? pkg.config : null
  if (cfg && cfg.type === 'website_form' && cfg.fields && typeof cfg.fields === 'object') {
    for (const [k, v] of Object.entries(cfg.fields)) {
      const val = typeof v === 'string' || typeof v === 'number' ? String(v) : JSON.stringify(v)
      rows.push({ label: humanizeFieldKey(k), value: val.trim() || '—' })
    }
  }

  const ref = String(b.enquiry_reference_id ?? b.id ?? 'transfer-form').trim()
  const payment = paymentBlockFromSettings(bank, { paymentReference: ref })
  const { bytes } = await buildGsolPortalDocumentPdf({
    docType: 'transfer_form_snapshot',
    ownerId: '',
    pdfKind: 'transfer_form_snapshot',
    kicker: 'Transfer',
    title: 'Your original request (snapshot)',
    lead: 'Submitted details as on file when Golf Sol Ireland quoted this transfer.',
    reference: ref,
    rows,
    notes:
      'This snapshot reflects the information supplied for this transfer. It is not a contract or invoice by itself.',
    showPayment: true,
    payment,
    filename: `golfsol-transfer-form-${ref.replace(/[^\w.-]+/g, '-').slice(0, 40)}.pdf`
  })
  return bytes
}

/**
 * @param {{ booking: Record<string, unknown>, profileName: string, profileEmail: string, accountRef: string | null, siteOrigin: string }} ctx
 */
export const createTransferVatQuotePdf = async (ctx) => {
  const gross = Number(ctx.booking.admin_price_eur)
  if (!Number.isFinite(gross) || gross <= 0) {
    throw new Error('Missing admin price for VAT PDF')
  }
  const { buildGsolPortalDocumentPdf } = await import('./gsol-portal-document-pdf.mjs')
  const { paymentBlockFromSettings } = await import('./load-site-payment-for-email.mjs')
  const bank = await loadSitePaymentForEmail(process.env)
  const treatment =
    String(ctx.booking.admin_price_vat_treatment ?? 'tourism').toLowerCase() === 'services' ? 'services' : 'tourism'
  const { net, vat } = vatFromGross(gross, treatment)
  const pay = String(ctx.booking.payment_status ?? 'unpaid').toLowerCase()
  const fullUpfront = isTransferFullUpfront(ctx.booking)
  const pct = normalizedDepositPercent(ctx.booking.deposit_percent)
  const depositDue = depositAmountEur(gross, pct)
  const payLine =
    pay === 'paid'
      ? 'Paid in full'
      : pay === 'deposit'
        ? `Deposit recorded — ${100 - pct}% balance outstanding`
        : fullUpfront
          ? 'Outstanding — pay full quoted total'
          : `Outstanding — ${pct}% deposit due now (${formatEur(depositDue)})`

  const rateLabel =
    treatment === 'services'
      ? `Standard rate (${(IRISH_VAT_STANDARD * 100).toFixed(0)}%) — services`
      : `Reduced tourism-related rate (${(IRISH_VAT_TOURISM * 100).toFixed(1)}%)`

  const ref = String(ctx.booking.id ?? '')
  const dash = `${String(ctx.siteOrigin || getGsolSiteUrl()).replace(/\/+$/, '')}/dashboard`
  const rows = [
    { label: 'Prepared for', value: ctx.profileName || 'Guest' },
    ctx.profileEmail?.trim() ? { label: 'Email', value: ctx.profileEmail.trim() } : null,
    ctx.accountRef?.trim() ? { label: 'Account', value: ctx.accountRef.trim() } : null,
    { label: 'Route', value: `${String(ctx.booking.pickup_label)} → ${String(ctx.booking.dropoff_label)}` },
    { label: 'Payment status', value: payLine },
    { label: 'Reference', value: ref }
  ].filter(Boolean)

  const lineItems = [
    { description: 'VAT summary (Irish VAT)', qty: '—', unit: '—', total: '—' },
    { description: `Treatment: ${rateLabel}`, total: '—' },
    { description: 'Net (ex VAT)', total: formatEur(net) },
    {
      description: `VAT @ ${(treatment === 'services' ? IRISH_VAT_STANDARD : IRISH_VAT_TOURISM) * 100}%`,
      total: formatEur(vat)
    },
    { description: 'Total (incl. VAT)', total: formatEur(gross) }
  ]
  if (pay === 'unpaid' && !fullUpfront) {
    lineItems.push({ description: `Due now (${pct}% deposit)`, total: formatEur(depositDue) })
  }

  const payment =
    pay === 'unpaid'
      ? paymentBlockFromSettings(bank, {
          paymentReference: ref,
          amountDueLabel: pay === 'unpaid' && !fullUpfront ? formatEur(depositDue) : formatEur(gross)
        })
      : null

  const { bytes } = await buildGsolPortalDocumentPdf({
    docType: 'quote',
    ownerId: '',
    pdfKind: 'transfer_vat_quote',
    kicker: 'Quotation',
    title: 'Transfer quote & VAT summary',
    lead: 'VAT-transparent quote for this private transfer.',
    reference: ref,
    rows,
    lineItems,
    amountLabel: 'Total (incl. VAT)',
    amountValue: formatEur(gross),
    notes:
      'VAT-transparent quote for this transfer. After payment, download your receipt from the same trip desk.',
    showPayment: pay === 'unpaid',
    payment,
    cta: pay === 'unpaid' ? { href: dash, label: 'Open your trip desk' } : null,
    filename: `golfsol-transfer-vat-${ref.replace(/[^\w.-]+/g, '-').slice(0, 40)}.pdf`
  })
  return bytes
}

/**
 * Card payment receipt for portal paper trail (after Stripe Checkout succeeds).
 * @param {{
 *   booking: Record<string, unknown>
 *   profileName: string
 *   profileEmail: string
 *   accountRef: string | null
 *   receiptType: 'deposit' | 'paid_in_full'
 *   amountChargedEur: number
 *   channel?: 'stripe' | 'manual'
 *   tripRows?: { label: string, value: string }[]
 *   stripeSessionId?: string | null
 *   stripePaymentIntentId?: string | null
 * }} ctx
 */
export const createTransferPaymentReceiptPdf = async (ctx) => {
  const gross = Number(ctx.booking.admin_price_eur)
  const pct = normalizedDepositPercent(ctx.booking.deposit_percent)
  const amt = round2(Number(ctx.amountChargedEur))
  const marked = ctx.receiptType === 'deposit' ? 'Deposit received' : 'Paid in full'
  const dash = `${getGsolSiteUrl().replace(/\/+$/, '')}/dashboard`
  const notes = []
  notes.push(`Payment marked: ${marked}.`)
  notes.push('Recorded by Golf Sol Ireland.')
  if (Number.isFinite(gross) && gross > 0) {
    notes.push(`Trip total: ${formatEur(gross)}.`)
  }
  if (ctx.receiptType === 'deposit' && Number.isFinite(gross) && gross > 0) {
    const rem = balanceDueAfterDepositEur(gross, pct, ctx.booking?.amount_received_eur)
    notes.push(`Balance still due: ${formatEur(rem)}.`)
  } else if (ctx.receiptType === 'paid_in_full') {
    notes.push('Nothing further is due on this trip total.')
  }
  notes.push(`Your dashboard: ${dash}`)

  const tripRows = Array.isArray(ctx.tripRows) ? ctx.tripRows : []
  const { transferReceiptToModel, stripStripeAndCardProcessorCopy } = await import('./portal-document-models.mjs')
  const { buildGsolPortalDocumentPdf } = await import('./gsol-portal-document-pdf.mjs')
  const { encodeTransferPaymentPass } = await import('../shared/transfer-payment-pass.mjs')
  const payStatus = ctx.receiptType === 'paid_in_full' ? 'paid' : 'deposit'
  const model = transferReceiptToModel(
    ctx.booking,
    { full_name: ctx.profileName, email: ctx.profileEmail, account_reference_id: ctx.accountRef },
    { tripRows, amountEur: amt, receiptType: ctx.receiptType }
  )
  if (payStatus === 'paid' && ctx.booking.id) {
    model.qrPassPayload = encodeTransferPaymentPass(String(ctx.booking.id), 'paid')
    model.qrCaption = 'Driver pass — show this QR at pickup'
  }
  model.notes = stripStripeAndCardProcessorCopy(notes.join('\n\n'))
  const { bytes } = await buildGsolPortalDocumentPdf(model)
  return bytes
}

const TERMS_SUMMARY_PARAS = [
  'This summary highlights key parts of Golf Sol Ireland booking terms. It does not replace the full terms document in your portal when enabled.',
  '1. Who we are: we coordinate golf travel services on the Costa del Sol as a booking coordinator for third-party suppliers.',
  '2. Quotes: a quote is not a confirmed booking until we confirm in writing and required payment is received.',
  '3. Deposits: unless your proposal states otherwise, a 20% deposit secures the booking; balance timing follows your written confirmation.',
  '4. Cancellations: supplier rules apply; deposits may be non-refundable after the cooling-off window described in the full terms.',
  '5. Liability: third-party suppliers deliver hotels, golf, and transport; our liability is limited to reasonable care in arranging services.',
  'For the complete wording, open Terms & conditions in your client dashboard (when Golf Sol Ireland has enabled access for your account).'
]

export const createTermsSummaryPdf = async () => {
  const { buildGsolSectionsDocumentPdf } = await import('./gsol-portal-document-pdf.mjs')
  const { paymentBlockFromSettings } = await import('./load-site-payment-for-email.mjs')
  const bank = await loadSitePaymentForEmail(process.env)
  return buildGsolSectionsDocumentPdf({
    title: 'Terms & conditions (summary)',
    kicker: 'Terms',
    lead: TERMS_SUMMARY_PARAS[0],
    sections: TERMS_SUMMARY_PARAS.slice(1).map((body, index) => ({
      title: `Clause ${index + 1}`,
      body
    })),
    payment: paymentBlockFromSettings(bank, {}),
    showPayment: true,
    footerNote: `Golf Sol Ireland · Full terms: ${getGsolSiteUrl()}/documents/terms`,
    filename: 'terms-summary.pdf'
  })
}
