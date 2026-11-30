/**
 * Capture desktop + mobile screenshots of tee-off / homeward validation on /quote.
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const OUT = '/opt/cursor/artifacts'
const BASE = process.env.PREVIEW_URL || 'http://127.0.0.1:4173'
fs.mkdirSync(OUT, { recursive: true })

async function openQuote(page) {
  await page.goto(`${BASE}/quote`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('text=Tee-off week start', { timeout: 45000 })
  await page.waitForTimeout(800)
  // Dismiss common overlays without navigating away
  for (const name of [/Accept all/i, /Accept$/i, /Got it/i, /Skip for now/i, /Not now/i]) {
    const btn = page.getByRole('button', { name }).first()
    if (await btn.isVisible().catch(() => false)) {
      await btn.click({ timeout: 1000 }).catch(() => {})
      await page.waitForTimeout(200)
    }
  }
  // Close name prompt if present (X / skip) carefully
  const skip = page.getByRole('button', { name: /^Skip$/i }).first()
  if (await skip.isVisible().catch(() => false)) {
    await skip.click({ timeout: 1000 }).catch(() => {})
  }
  await page.waitForSelector('input[type="date"]', { timeout: 20000 })
}

async function provokeRangeMessage(page) {
  const from = page.locator('input[type="date"]').nth(0)
  const to = page.locator('input[type="date"]').nth(1)
  await from.scrollIntoViewIfNeeded()
  // Set homeward earlier, then move tee-off later → hook bumps homeward + shows info message
  await to.fill('2026-11-30')
  await from.fill('2026-12-05')
  await page.waitForTimeout(500)
  // Force invalid homeward via React onChange path
  await to.fill('2026-12-01')
  await page.waitForTimeout(200)
  await from.fill('2026-12-08')
  await page.waitForTimeout(600)
}

async function captureViewport(browser, opts, outName) {
  const context = await browser.newContext(opts)
  const page = await context.newPage()
  await openQuote(page)
  await provokeRangeMessage(page)
  const form = page.locator('#quote-form').first()
  if (await form.count()) {
    await form.screenshot({ path: path.join(OUT, outName) })
  } else {
    await page.screenshot({ path: path.join(OUT, outName), fullPage: false })
  }
  console.log('wrote', outName)
  // Also full page for context
  await page.screenshot({
    path: path.join(OUT, outName.replace('.png', '-full.png')),
    fullPage: true
  })
  await context.close()
}

const browser = await chromium.launch({ headless: true })

await captureViewport(
  browser,
  { viewport: { width: 1280, height: 900 } },
  'date-validation-desktop.png'
)

await captureViewport(
  browser,
  { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  'date-validation-mobile.png'
)

{
  const html = fs.readFileSync('/opt/cursor/artifacts/sample-enquiry-email.html', 'utf8')
  const context = await browser.newContext({ viewport: { width: 720, height: 1200 } })
  const page = await context.newPage()
  await page.setContent(html, { waitUntil: 'load' })
  await page.screenshot({ path: path.join(OUT, 'enquiry-email-rendered.png'), fullPage: true })
  console.log('wrote enquiry-email-rendered.png')
  await context.close()
}

{
  // Synthetic admin/client cards showing DD/MM/YYYY + hidden empties
  const dash = `<!doctype html><html><head><meta charset=utf-8>
<style>
body{margin:0;padding:28px;background:#edf0e8;font-family:ui-sans-serif,system-ui,sans-serif;color:#062016}
.wrap{display:grid;gap:20px;max-width:920px;margin:0 auto;grid-template-columns:1fr 1fr}
@media(max-width:800px){.wrap{grid-template-columns:1fr}}
.card{background:#fff;border-radius:18px;padding:22px;box-shadow:0 12px 30px rgba(6,32,22,.1)}
.badge{display:inline-block;background:#0b4d3c;color:#f4dfa6;border-radius:999px;padding:5px 12px;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}
h1{font-size:20px;margin:12px 0 4px}
.sub{color:#5a6b5e;font-size:13px;margin:0 0 14px}
.row{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #e7e2d4;font-size:14px}
.label{color:#5a6b5e;font-weight:700}
.value{font-weight:600;text-align:right}
.note{margin-top:14px;font-size:12px;color:#5a6b5e;line-height:1.5}
</style></head><body><div class=wrap>
<section class=card><span class=badge>Admin queue</span><h1>Thomas Murphy</h1><p class=sub>GSOL-DEMO · bundle_quote</p>
<div class=row><span class=label>Tee-off / travel start</span><span class=value>01/12/2026</span></div>
<div class=row><span class=label>Homeward / travel end</span><span class=value>05/12/2026</span></div>
<div class=row><span class=label>Golfers</span><span class=value>4 golfers</span></div>
<div class=row><span class=label>Topic</span><span class=value>Bundle quote</span></div>
<p class=note>Blank Notes and internal terms flags are hidden. ISO dates are shown as DD/MM/YYYY.</p>
</section>
<section class=card><span class=badge>Client trip desk</span><h1>Your trip details</h1><p class=sub>Welcome back, Thomas</p>
<div class=row><span class=label>Tee-off / travel start</span><span class=value>01/12/2026</span></div>
<div class=row><span class=label>Homeward / travel end</span><span class=value>05/12/2026</span></div>
<div class=row><span class=label>Golfers</span><span class=value>4 golfers</span></div>
<p class=note>Same payload as admin — no swapped arrival/return, no [object Object], no empty rows.</p>
</section>
</div></body></html>`
  fs.writeFileSync(path.join(OUT, 'dashboard-field-preview.html'), dash)
  const context = await browser.newContext({ viewport: { width: 1100, height: 700 } })
  const page = await context.newPage()
  await page.setContent(dash, { waitUntil: 'load' })
  await page.screenshot({ path: path.join(OUT, 'dashboard-admin-client-fields.png') })
  console.log('wrote dashboard-admin-client-fields.png')
  await context.close()
}

await browser.close()
console.log('artifacts done')
