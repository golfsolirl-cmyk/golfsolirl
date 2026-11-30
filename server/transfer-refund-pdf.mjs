import { buildGsolPortalDocumentPdf } from './gsol-portal-document-pdf.mjs'

const formatEur = (n) => {
  const num = new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(n) || 0)
  return num
}

/**
 * @param {object} opts
 * @param {string} opts.customerLabel
 * @param {string} opts.route
 * @param {string} opts.bookingId
 * @param {number} opts.refundAmountEur
 * @param {'partial'|'full'} opts.refundKind
 * @param {number} opts.cumulativeRefundedEur
 */
export const buildTransferRefundPdfBytes = async (opts) => {
  const rows = [
    { label: 'Guest', value: opts.customerLabel || 'Guest' },
    { label: 'Transfer', value: opts.route },
    { label: 'Reference', value: opts.bookingId },
    { label: 'This refund', value: formatEur(opts.refundAmountEur) },
    {
      label: 'Type',
      value: opts.refundKind === 'full' ? 'Full refund (card)' : 'Partial refund (card)'
    },
    { label: 'Total refunded', value: formatEur(opts.cumulativeRefundedEur) }
  ]

  const { bytes } = await buildGsolPortalDocumentPdf({
    docType: 'refund',
    ownerId: '',
    pdfKind: 'refund_receipt',
    kicker: 'Refund',
    title: 'Refund confirmation',
    lead: 'Your card refund for a Golf Sol Ireland private transfer.',
    reference: String(opts.bookingId || 'transfer-refund'),
    rows,
    amountLabel: 'Amount refunded',
    amountValue: formatEur(opts.refundAmountEur),
    notes:
      'Card refunds are processed by your card provider and typically appear within several business days. Contact info@golfsolirl.com if you have questions.',
    showPayment: false,
    filename: `golfsol-transfer-refund-${String(opts.bookingId || 'trip').replace(/[^\w.-]+/g, '-').slice(0, 32)}.pdf`
  })
  return Buffer.from(bytes)
}