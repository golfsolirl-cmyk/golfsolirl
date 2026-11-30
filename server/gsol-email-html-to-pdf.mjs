/**
 * Render transactional email HTML to A4 PDF via Chromium.
 * Uses puppeteer-core + @sparticuz/chromium-min so the Vercel gateway
 * stays under the serverless unzipped size limit (full Chromium pack is
 * downloaded into /tmp at cold start, not shipped in the function bundle).
 */

/** @type {import('puppeteer-core').Browser | null} */
let sharedBrowser = null

/**
 * Remote Chromium pack for @sparticuz/chromium-min (Vercel x64).
 * Override with GSOL_CHROMIUM_PACK_URL when needed.
 * Note: v138+ ships arch-specific assets (`pack.x64.tar` / `pack.arm64.tar`) —
 * the un-suffixed `pack.tar` 404s.
 */
export const DEFAULT_GSOL_CHROMIUM_PACK_URL =
  'https://github.com/Sparticuz/chromium/releases/download/v138.0.2/chromium-v138.0.2-pack.x64.tar'

export const resolveGsolChromiumPackUrl = (env = process.env) =>
  String(env.GSOL_CHROMIUM_PACK_URL || '').trim() || DEFAULT_GSOL_CHROMIUM_PACK_URL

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
/* Line items: description ~62%, compact Qty/Unit/Total — readable prose, no glyph crush */
table.gsol-line-items {
  table-layout: fixed !important;
  width: 100% !important;
}
table.gsol-line-items col.gsol-li-col-desc {
  width: 62% !important;
}
table.gsol-line-items col.gsol-li-col-qty {
  width: 10% !important;
}
table.gsol-line-items col.gsol-li-col-unit,
table.gsol-line-items col.gsol-li-col-total {
  width: 14% !important;
}
td.gsol-li-num, th.gsol-li-num,
.gsol-li-num {
  white-space: nowrap !important;
  overflow-wrap: normal !important;
  word-break: normal !important;
  overflow: visible !important;
  text-overflow: clip !important;
}
td.gsol-li-desc, th.gsol-li-desc,
.gsol-li-desc {
  white-space: normal !important;
  overflow-wrap: break-word !important;
  word-break: normal !important;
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
  border-collapse: collapse !important;
}
table:not(.gsol-line-items) {
  table-layout: auto !important;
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
 * Launch or reuse headless Chromium for PDF rendering.
 * @returns {Promise<import('puppeteer-core').Browser>}
 */
export const getGsolPdfChromium = async () => {
  if (sharedBrowser?.connected) return sharedBrowser
  const packUrl = resolveGsolChromiumPackUrl()
  try {
    const [{ default: chromium }, { default: puppeteer }] = await Promise.all([
      import('@sparticuz/chromium-min'),
      import('puppeteer-core')
    ])
    sharedBrowser = await puppeteer.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath: await chromium.executablePath(packUrl),
      headless: chromium.headless
    })
    return sharedBrowser
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    throw new Error(
      `PDF Chromium failed to launch (${msg}). Ensure @sparticuz/chromium-min and puppeteer-core are installed, and ${packUrl} is reachable.`
    )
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
 * @param {{ filename?: string, localAssets?: boolean, assertNoClip?: boolean }} [opts]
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
    await page.setContent(doc, { waitUntil: 'networkidle0', timeout: 90_000 })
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
    await page.close().catch(() => {})
  }
}

/**
 * DOM overflow check before print — catches clipping that pdf-lib layouts used to cause.
 * @param {import('puppeteer-core').Page} page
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
      const compact = text.replace(/\s+/g, '')
      // Crushed columns force single-glyph wrapping (e.g. "UNIT" stacked vertically)
      if (
        el.clientWidth > 0 &&
        el.clientWidth < 36 &&
        compact.length > 4 &&
        (el.tagName === 'TD' || el.tagName === 'TH' || el.classList.contains('gsol-li-num'))
      ) {
        issues.push({
          tag: el.tagName.toLowerCase(),
          reason: `crushed-column clientWidth=${el.clientWidth}`,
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
        if (el.scrollHeight > el.clientHeight + 3 && style.overflow === 'hidden') {
          issues.push({
            tag: el.tagName.toLowerCase(),
            reason: `vertical-clip scrollHeight ${el.scrollHeight} > clientHeight ${el.clientHeight}`,
            snippet: text.slice(0, 80)
          })
        }
      }
    }
    return issues
  })
}
