/**
 * Serverless PDF smoke — proves Chromium HTML→PDF works on this runtime.
 * Used by GET /api/pdf-runtime-smoke (no auth; returns tiny fixture PDF metadata).
 *
 * Always exercises the remote pack download path: closes any shared browser,
 * probes the pack URL, and launches via @sparticuz/chromium-min + that URL
 * (never a local Playwright/Chrome binary).
 */
import fs from 'node:fs'
import path from 'node:path'
import {
  closeGsolPdfBrowser,
  renderGsolEmailHtmlToPdf,
  resolveGsolChromiumPackUrl
} from './gsol-email-html-to-pdf.mjs'

const clearChromiumPackCache = () => {
  // @sparticuz/chromium-min extracts into /tmp; wipe so smoke cannot reuse a stale local pack.
  const candidates = ['/tmp/chromium', '/tmp/al2023', path.join('/tmp', 'chromium-pack')]
  for (const dir of candidates) {
    try {
      if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true })
    } catch {
      /* ignore */
    }
  }
}

/**
 * @param {string} packUrl
 */
const probeChromiumPackUrl = async (packUrl) => {
  const res = await fetch(packUrl, { method: 'HEAD', redirect: 'follow' })
  return {
    url: packUrl,
    status: res.status,
    ok: res.status >= 200 && res.status < 400,
    finalUrl: res.url || packUrl
  }
}

/**
 * @param {NodeJS.ProcessEnv} [env]
 */
export const handlePdfRuntimeSmoke = async (env = process.env) => {
  const started = Date.now()
  const chromiumPackUrl = resolveGsolChromiumPackUrl(env)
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

  await closeGsolPdfBrowser()
  clearChromiumPackCache()
  const packProbe = await probeChromiumPackUrl(chromiumPackUrl)
  if (!packProbe.ok) {
    return {
      ok: false,
      message: `Chromium pack URL not reachable (HTTP ${packProbe.status}). Expected x64 pack for Vercel.`,
      chromiumPackUrl,
      chromiumPackEnvOverride: Boolean(String(env.GSOL_CHROMIUM_PACK_URL || '').trim()),
      packProbe,
      ms: Date.now() - started,
      vercel: Boolean(env.VERCEL),
      region: env.VERCEL_REGION || null
    }
  }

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
      chromiumPackUrl,
      chromiumPackEnvOverride: Boolean(String(env.GSOL_CHROMIUM_PACK_URL || '').trim()),
      packProbe,
      remotePackExercised: true,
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
