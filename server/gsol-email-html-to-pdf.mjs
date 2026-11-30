/**
 * Render transactional email HTML to A4 PDF via Playwright (same shell as customer emails).
 */
import { chromium } from 'playwright'

/** @type {import('playwright').Browser | null} */
let sharedBrowser = null

/** Zero-clip rules — Thomas: no truncated / overlapping text on any PDF. */
export const GSOL_PDF_ZERO_CLIP_CSS = `
* {
  box-sizing: border-box !important;
}
html, body {
  overflow: visible !important;
}
body, p, td, th, li, span, a, h1, h2, h3, h4, div {
  white-space: normal !important;
  overflow-wrap: anywhere !important;
  word-break: break-word !important;
  text-overflow: clip !important;
  overflow: visible !important;
  max-width: 100% !important;
}
pre, .mono, code {
  white-space: pre-wrap !important;
  overflow-wrap: anywhere !important;
  word-break: break-word !important;
}
img {
  max-width: 100% !important;
  height: auto !important;
}
table {
  width: 100% !important;
  max-width: 100% !important;
  table-layout: auto !important;
  border-collapse: collapse !important;
}
thead { display: table-header-group !important; }
tfoot { display: table-footer-group !important; }
tr, td, th {
  page-break-inside: avoid;
  vertical-align: top !important;
}
/* Never clip with fixed heights on content cells */
td, th, p, li {
  height: auto !important;
  max-height: none !important;
}
`

const GSOL_PDF_PRINT_CSS = `
${GSOL_PDF_ZERO_CLIP_CSS}
@media print {
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
@page { size: A4 portrait; margin: 14mm 12mm 16mm 12mm; }
body.gsol-pdf-print-root { margin: 0; padding: 0; background: #ffffff !important; }
`

/**
 * Launch or reuse headless Chromium for batch PDF scripts.
 * @returns {Promise<import('playwright').Browser>}
 */
export const getGsolPdfChromium = async () => {
  if (sharedBrowser?.isConnected()) return sharedBrowser
  try {
    sharedBrowser = await chromium.launch({ headless: true })
    return sharedBrowser
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (/executable doesn't exist|Failed to launch|browserType\.launch/i.test(msg)) {
      throw new Error(
        'Playwright Chromium is not installed for PDF rendering. Run: npx playwright install chromium'
      )
    }
    throw e
  }
}

export const closeGsolPdfBrowser = async () => {
  if (sharedBrowser) {
    await sharedBrowser.close().catch(() => {})
    sharedBrowser = null
  }
}

const injectPrintCss = (html) => {
  const block = `<style>${GSOL_PDF_PRINT_CSS}</style>`
  if (/<\/head>/i.test(html)) {
    return String(html).replace(/<\/head>/i, `${block}</head>`)
  }
  if (/<body[^>]*>/i.test(html)) {
    return String(html).replace(/<body([^>]*)>/i, `<body$1 class="gsol-pdf-print-root">`)
  }
  return `<!doctype html><html><head>${block}</head><body class="gsol-pdf-print-root">${html}</body></html>`
}

/**
 * @param {string} html — full HTML document (e.g. from buildLeanTransactionalEmailHtml)
 * @param {{ filename?: string, localAssets?: boolean }} [opts]
 * @returns {Promise<{ filename: string, bytes: Uint8Array }>}
 */
export const renderGsolEmailHtmlToPdf = async (html, opts = {}) => {
  let doc = injectPrintCss(html)
  if (opts.localAssets) {
    const { rewriteGsolPdfHtmlForLocalAssets } = await import('./gsol-pdf-html-assets.mjs')
    doc = rewriteGsolPdfHtmlForLocalAssets(doc)
  }

  const browser = await getGsolPdfChromium()
  const page = await browser.newPage()
  try {
    await page.setContent(doc, { waitUntil: 'networkidle', timeout: 90_000 })
    if (opts.assertNoClip) {
      const clipIssues = await assertNoTextClippingOnPage(page)
      if (clipIssues.length) {
        const detail = clipIssues
          .slice(0, 12)
          .map((i) => `${i.tag}: ${i.reason} (${i.snippet})`)
          .join('; ')
        throw new Error(`PDF HTML clip check failed (${clipIssues.length}): ${detail}`)
      }
    }
    const buf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '14mm', right: '12mm', bottom: '16mm', left: '12mm' }
    })
    return {
      filename: String(opts.filename || 'golfsol-document.pdf'),
      bytes: new Uint8Array(buf)
    }
  } finally {
    await page.close()
  }
}

/**
 * DOM overflow check before print — catches clipping that pdf-lib layouts used to cause.
 * @param {import('playwright').Page} page
 * @returns {Promise<{ tag: string, reason: string, snippet: string }[]>}
 */
export const assertNoTextClippingOnPage = async (page) => {
  return page.evaluate(() => {
    const issues = []
    const nodes = Array.from(
      document.querySelectorAll('p, td, th, li, h1, h2, h3, h4, span, a, div')
    )
    for (const el of nodes) {
      const text = (el.textContent || '').trim()
      if (!text || text.length < 2) continue
      const style = window.getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden') continue
      if (style.textOverflow === 'ellipsis') {
        issues.push({
          tag: el.tagName.toLowerCase(),
          reason: 'text-overflow:ellipsis',
          snippet: text.slice(0, 80)
        })
        continue
      }
      // Only flag when this element itself overflows (not ancestors with children)
      const childCount = el.childElementCount
      if (childCount === 0 || el.tagName === 'TD' || el.tagName === 'TH' || el.tagName === 'P') {
        if (el.scrollWidth > el.clientWidth + 2) {
          issues.push({
            tag: el.tagName.toLowerCase(),
            reason: `scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth}`,
            snippet: text.slice(0, 80)
          })
        }
      }
    }
    return issues
  })
}