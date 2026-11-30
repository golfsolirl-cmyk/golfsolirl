import {
  formatQuotationEuro,
  normalizeMailQuotationPackage,
  quotationComputed
} from '../shared/admin-mail-quotation.mjs'
import { loadSitePaymentForEmail, paymentBlockFromSettings } from './load-site-payment-for-email.mjs'
import { buildGsolPortalDocumentPdf } from './gsol-portal-document-pdf.mjs'

/**
 * Package quotation PDF matching the Golf Sol Ireland quotation letter (email shell).
 * @param {{
 *   customerName?: string
 *   firstName?: string
 *   reference?: string
 *   quotation?: Record<string, unknown>
 *   blank?: boolean
 * }} input
 */
export const buildAdminMailQuotationPdf = async (input = {}) => {
  const q = normalizeMailQuotationPackage(input.quotation)
  const computed = quotationComputed(q)
  const customerName = String(input.customerName ?? '').trim()
  const firstName = String(input.firstName ?? '').trim() || customerName.split(/\s+/)[0] || ''
  const reference = String(input.reference ?? '').trim() || 'quotation'

  const includeRows = [
    ['Destination', q.destination],
    ['Travel dates', q.travelDates],
    ['Duration', q.duration],
    ['Golfers', q.golfers],
    ['Hotels', q.hotels],
    ['Golf', q.golf],
    ['Airport transfers', q.airportTransfers],
    ['Golf transfers', q.golfTransfers],
    ['Breakfast', q.breakfast],
    ['Assistance', q.assistance]
  ]
    .filter(([, v]) => String(v ?? '').trim())
    .map(([label, value]) => ({ label, value: String(value).trim() }))

  const notes = [q.extraNotes, q.nextSteps].filter((x) => String(x ?? '').trim()).join('\n\n')

  const lineItems = []
  for (const opt of computed.options || []) {
    if (opt.name) {
      lineItems.push({
        description: `Hotel: ${opt.name}`,
        qty: opt.golferCount || '',
        unit: opt.pricePerPerson || '',
        total: opt.total > 0 ? formatQuotationEuro(opt.total) : ''
      })
    }
  }
  for (const opt of computed.courses || []) {
    if (opt.name) {
      lineItems.push({
        description: `Golf: ${opt.name}`,
        qty: opt.golferCount || '',
        unit: opt.pricePerGolfer || '',
        total: opt.total > 0 ? formatQuotationEuro(opt.total) : ''
      })
    }
  }
  if (computed.transferTotal > 0) {
    lineItems.push({
      description: 'Transfers total',
      total: formatQuotationEuro(computed.transferTotal)
    })
  }
  const grand = computed.payableEuros || computed.leadTotal
  if (grand > 0) {
    lineItems.push({
      description: 'Package total (indicative)',
      total: formatQuotationEuro(grand)
    })
  }

  const bank = await loadSitePaymentForEmail(process.env)
  const payment = paymentBlockFromSettings(bank, {
    paymentReference: reference,
    amountDueLabel: computed.depositAmount > 0 ? formatQuotationEuro(computed.depositAmount) : null
  })

  const { bytes } = await buildGsolPortalDocumentPdf({
    docType: 'quotation',
    ownerId: '',
    pdfKind: 'quotation',
    kicker: 'Quotation',
    title: firstName ? `${firstName}, your Costa del Sol quotation` : 'Your Costa del Sol quotation',
    lead: `Reference ${reference} · ${q.destination || 'Costa del Sol'}`,
    reference,
    rows: [
      { label: 'Prepared for', value: customerName || 'Guest' },
      ...includeRows
    ],
    lineItems,
    amountLabel: grand > 0 ? 'Indicative total' : '',
    amountValue: grand > 0 ? formatQuotationEuro(grand) : '',
    notes,
    showPayment: true,
    payment,
    filename: `golfsol-quotation-${reference.replace(/[^\w.-]+/g, '-').slice(0, 40)}.pdf`
  })

  return { filename: `golfsol-quotation-${reference.replace(/[^\w.-]+/g, '-').slice(0, 40)}.pdf`, bytes }
}