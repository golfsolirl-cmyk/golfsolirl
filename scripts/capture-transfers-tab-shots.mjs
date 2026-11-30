/**
 * Capture Transfers tab (+ Home driver card) screenshots.
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:5173'
const outDir = process.env.SHOT_DIR || '/opt/cursor/artifacts'
const label = process.env.SHOT_LABEL || 'pr2-transfers'
fs.mkdirSync(outDir, { recursive: true })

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

const shots = [
  { section: 'transfers', name: 'transfers-tab', width: 412, height: 915 },
  { section: 'transfers', name: 'transfers-tab', width: 360, height: 740 },
  { section: 'transfers', name: 'transfers-tab', width: 1280, height: 900 },
  { section: 'home', name: 'home-driver-card', width: 412, height: 915 }
]

const browser = await chromium.launch({ headless: true })
try {
  for (const s of shots) {
    const context = await browser.newContext({
      viewport: { width: s.width, height: s.height },
      deviceScaleFactor: 2,
      isMobile: s.width < 800,
      hasTouch: s.width < 800
    })
    const page = await context.newPage()
    await prepare(page)
    await page.goto(`${base}/dev/client-dashboard-fixture?gsol_section=${s.section}`, {
      waitUntil: 'domcontentloaded',
      timeout: 60_000
    })
    await page.waitForSelector('[data-dashboard-variant="client"]', { timeout: 30_000 })
    await dismiss(page)
    await page.waitForTimeout(1500)
    if (s.section === 'transfers') {
      const map = page.locator('.leaflet-container').first()
      if (await map.isVisible().catch(() => false)) {
        await map.scrollIntoViewIfNeeded()
        await page.waitForTimeout(800)
      }
      const driver = page.getByText('Your driver').first()
      if (await driver.isVisible().catch(() => false)) {
        await driver.scrollIntoViewIfNeeded()
        await page.waitForTimeout(400)
      }
    }
    const file = path.join(outDir, `${s.name}-${label}-${s.width}x${s.height}.png`)
    await page.screenshot({ path: file, fullPage: false })
    console.log('wrote', file)
    await context.close()
  }

  // Deposit booking — scroll to La Cala card for "driver details appear once paid" note
  const context = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  })
  const page = await context.newPage()
  await prepare(page)
  await page.goto(`${base}/dev/client-dashboard-fixture?gsol_section=transfers`, {
    waitUntil: 'domcontentloaded',
    timeout: 60_000
  })
  await page.waitForSelector('[data-dashboard-variant="client"]')
  await dismiss(page)
  await page.waitForTimeout(1000)
  const deposit = page.getByText('La Cala Golf Resort').first()
  if (await deposit.isVisible().catch(() => false)) {
    await deposit.scrollIntoViewIfNeeded()
    await page.waitForTimeout(500)
  }
  const noteShot = path.join(outDir, `transfers-driver-hidden-until-paid-${label}-412x915.png`)
  await page.screenshot({ path: noteShot, fullPage: false })
  console.log('wrote', noteShot)
  await context.close()
} finally {
  await browser.close()
}
console.log('done')
