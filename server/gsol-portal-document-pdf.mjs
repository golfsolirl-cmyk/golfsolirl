/**
 * Portal documents — lean email HTML rendered to A4 PDF (Playwright).
 */
import QRCode from 'qrcode'
import {
  buildGsolPortalDocumentBodyHtml,
  buildGsolSectionsDocumentHtml
} from './gsol-portal-document-html.mjs'
import { renderGsolEmailHtmlToPdf } from './gsol-email-html-to-pdf.mjs'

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
 * @param {{ localAssets?: boolean, assertNoClip?: boolean }} [opts]
 * @returns {Promise<{ filename: string, bytes: Uint8Array }>}
 */
export const buildGsolPortalDocumentPdf = async (model, opts = {}) => {
  let qrDataUrl = null
  if (model.qrPassPayload) {
    const png = await buildDriverPassQrPngBytes(model.qrPassPayload)
    if (png?.length) {
      qrDataUrl = `data:image/png;base64,${Buffer.from(png).toString('base64')}`
    }
  }

  const html = buildGsolPortalDocumentBodyHtml(model, { qrDataUrl })
  const filename = String(model.filename || 'golfsol-document.pdf')
  const assertNoClip =
    opts.assertNoClip === true || String(process.env.GSOL_PDF_ASSERT_NO_CLIP || '').trim() === '1'
  return renderGsolEmailHtmlToPdf(html, {
    filename,
    localAssets: Boolean(opts.localAssets),
    assertNoClip
  })
}

/**
 * Section-style PDF (terms, packing list, contacts).
 * @param {Parameters<typeof buildGsolSectionsDocumentHtml>[0] & { filename?: string }} opts
 */
export const buildGsolSectionsDocumentPdf = async (opts) => {
  const html = buildGsolSectionsDocumentHtml(opts)
  const filename = String(opts.filename || 'golfsol-document.pdf')
  const assertNoClip =
    opts.assertNoClip === true || String(process.env.GSOL_PDF_ASSERT_NO_CLIP || '').trim() === '1'
  const { bytes } = await renderGsolEmailHtmlToPdf(html, {
    filename,
    localAssets: Boolean(opts.localAssets),
    assertNoClip
  })
  return bytes
}