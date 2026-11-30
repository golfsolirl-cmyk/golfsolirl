/**
 * Serverless PDF smoke — proves Chromium HTML→PDF works on this runtime.
 * Used by GET /api/pdf-runtime-smoke (no auth; returns tiny fixture PDF metadata).
 */
import { closeGsolPdfBrowser, renderGsolEmailHtmlToPdf } from './gsol-email-html-to-pdf.mjs'

const CHROMIUM_PACK_URL =
  process.env.GSOL_CHROMIUM_PACK_URL ||
  'https://github.com/Sparticuz/chromium/releases/download/v138.0.2/chromium-v138.0.2-pack.tar'

/**
 * @param {NodeJS.ProcessEnv} [env]
 */
export const handlePdfRuntimeSmoke = async (env = process.env) => {
  const started = Date.now()
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>GSOL PDF smoke</title></head>
<body>
  <h1 style="font-family:Arial,sans-serif;">Golf Sol Ireland PDF smoke</h1>
  <p style="font-family:Arial,sans-serif;">Long email: sean.o.murchu.macdonald@example-long-domain.ie</p>
  <table class="gsol-line-items" width="100%" style="table-layout:fixed;width:100%;border-collapse:collapse;">
    <colgroup>
      <col class="gsol-li-col-desc" style="width:62%;" />
      <col class="gsol-li-col-num gsol-li-col-qty" style="width:10%;" />
      <col class="gsol-li-col-num gsol-li-col-unit" style="width:14%;" />
      <col class="gsol-li-col-num gsol-li-col-total" style="width:14%;" />
    </colgroup>
    <tr>
      <td class="gsol-li-desc" style="padding:8px;word-break:normal;overflow-wrap:break-word;">Málaga Airport AGP private transfer with golf bags to Finca Cortesín</td>
      <td class="gsol-li-num" style="padding:8px;white-space:nowrap;text-align:right;">2</td>
      <td class="gsol-li-num" style="padding:8px;white-space:nowrap;text-align:right;">€185.00</td>
      <td class="gsol-li-num" style="padding:8px;white-space:nowrap;text-align:right;">€370.00</td>
    </tr>
  </table>
</body></html>`

  try {
    const { filename, bytes } = await renderGsolEmailHtmlToPdf(html, {
      filename: 'gsol-pdf-runtime-smoke.pdf',
      assertNoClip: true,
      localAssets: false
    })
    return {
      ok: true,
      filename,
      bytes: bytes.length,
      ms: Date.now() - started,
      engine: 'puppeteer-core+@sparticuz/chromium-min',
      chromiumPackUrl: CHROMIUM_PACK_URL,
      chromiumPackEnvOverride: Boolean(String(env.GSOL_CHROMIUM_PACK_URL || '').trim()),
      vercel: Boolean(env.VERCEL),
      region: env.VERCEL_REGION || null
    }
  } finally {
    // Prefer closing after smoke so /tmp chromium packs can be reused across
    // warm invocations without holding a browser across unrelated requests forever.
    if (String(env.GSOL_PDF_SMOKE_KEEP_BROWSER || '').trim() !== '1') {
      await closeGsolPdfBrowser()
    }
  }
}
