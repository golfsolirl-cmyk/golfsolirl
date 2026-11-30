import QRCode from 'qrcode'

/**
 * PNG buffer for a driver trip-pass URL (mobile scan → live status page).
 * @param {string} passUrl — absolute https://…/pass/<token>
 * @param {{ width?: number }} [opts]
 * @returns {Promise<Buffer>}
 */
export const generateDriverPassQrPng = async (passUrl, opts = {}) => {
  const url = String(passUrl || '').trim()
  if (!url) {
    throw new Error('passUrl is required.')
  }
  const width = typeof opts.width === 'number' && opts.width > 64 ? Math.min(opts.width, 1024) : 320
  return QRCode.toBuffer(url, {
    type: 'png',
    errorCorrectionLevel: 'M',
    margin: 1,
    width,
    color: { dark: '#063B2A', light: '#FFFFFF' }
  })
}