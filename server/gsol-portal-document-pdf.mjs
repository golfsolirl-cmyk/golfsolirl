/**
 * Portal documents — pdf-lib output with wrapping (unified letterhead) + optional QR.
 */
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import QRCode from 'qrcode'
import { buildGsolMasterDocumentPdf } from './gsol-master-document-pdf.mjs'
import { UNIFIED_PDF_LAYOUT } from './gsol-unified-pdf-template.mjs'
import { pdfEmailTheme } from './pdf-email-brand.mjs'
import { sanitizeStandardFontText } from '../shared/pdf-winansi-sanitize.mjs'

/**
 * @param {string | null | undefined} payload
 * @returns {Promise<Uint8Array | null>}
 */
export const buildDriverPassQrPngBytes = async (payload) => {
  const text = String(payload ?? '').trim()
  if (!text) return null
  try {
    const dataUrl = await QRCode.toDataURL(text, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 280,
      color: { dark: '#063B2A', light: '#FFFFFF' }
    })
    const b64 = dataUrl.replace(/^data:image\/png;base64,/, '')
    return Uint8Array.from(Buffer.from(b64, 'base64'))
  } catch (e) {
    console.warn('[gsol-portal-document-pdf] qr', e instanceof Error ? e.message : e)
    return null
  }
}

/**
 * @param {object} model
 * @returns {Promise<{ filename: string, bytes: Uint8Array }>}
 */
export const buildGsolPortalDocumentPdf = async (model) => {
  const kind = model.pdfKind || 'invoice'
  let qrBytes = model.qrPngBytes || null
  if (!qrBytes && model.qrPassPayload) {
    qrBytes = await buildDriverPassQrPngBytes(model.qrPassPayload)
  }

  const { filename, bytes } = await buildGsolMasterDocumentPdf({
    kind,
    title: model.title,
    subtitle: model.subtitle,
    reference: model.reference,
    dateLabel: model.dateLabel,
    customerName:
      (model.rows || []).find((r) => /prepared for|customer|guest/i.test(r.label))?.value || undefined,
    rows: model.rows,
    amountLabel: model.amountLabel,
    amountValue: model.amountValue,
    notes: model.notes,
    filename: model.filename
  })

  if (!qrBytes?.length) {
    return { filename, bytes }
  }

  const doc = await PDFDocument.load(bytes)
  const page = doc.getPage(0)
  const { margin } = UNIFIED_PDF_LAYOUT
  const qrImage = await doc.embedPng(qrBytes)
  const qrSize = 96
  const caption = sanitizeStandardFontText(String(model.qrCaption || 'Driver pass QR').slice(0, 48))
  const x = UNIFIED_PDF_LAYOUT.pageWidth - margin - qrSize
  const y = margin + qrSize + 20
  page.drawImage(qrImage, { x, y, width: qrSize, height: qrSize })
  const font = await doc.embedFont(StandardFonts.Helvetica)
  page.drawText(caption, {
    x,
    y: y - 14,
    size: 9,
    font,
    color: pdfEmailTheme.muted ?? rgb(0.4, 0.45, 0.42)
  })

  return { filename, bytes: await doc.save() }
}