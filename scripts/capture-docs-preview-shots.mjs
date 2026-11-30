/**
 * Capture Docs tab + document preview screenshots at 412 / 1280.
 * Usage: PREVIEW_URL=http://127.0.0.1:5173 node scripts/capture-docs-preview-shots.mjs
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:5173'
const outDir = process.env.SHOT_DIR || '/opt/cursor/artifacts'
const label = process.env.SHOT_LABEL || 'pr1-after'
fs.mkdirSync(outDir, { recursive: true })

const viewports = [
  { name: '412x915', width: 412, height: 915 },
  { name: '360x740', width: 360, height: 740 },
  { name: '1280x900', width: 1280, height: 900 }
]

async function prepare(page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('gsol-preferred-first-name-v1', 'Aoife')
      localStorage.setItem(
        'gsol-preferred-first-name-skip-v1',
        JSON.stringify({ skippedAt: new Date().toISOString() })
      )
      localStorage.setItem('gsol-cookie-consent', JSON.stringify({ necessary: true, analytics: false }))
    } catch {
      /* ignore */
    }
  })
}

async function dismiss(page) {
  await page.evaluate(() => {
    document
      .querySelectorAll('.gsol-cookie-banner, .gsol-preferred-name-prompt, [data-floating-whatsapp], [data-captain-planner-cta]')
      .forEach((el) => {
        if (el instanceof HTMLElement) el.style.display = 'none'
      })
  }).catch(() => {})
}

const browser = await chromium.launch({ headless: true })
try {
  for (const vp of viewports) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 2,
      isMobile: vp.width < 800,
      hasTouch: vp.width < 800
    })
    const page = await context.newPage()
    await prepare(page)
    await page.goto(`${base}/dev/client-dashboard-fixture?gsol_section=documents`, {
      waitUntil: 'domcontentloaded',
      timeout: 60_000
    })
    await page.waitForSelector('[data-dashboard-variant="client"]', { timeout: 30_000 })
    await dismiss(page)
    await page.waitForTimeout(800)

    const listShot = path.join(outDir, `docs-tab-list-${label}-${vp.name}.png`)
    await page.screenshot({ path: listShot, fullPage: false })
    console.log('wrote', listShot)

    const snap = page.getByRole('button', { name: /original request \(snapshot\)/i }).first()
    if (await snap.isVisible({ timeout: 3000 }).catch(() => false)) {
      await snap.click()
    }
    // Wait for pdf.js canvases
    await page.waitForSelector('[data-portal-pdf-pages]', { timeout: 20_000 }).catch(() => null)
    await page.waitForTimeout(1500)

    const previewShot = path.join(outDir, `docs-preview-snapshot-${label}-${vp.name}.png`)
    await page.screenshot({ path: previewShot, fullPage: false })
    console.log('wrote', previewShot)

    // Scroll preview into view if needed
    const canvas = page.locator('[data-portal-pdf-pages] canvas').first()
    if (await canvas.isVisible().catch(() => false)) {
      await canvas.scrollIntoViewIfNeeded()
      await page.waitForTimeout(400)
      const canvasShot = path.join(outDir, `docs-preview-canvas-${label}-${vp.name}.png`)
      await page.screenshot({ path: canvasShot, fullPage: false })
      console.log('wrote', canvasShot)
    } else {
      console.warn('no canvas for', vp.name)
    }

    await context.close()
  }
} finally {
  await browser.close()
}
console.log('done')
